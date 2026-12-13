const ApiError = require('../utils/ApiError');
const { withTransaction, query } = require('../config/database');
const {
  ROLES,
  ALL_ROLES,
  AUDIT_ACTIONS,
  NOTIFICATION_TYPES,
  ACTIVE_REQUEST_STATUSES,
} = require('../config/constants');
const { hashPassword } = require('../utils/password');
const { getPagination, paginationMeta, escapeLike } = require('../utils/pagination');
const userModel = require('../models/userModel');
const roleModel = require('../models/roleModel');
const categoryModel = require('../models/categoryModel');
const teamModel = require('../models/teamModel');
const locationModel = require('../models/locationModel');
const settingModel = require('../models/settingModel');
const reportModel = require('../models/reportModel');
const notificationService = require('./notificationService');
const auditService = require('./auditService');

const USER_SORT = ['createdAt', 'fullName', 'lastLoginAt', 'status', 'roleName'];
const AUDIT_SORT = ['createdAt'];

function assertSystemAdmin(user) {
  if (!user || user.roleName !== ROLES.SYSTEM_ADMINISTRATOR) {
    throw ApiError.forbidden('Only the system administrator can perform this action.', 'ADMIN_ONLY');
  }
}

async function listRoles(user) {
  assertSystemAdmin(user);
  return roleModel.findAll();
}

async function listUsers(user, queryParams = {}) {
  assertSystemAdmin(user);
  const pagination = getPagination(queryParams, {
    allowedSort: USER_SORT,
    defaultSort: 'createdAt',
  });

  if (queryParams.role && !ALL_ROLES.includes(queryParams.role)) {
    throw ApiError.badRequest('Unknown role filter.');
  }
  if (queryParams.status && !['active', 'inactive'].includes(queryParams.status)) {
    throw ApiError.badRequest('Status filter must be active or inactive.');
  }

  const filters = {
    roleName: queryParams.role || null,
    status: queryParams.status || null,
    search: queryParams.search ? escapeLike(queryParams.search.trim()) : null,
    limit: pagination.limit,
    offset: pagination.offset,
    sortBy: pagination.sortBy,
    order: pagination.order,
  };

  const { rows, total } = await userModel.list(filters);
  return { items: rows, meta: paginationMeta(total, pagination.page, pagination.limit) };
}

async function createUser(actor, data, meta = {}) {
  assertSystemAdmin(actor);

  const role = await roleModel.findByName(data.role);
  if (!role) {
    throw ApiError.badRequest('Select a valid role for the new account.');
  }

  const email = data.email.trim().toLowerCase();
  const universityId = data.universityId.trim();

  if (await userModel.findByEmail(email)) {
    throw ApiError.conflict('An account with this email address already exists.', null, 'EMAIL_IN_USE');
  }
  if (await userModel.findByUniversityId(universityId)) {
    throw ApiError.conflict('An account with this university identifier already exists.', null, 'UNIVERSITY_ID_IN_USE');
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
        status: data.status === 'inactive' ? 'inactive' : 'active',
      },
      connection
    );

    await auditService.record(
      {
        actorId: actor.id,
        action: AUDIT_ACTIONS.USER_CREATED,
        entityType: 'USER',
        entityId: user.id,
        newValues: {
          universityId: user.universityId,
          fullName: user.fullName,
          email: user.email,
          role: role.name,
          status: user.status,
        },
        ...meta,
      },
      connection
    );

    if (user.status === 'active') {
      await notificationService.create(
        user.id,
        {
          type: NOTIFICATION_TYPES.ACCOUNT_CREATED,
          title: 'Your INU CampServe account was created',
          message: `An account was created for you by the system administrator. Sign in with your university email address.`,
        },
        connection
      );
    }

    return user;
  });

  return created;
}

async function getUser(user, userId) {
  assertSystemAdmin(user);
  const account = await userModel.findById(userId);
  if (!account) {
    throw ApiError.notFound('The account was not found.');
  }
  return account;
}

async function updateUser(actor, userId, data, meta = {}) {
  assertSystemAdmin(actor);

  const existing = await userModel.findById(userId);
  if (!existing) {
    throw ApiError.notFound('The account was not found.');
  }

  const changes = {
    fullName: data.fullName !== undefined ? data.fullName.trim() : existing.fullName,
    email: data.email !== undefined ? data.email.trim().toLowerCase() : existing.email,
    phone: data.phone !== undefined ? (data.phone ? data.phone.trim() : null) : existing.phone,
    department:
      data.department !== undefined ? (data.department ? data.department.trim() : null) : existing.department,
  };

  if (changes.email !== existing.email) {
    const duplicate = await userModel.findByEmail(changes.email);
    if (duplicate && Number(duplicate.id) !== Number(userId)) {
      throw ApiError.conflict('An account with this email address already exists.', null, 'EMAIL_IN_USE');
    }
  }

  return withTransaction(async (connection) => {
    const updated = await userModel.adminUpdate(userId, changes, connection);
    await auditService.record(
      {
        actorId: actor.id,
        action: AUDIT_ACTIONS.USER_UPDATED,
        entityType: 'USER',
        entityId: userId,
        oldValues: {
          fullName: existing.fullName,
          email: existing.email,
          phone: existing.phone,
          department: existing.department,
        },
        newValues: changes,
        ...meta,
      },
      connection
    );
    return updated;
  });
}

async function setUserStatus(actor, userId, status, meta = {}) {
  assertSystemAdmin(actor);

  if (!['active', 'inactive'].includes(status)) {
    throw ApiError.badRequest('Account status must be active or inactive.');
  }

  const target = await userModel.findById(userId);
  if (!target) {
    throw ApiError.notFound('The account was not found.');
  }
  if (target.status === status) {
    return target;
  }
  if (Number(target.id) === Number(actor.id) && status === 'inactive') {
    throw ApiError.conflict('You cannot deactivate your own administrator account.', null, 'SELF_DEACTIVATION');
  }
  if (target.status === 'active' && target.roleName === ROLES.SYSTEM_ADMINISTRATOR && status === 'inactive') {
    const activeAdmins = await userModel.countActiveByRole(ROLES.SYSTEM_ADMINISTRATOR);
    if (activeAdmins <= 1) {
      throw ApiError.conflict(
        'At least one active system administrator must remain.',
        null,
        'LAST_ADMINISTRATOR'
      );
    }
  }

  return withTransaction(async (connection) => {
    const updated = await userModel.updateStatus(userId, status, connection);
    await auditService.record(
      {
        actorId: actor.id,
        action: AUDIT_ACTIONS.USER_STATUS_CHANGED,
        entityType: 'USER',
        entityId: userId,
        oldValues: { status: target.status },
        newValues: { status },
        ...meta,
      },
      connection
    );

    await notificationService.create(
      userId,
      {
        type: NOTIFICATION_TYPES.ACCOUNT_STATUS_CHANGED,
        title: 'Account status changed',
        message:
          status === 'active'
            ? 'Your INU CampServe account has been reactivated.'
            : 'Your INU CampServe account has been deactivated. Contact the system administrator.',
      },
      connection
    );

    return updated;
  });
}

async function setUserRole(actor, userId, roleName, meta = {}) {
  assertSystemAdmin(actor);

  const role = await roleModel.findByName(roleName);
  if (!role) {
    throw ApiError.badRequest('Select a valid role.');
  }

  const target = await userModel.findById(userId);
  if (!target) {
    throw ApiError.notFound('The account was not found.');
  }
  if (target.roleName === role.name) {
    return target;
  }
  if (Number(target.id) === Number(actor.id)) {
    throw ApiError.conflict('You cannot change your own role.', null, 'SELF_ROLE_CHANGE');
  }
  if (target.roleName === ROLES.SYSTEM_ADMINISTRATOR && target.status === 'active') {
    const activeAdmins = await userModel.countActiveByRole(ROLES.SYSTEM_ADMINISTRATOR);
    if (activeAdmins <= 1) {
      throw ApiError.conflict(
        'At least one active system administrator must remain.',
        null,
        'LAST_ADMINISTRATOR'
      );
    }
  }

  return withTransaction(async (connection) => {
    const updated = await userModel.updateRole(userId, role.id, connection);
    await auditService.record(
      {
        actorId: actor.id,
        action: AUDIT_ACTIONS.USER_ROLE_CHANGED,
        entityType: 'USER',
        entityId: userId,
        oldValues: { role: target.roleName },
        newValues: { role: role.name },
        ...meta,
      },
      connection
    );

    await notificationService.create(
      userId,
      {
        type: NOTIFICATION_TYPES.ACCOUNT_ROLE_CHANGED,
        title: 'Account role changed',
        message: `Your INU CampServe account role is now ${role.displayName}. Sign in again to use the new role.`,
      },
      connection
    );

    return updated;
  });
}

async function resetUserPassword(actor, userId, newPassword, meta = {}) {
  assertSystemAdmin(actor);

  const target = await userModel.findById(userId);
  if (!target) {
    throw ApiError.notFound('The account was not found.');
  }

  const passwordHash = await hashPassword(newPassword);

  await withTransaction(async (connection) => {
    await userModel.updatePassword(userId, passwordHash, connection);
    await auditService.record(
      {
        actorId: actor.id,
        action: AUDIT_ACTIONS.PASSWORD_RESET_COMPLETED,
        entityType: 'USER',
        entityId: userId,
        newValues: { initiatedBy: 'ADMINISTRATOR' },
        ...meta,
      },
      connection
    );
  });

  return {
    id: Number(userId),
    message:
      'The password was reset and all existing sessions for the account were invalidated. Share the temporary password securely.',
  };
}

// ---------------------------------------------------------------------------
// Service catalogue administration
// ---------------------------------------------------------------------------
async function listAllCategories(user) {
  assertSystemAdmin(user);
  const rows = await categoryModel.findAll({ activeOnly: false });
  return rows.map((row) => ({ ...row, isActive: Boolean(row.isActive) }));
}

async function createCategory(actor, data, meta = {}) {
  assertSystemAdmin(actor);

  const code = data.code.trim().toUpperCase();
  if (await categoryModel.findByCode(code)) {
    throw ApiError.conflict('A service category with this code already exists.', null, 'CATEGORY_CODE_IN_USE');
  }

  return withTransaction(async (connection) => {
    const category = await categoryModel.create(
      {
        code,
        name: data.name.trim(),
        description: data.description ? data.description.trim() : null,
        responsibleDepartment: data.responsibleDepartment ? data.responsibleDepartment.trim() : null,
        isActive: data.isActive !== false,
      },
      connection
    );

    await auditService.record(
      {
        actorId: actor.id,
        action: AUDIT_ACTIONS.CATEGORY_CREATED,
        entityType: 'SERVICE_CATEGORY',
        entityId: category.id,
        newValues: { code: category.code, name: category.name },
        ...meta,
      },
      connection
    );

    return { ...category, isActive: Boolean(category.isActive) };
  });
}

async function updateCategory(actor, categoryId, data, meta = {}) {
  assertSystemAdmin(actor);

  const existing = await categoryModel.findById(categoryId);
  if (!existing) {
    throw ApiError.notFound('The service category was not found.');
  }

  return withTransaction(async (connection) => {
    const category = await categoryModel.update(
      categoryId,
      {
        name: data.name ? data.name.trim() : undefined,
        description: data.description !== undefined ? data.description : undefined,
        responsibleDepartment:
          data.responsibleDepartment !== undefined ? data.responsibleDepartment : undefined,
        isActive: data.isActive,
      },
      connection
    );

    await auditService.record(
      {
        actorId: actor.id,
        action: AUDIT_ACTIONS.CATEGORY_UPDATED,
        entityType: 'SERVICE_CATEGORY',
        entityId: categoryId,
        oldValues: { name: existing.name, description: existing.description },
        newValues: {
          name: category.name,
          description: category.description,
          isActive: Boolean(category.isActive),
        },
        ...meta,
      },
      connection
    );

    return { ...category, isActive: Boolean(category.isActive) };
  });
}

async function setCategoryStatus(actor, categoryId, isActive, meta = {}) {
  assertSystemAdmin(actor);

  const existing = await categoryModel.findById(categoryId);
  if (!existing) {
    throw ApiError.notFound('The service category was not found.');
  }
  if (Boolean(existing.isActive) === Boolean(isActive)) {
    return { ...existing, isActive: Boolean(existing.isActive) };
  }

  return withTransaction(async (connection) => {
    const category = await categoryModel.setActive(categoryId, isActive, connection);
    await auditService.record(
      {
        actorId: actor.id,
        action: isActive ? AUDIT_ACTIONS.CATEGORY_UPDATED : AUDIT_ACTIONS.CATEGORY_DEACTIVATED,
        entityType: 'SERVICE_CATEGORY',
        entityId: categoryId,
        oldValues: { isActive: Boolean(existing.isActive) },
        newValues: { isActive: Boolean(isActive) },
        ...meta,
      },
      connection
    );
    return { ...category, isActive: Boolean(category.isActive) };
  });
}

// ---------------------------------------------------------------------------
// Service teams
// ---------------------------------------------------------------------------
async function listAllTeams(user, queryParams = {}) {
  assertSystemAdmin(user);
  const rows = await teamModel.findAll({
    categoryId: queryParams.categoryId ? Number(queryParams.categoryId) : null,
    activeOnly: false,
  });
  return rows.map((row) => ({ ...row, isActive: Boolean(row.isActive) }));
}

async function createTeam(actor, data, meta = {}) {
  assertSystemAdmin(actor);

  const category = await categoryModel.findById(data.categoryId);
  if (!category) {
    throw ApiError.badRequest('Select an existing service category for the team.');
  }

  return withTransaction(async (connection) => {
    const team = await teamModel.create(
      {
        categoryId: data.categoryId,
        name: data.name.trim(),
        description: data.description ? data.description.trim() : null,
        contactEmail: data.contactEmail ? data.contactEmail.trim().toLowerCase() : null,
        isActive: data.isActive !== false,
      },
      connection
    );

    await auditService.record(
      {
        actorId: actor.id,
        action: AUDIT_ACTIONS.TEAM_CREATED,
        entityType: 'SERVICE_TEAM',
        entityId: team.id,
        newValues: { name: team.name, category: category.name },
        ...meta,
      },
      connection
    );

    return { ...team, isActive: Boolean(team.isActive) };
  });
}

async function updateTeam(actor, teamId, data, meta = {}) {
  assertSystemAdmin(actor);

  const existing = await teamModel.findById(teamId);
  if (!existing) {
    throw ApiError.notFound('The service team was not found.');
  }
  if (data.categoryId) {
    const category = await categoryModel.findById(data.categoryId);
    if (!category) {
      throw ApiError.badRequest('Select an existing service category for the team.');
    }
  }

  return withTransaction(async (connection) => {
    const team = await teamModel.update(
      teamId,
      {
        categoryId: data.categoryId || undefined,
        name: data.name ? data.name.trim() : undefined,
        description: data.description !== undefined ? data.description : undefined,
        contactEmail: data.contactEmail !== undefined ? data.contactEmail : undefined,
        isActive: data.isActive,
      },
      connection
    );

    await auditService.record(
      {
        actorId: actor.id,
        action: AUDIT_ACTIONS.TEAM_UPDATED,
        entityType: 'SERVICE_TEAM',
        entityId: teamId,
        oldValues: { name: existing.name, categoryId: existing.categoryId },
        newValues: { name: team.name, categoryId: team.categoryId, isActive: Boolean(team.isActive) },
        ...meta,
      },
      connection
    );

    return { ...team, isActive: Boolean(team.isActive) };
  });
}

async function setTeamStatus(actor, teamId, isActive, meta = {}) {
  assertSystemAdmin(actor);

  const existing = await teamModel.findById(teamId);
  if (!existing) {
    throw ApiError.notFound('The service team was not found.');
  }
  if (Boolean(existing.isActive) === Boolean(isActive)) {
    return { ...existing, isActive: Boolean(existing.isActive) };
  }

  return withTransaction(async (connection) => {
    const team = await teamModel.setActive(teamId, isActive, connection);
    await auditService.record(
      {
        actorId: actor.id,
        action: isActive ? AUDIT_ACTIONS.TEAM_UPDATED : AUDIT_ACTIONS.TEAM_DEACTIVATED,
        entityType: 'SERVICE_TEAM',
        entityId: teamId,
        oldValues: { isActive: Boolean(existing.isActive) },
        newValues: { isActive: Boolean(isActive) },
        ...meta,
      },
      connection
    );
    return { ...team, isActive: Boolean(team.isActive) };
  });
}

// ---------------------------------------------------------------------------
// Campus locations
// ---------------------------------------------------------------------------
async function listAllLocations(user, queryParams = {}) {
  assertSystemAdmin(user);
  const rows = await locationModel.findAll({
    activeOnly: false,
    search: queryParams.search ? escapeLike(queryParams.search.trim()) : null,
  });
  return rows.map((row) => ({ ...row, isActive: Boolean(row.isActive) }));
}

async function createLocation(actor, data, meta = {}) {
  assertSystemAdmin(actor);

  return withTransaction(async (connection) => {
    const location = await locationModel.create(
      {
        building: data.building.trim(),
        roomArea: data.roomArea ? data.roomArea.trim() : null,
        description: data.description ? data.description.trim() : null,
        isActive: data.isActive !== false,
      },
      connection
    );

    await auditService.record(
      {
        actorId: actor.id,
        action: AUDIT_ACTIONS.LOCATION_CREATED,
        entityType: 'CAMPUS_LOCATION',
        entityId: location.id,
        newValues: { building: location.building, roomArea: location.roomArea },
        ...meta,
      },
      connection
    );

    return { ...location, isActive: Boolean(location.isActive) };
  });
}

async function updateLocation(actor, locationId, data, meta = {}) {
  assertSystemAdmin(actor);

  const existing = await locationModel.findById(locationId);
  if (!existing) {
    throw ApiError.notFound('The campus location was not found.');
  }

  return withTransaction(async (connection) => {
    const location = await locationModel.update(
      locationId,
      {
        building: data.building ? data.building.trim() : undefined,
        roomArea: data.roomArea !== undefined ? data.roomArea : undefined,
        description: data.description !== undefined ? data.description : undefined,
        isActive: data.isActive,
      },
      connection
    );

    await auditService.record(
      {
        actorId: actor.id,
        action: AUDIT_ACTIONS.LOCATION_UPDATED,
        entityType: 'CAMPUS_LOCATION',
        entityId: locationId,
        oldValues: { building: existing.building, roomArea: existing.roomArea },
        newValues: { building: location.building, roomArea: location.roomArea, isActive: Boolean(location.isActive) },
        ...meta,
      },
      connection
    );

    return { ...location, isActive: Boolean(location.isActive) };
  });
}

async function setLocationStatus(actor, locationId, isActive, meta = {}) {
  assertSystemAdmin(actor);

  const existing = await locationModel.findById(locationId);
  if (!existing) {
    throw ApiError.notFound('The campus location was not found.');
  }
  if (Boolean(existing.isActive) === Boolean(isActive)) {
    return { ...existing, isActive: Boolean(existing.isActive) };
  }

  return withTransaction(async (connection) => {
    const location = await locationModel.setActive(locationId, isActive, connection);
    await auditService.record(
      {
        actorId: actor.id,
        action: isActive ? AUDIT_ACTIONS.LOCATION_UPDATED : AUDIT_ACTIONS.LOCATION_DEACTIVATED,
        entityType: 'CAMPUS_LOCATION',
        entityId: locationId,
        oldValues: { isActive: Boolean(existing.isActive) },
        newValues: { isActive: Boolean(isActive) },
        ...meta,
      },
      connection
    );
    return { ...location, isActive: Boolean(location.isActive) };
  });
}

// ---------------------------------------------------------------------------
// Settings, audit logs, system health
// ---------------------------------------------------------------------------
async function listSettings(user) {
  assertSystemAdmin(user);
  return settingModel.findAll();
}

async function updateSetting(actor, settingKey, settingValue, meta = {}) {
  assertSystemAdmin(actor);

  const key = String(settingKey || '').trim();
  if (!/^[a-z][a-z0-9_]{2,79}$/.test(key)) {
    throw ApiError.badRequest('Setting keys must use lowercase letters, digits and underscores.');
  }
  if (settingValue === undefined || settingValue === null || String(settingValue).length > 2000) {
    throw ApiError.badRequest('Provide a setting value of at most 2000 characters.');
  }

  const existing = await settingModel.findByKey(key);

  return withTransaction(async (connection) => {
    const setting = await settingModel.upsert(key, String(settingValue), actor.id, null, connection);
    await auditService.record(
      {
        actorId: actor.id,
        action: AUDIT_ACTIONS.SETTING_UPDATED,
        entityType: 'SYSTEM_SETTING',
        entityId: setting.id,
        oldValues: existing ? { value: existing.settingValue } : null,
        newValues: { key, value: setting.settingValue },
        ...meta,
      },
      connection
    );
    return setting;
  });
}

async function listAuditLogs(user, queryParams = {}) {
  assertSystemAdmin(user);

  const pagination = getPagination(queryParams, {
    allowedSort: AUDIT_SORT,
    defaultSort: 'createdAt',
  });

  const filters = {
    actorId: queryParams.actorId ? Number(queryParams.actorId) : null,
    action: queryParams.action || null,
    entityType: queryParams.entityType || null,
    entityId: queryParams.entityId || null,
    dateFrom: queryParams.dateFrom || null,
    dateTo: queryParams.dateTo || null,
    search: queryParams.search ? escapeLike(queryParams.search.trim()) : null,
    limit: pagination.limit,
    offset: pagination.offset,
  };

  const { rows, total } = await auditService.list(filters);
  return { items: rows, meta: paginationMeta(total, pagination.page, pagination.limit) };
}

async function getSystemHealth(user) {
  assertSystemAdmin(user);

  const startedAt = Date.now();
  await query('SELECT 1');
  const databaseLatencyMs = Date.now() - startedAt;

  const [
    userTotals,
    roleCounts,
    requestTotals,
    categoryTotals,
    teamTotals,
    auditEventsToday,
    unreadNotifications,
    activeAssignments,
  ] = await Promise.all([
    query(
      `SELECT COUNT(*) AS total,
              COALESCE(SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END), 0) AS active,
              COALESCE(SUM(CASE WHEN status = 'inactive' THEN 1 ELSE 0 END), 0) AS inactive
       FROM users`
    ).then((rows) => rows[0]),
    userModel.countByRole(),
    reportModel.totals(),
    query('SELECT COUNT(*) AS total, COALESCE(SUM(is_active), 0) AS active FROM service_categories').then(
      (rows) => rows[0]
    ),
    query('SELECT COUNT(*) AS total, COALESCE(SUM(is_active), 0) AS active FROM service_teams').then(
      (rows) => rows[0]
    ),
    auditService.countToday(),
    query('SELECT COUNT(*) AS total FROM notifications WHERE is_read = 0').then((rows) => rows[0].total),
    query(
      `SELECT COUNT(*) AS total FROM service_requests
       WHERE assigned_technician_id IS NOT NULL AND status IN (${ACTIVE_REQUEST_STATUSES.map(() => '?').join(', ')})`,
      ACTIVE_REQUEST_STATUSES
    ).then((rows) => rows[0].total),
  ]);

  return {
    status: 'ok',
    database: { status: 'connected', latencyMs: databaseLatencyMs },
    uptimeSeconds: Math.round(process.uptime()),
    nodeVersion: process.version,
    users: {
      total: Number(userTotals.total),
      active: Number(userTotals.active),
      inactive: Number(userTotals.inactive),
      byRole: roleCounts,
    },
    requests: requestTotals,
    categories: { total: Number(categoryTotals.total), active: Number(categoryTotals.active) },
    teams: { total: Number(teamTotals.total), active: Number(teamTotals.active) },
    auditEventsToday,
    unreadNotifications: Number(unreadNotifications),
    activeAssignments: Number(activeAssignments),
  };
}

module.exports = {
  listRoles,
  listUsers,
  createUser,
  getUser,
  updateUser,
  setUserStatus,
  setUserRole,
  resetUserPassword,
  listAllCategories,
  createCategory,
  updateCategory,
  setCategoryStatus,
  listAllTeams,
  createTeam,
  updateTeam,
  setTeamStatus,
  listAllLocations,
  createLocation,
  updateLocation,
  setLocationStatus,
  listSettings,
  updateSetting,
  listAuditLogs,
  getSystemHealth,
};
