const authService = require('../services/authService');
const { requestMeta } = require('../utils/requestMeta');
const { success, created } = require('../utils/response');

async function register(req, res, next) {
  try {
    const result = await authService.register(req.body, requestMeta(req));
    return created(res, result, 'Your account has been created and you are signed in.');
  } catch (error) {
    return next(error);
  }
}

async function login(req, res, next) {
  try {
    const identifier = req.body.identifier || req.body.email;
    const result = await authService.login(identifier, req.body.password, requestMeta(req));
    return success(res, result, 'Signed in successfully.');
  } catch (error) {
    return next(error);
  }
}

async function logout(req, res, next) {
  try {
    const result = await authService.logout(req.user, req.auth, requestMeta(req));
    return success(res, result, 'Signed out successfully.');
  } catch (error) {
    return next(error);
  }
}

async function me(req, res, next) {
  try {
    const profile = await authService.getProfile(req.user);
    return success(res, profile, 'Profile loaded.');
  } catch (error) {
    return next(error);
  }
}

async function updateMe(req, res, next) {
  try {
    const profile = await authService.updateProfile(req.user, req.body, requestMeta(req));
    return success(res, profile, 'Profile updated.');
  } catch (error) {
    return next(error);
  }
}

async function changePassword(req, res, next) {
  try {
    const result = await authService.changePassword(
      req.user,
      req.body.currentPassword,
      req.body.newPassword,
      requestMeta(req)
    );
    return success(res, result, 'Password changed. Replace your saved session token with the new one.');
  } catch (error) {
    return next(error);
  }
}

async function forgotPassword(req, res, next) {
  try {
    const result = await authService.requestPasswordReset(req.body.email, requestMeta(req));
    return success(res, result, result.message);
  } catch (error) {
    return next(error);
  }
}

async function resetPassword(req, res, next) {
  try {
    const result = await authService.resetPassword(req.body.token, req.body.newPassword, requestMeta(req));
    return success(res, result, result.message);
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  register,
  login,
  logout,
  me,
  updateMe,
  changePassword,
  forgotPassword,
  resetPassword,
};
