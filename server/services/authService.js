const crypto = require('crypto');
const ApiError = require('../utils/ApiError');
const env = require('../config/env');
const { hashPassword, verifyPassword } = require('../utils/password');
const { signAccessToken } = require('../utils/jwt');
const userModel = require('../models/userModel');
const roleModel = require('../models/roleModel');
const tokenModel = require('../models/tokenModel');
const { withTransaction } = require('../config/database');
const { ROLES, REQUESTER_ROLES, AUDIT_ACTIONS } = require('../config/constants');
const auditService = require('./auditService');

const DEFAULT_REGISTRATION_ROLE = ROLES.STUDENT;

function tokenResponse(user, tokenInfo) {
  return {
    token: tokenInfo.token,
    tokenType: 'Bearer',
    expiresAt: tokenInfo.expiresAt,
    expiresInSeconds: tokenInfo.expiresInSeconds,
    user,
  };
}

async function register(data, meta = {}) {
  const roleName = data.role || DEFAULT_REGISTRATION_ROLE;
  if (!REQUESTER_ROLES.includes(roleName)) {
    throw ApiError.forbidden(
      'Self-registration is available to students, instructors and administrative staff only. Staff accounts are created by the system administrator.',
      'REGISTRATION_ROLE_NOT_ALLOWED'
    );
  }

  const email = data.email.trim().toLowerCase();
  const universityId = data.universityId.trim();

  if (await userModel.findByEmail(email)) {
    throw ApiError.conflict('An account with this email address already exists.', null, 'EMAIL_IN_USE');
  }
  if (await userModel.findByUniversityId(universityId)) {
    throw ApiError.conflict(
      'An account with this university identifier already exists.',
      null,
      'UNIVERSITY_ID_IN_USE'
    );
  }

  const role = await roleModel.findByName(roleName);
  if (!role) {
    throw ApiError.badRequest('The selected role is not available.');
  }

  const passwordHash = await hashPassword(data.password);

  const created = await withTransaction(async (connection) => {
    const user = await userModel.create(
      {
        universityId,
        fullName: data.fullName.trim(),
        email,
        phone: data.phone ? data.phone.trim() : null,
        department: data.department ? data.department.trim() : null,
        passwordHash,
        roleId: role.id,
      },
      connection
    );

    await auditService.record(
      {
        actorId: user.id,
        action: AUDIT_ACTIONS.USER_REGISTERED,
        entityType: 'USER',
        entityId: user.id,
        newValues: { universityId, fullName: user.fullName, email, role: role.name },
        ...meta,
      },
      connection
    );

    return user;
  });

  const tokenInfo = signAccessToken(created);
  return tokenResponse(created, tokenInfo);
}

async function login(identifier, password, meta = {}) {
  const normalized = identifier.trim();
  const user = await userModel.findByLogin(normalized);

  if (!user) {
    await auditService.record({
      actorId: null,
      action: AUDIT_ACTIONS.LOGIN_FAILED,
      entityType: 'AUTH',
      entityId: null,
      newValues: { reason: 'UNKNOWN_IDENTIFIER' },
      ...meta,
    });
    throw ApiError.unauthorized('The identifier or password is incorrect.', 'INVALID_CREDENTIALS');
  }

  if (user.lockedUntil && new Date(user.lockedUntil).getTime() > Date.now()) {
    await auditService.record({
      actorId: user.id,
      action: AUDIT_ACTIONS.LOGIN_FAILED,
      entityType: 'AUTH',
      entityId: user.id,
      newValues: { reason: 'ACCOUNT_LOCKED' },
      ...meta,
    });
    throw new ApiError(
      423,
      'This account is temporarily locked after repeated failed sign-in attempts. Try again later.',
      null,
      'ACCOUNT_LOCKED'
    );
  }

  if (user.status !== 'active') {
    await auditService.record({
      actorId: user.id,
      action: AUDIT_ACTIONS.LOGIN_FAILED,
      entityType: 'AUTH',
      entityId: user.id,
      newValues: { reason: 'ACCOUNT_INACTIVE' },
      ...meta,
    });
    throw ApiError.unauthorized('The identifier or password is incorrect.', 'INVALID_CREDENTIALS');
  }

  const passwordMatches = await verifyPassword(password, user.passwordHash);
  if (!passwordMatches) {
    await userModel.recordFailedLogin(user.id, env.login.maxAttempts, env.login.lockMinutes);
    await auditService.record({
      actorId: user.id,
      action: AUDIT_ACTIONS.LOGIN_FAILED,
      entityType: 'AUTH',
      entityId: user.id,
      newValues: { reason: 'INVALID_PASSWORD' },
      ...meta,
    });
    throw ApiError.unauthorized('The identifier or password is incorrect.', 'INVALID_CREDENTIALS');
  }

  await userModel.recordSuccessfulLogin(user.id);
  const currentUser = await userModel.findById(user.id);
  const tokenInfo = signAccessToken(currentUser);

  await auditService.record({
    actorId: currentUser.id,
    action: AUDIT_ACTIONS.LOGIN_SUCCESS,
    entityType: 'AUTH',
    entityId: currentUser.id,
    newValues: { role: currentUser.roleName },
    ...meta,
  });

  // Opportunistic cleanup of expired security tokens.
  tokenModel.deleteExpired().catch(() => {});

  return tokenResponse(currentUser, tokenInfo);
}

async function logout(user, authInfo, meta = {}) {
  if (authInfo && authInfo.jti) {
    await tokenModel.revoke({
      jti: authInfo.jti,
      userId: user.id,
      expiresAt: authInfo.expiresAt,
      reason: 'LOGOUT',
    });
  }

  await auditService.record({
    actorId: user.id,
    action: AUDIT_ACTIONS.LOGOUT,
    entityType: 'AUTH',
    entityId: user.id,
    ...meta,
  });

  return { signedOut: true };
}

async function getProfile(user) {
  return userModel.findById(user.id);
}

async function updateProfile(user, data, meta = {}) {
  const changes = {};
  const before = await userModel.findById(user.id);

  if (data.email !== undefined) {
    const email = data.email.trim().toLowerCase();
    const existing = await userModel.findByEmail(email);
    if (existing && Number(existing.id) !== Number(user.id)) {
      throw ApiError.conflict('An account with this email address already exists.', null, 'EMAIL_IN_USE');
    }
    changes.email = email;
  }
  if (data.phone !== undefined) {
    changes.phone = data.phone ? data.phone.trim() : null;
  }
  if (data.department !== undefined) {
    changes.department = data.department ? data.department.trim() : null;
  }

  if (!Object.keys(changes).length) {
    throw ApiError.badRequest('No profile changes were provided.');
  }

  const updated = await withTransaction(async (connection) => {
    const userRow = await userModel.updateProfile(user.id, changes, connection);
    await auditService.record(
      {
        actorId: user.id,
        action: AUDIT_ACTIONS.PROFILE_UPDATED,
        entityType: 'USER',
        entityId: user.id,
        oldValues: { email: before.email, phone: before.phone, department: before.department },
        newValues: changes,
        ...meta,
      },
      connection
    );
    return userRow;
  });

  return updated;
}

async function changePassword(user, currentPassword, newPassword, meta = {}) {
  const account = await userModel.findByIdWithPassword(user.id);
  if (!account) {
    throw ApiError.notFound('The account could not be found.');
  }

  const currentMatches = await verifyPassword(currentPassword, account.passwordHash);
  if (!currentMatches) {
    throw ApiError.badRequest('The current password is incorrect.', null, 'CURRENT_PASSWORD_INCORRECT');
  }

  if (await verifyPassword(newPassword, account.passwordHash)) {
    throw ApiError.badRequest('The new password must be different from the current password.', null, 'SAME_PASSWORD');
  }

  const newHash = await hashPassword(newPassword);

  const updatedUser = await withTransaction(async (connection) => {
    await userModel.updatePassword(user.id, newHash, connection);
    await auditService.record(
      {
        actorId: user.id,
        action: AUDIT_ACTIONS.PASSWORD_CHANGED,
        entityType: 'USER',
        entityId: user.id,
        ...meta,
      },
      connection
    );
    return userModel.findById(user.id, connection);
  });

  // Issue a fresh token because the password change invalidated all older
  // sessions through token_version.
  const tokenInfo = signAccessToken(updatedUser);
  return tokenResponse(updatedUser, tokenInfo);
}

async function requestPasswordReset(emailInput, meta = {}) {
  const email = emailInput.trim().toLowerCase();
  const user = await userModel.findByEmail(email);

  let resetToken = null;

  if (user && user.status === 'active') {
    resetToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(resetToken).digest('hex');
    const expiresAt = new Date(Date.now() + env.resetTokenExpiresMinutes * 60 * 1000);

    await tokenModel.createResetToken({ userId: user.id, tokenHash, expiresAt });

    await auditService.record({
      actorId: user.id,
      action: AUDIT_ACTIONS.PASSWORD_RESET_REQUESTED,
      entityType: 'USER',
      entityId: user.id,
      ...meta,
    });
  }

  const response = {
    message:
      'If an active account matches that email address, a password reset instruction has been created.',
  };

  // No external email service is part of the approved baseline. This flag lets
  // the development team test the reset flow without exposing tokens in
  // production.
  if (env.devReturnResetToken && resetToken) {
    response.resetToken = resetToken;
    response.expiresInMinutes = env.resetTokenExpiresMinutes;
  }

  return response;
}

async function resetPassword(token, newPassword, meta = {}) {
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  const resetRow = await tokenModel.findValidResetToken(tokenHash);

  if (!resetRow) {
    throw ApiError.badRequest(
      'The password reset token is invalid or has expired. Request a new reset link.',
      null,
      'INVALID_RESET_TOKEN'
    );
  }
  if (resetRow.status !== 'active') {
    throw ApiError.badRequest('This account is inactive. Contact the system administrator.', 'ACCOUNT_INACTIVE');
  }

  const newHash = await hashPassword(newPassword);

  await withTransaction(async (connection) => {
    await userModel.updatePassword(resetRow.userId, newHash, connection);
    await tokenModel.markResetTokenUsed(resetRow.id, connection);
    await auditService.record(
      {
        actorId: resetRow.userId,
        action: AUDIT_ACTIONS.PASSWORD_RESET_COMPLETED,
        entityType: 'USER',
        entityId: resetRow.userId,
        ...meta,
      },
      connection
    );
  });

  return { message: 'Your password has been reset. You can now sign in with the new password.' };
}

module.exports = {
  register,
  login,
  logout,
  getProfile,
  updateProfile,
  changePassword,
  requestPasswordReset,
  resetPassword,
};
