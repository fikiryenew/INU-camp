const adminService = require('../services/adminService');
const { requestMeta } = require('../utils/requestMeta');
const { success, created } = require('../utils/response');
const { parseIdParam } = require('../utils/params');

async function roles(req, res, next) {
  try {
    return success(res, await adminService.listRoles(req.user), 'Roles loaded.');
  } catch (error) {
    return next(error);
  }
}

async function listUsers(req, res, next) {
  try {
    const result = await adminService.listUsers(req.user, req.query);
    return success(res, result.items, 'Accounts loaded.', 200, result.meta);
  } catch (error) {
    return next(error);
  }
}

async function createUser(req, res, next) {
  try {
    const user = await adminService.createUser(req.user, req.body, requestMeta(req));
    return created(res, user, 'Account created.');
  } catch (error) {
    return next(error);
  }
}

async function getUser(req, res, next) {
  try {
    const userId = parseIdParam(req.params.id, 'account identifier');
    return success(res, await adminService.getUser(req.user, userId), 'Account loaded.');
  } catch (error) {
    return next(error);
  }
}

async function updateUser(req, res, next) {
  try {
    const userId = parseIdParam(req.params.id, 'account identifier');
    const user = await adminService.updateUser(req.user, userId, req.body, requestMeta(req));
    return success(res, user, 'Account updated.');
  } catch (error) {
    return next(error);
  }
}

async function setUserStatus(req, res, next) {
  try {
    const userId = parseIdParam(req.params.id, 'account identifier');
    const user = await adminService.setUserStatus(req.user, userId, req.body.status, requestMeta(req));
    return success(res, user, 'Account status updated.');
  } catch (error) {
    return next(error);
  }
}

async function setUserRole(req, res, next) {
  try {
    const userId = parseIdParam(req.params.id, 'account identifier');
    const user = await adminService.setUserRole(req.user, userId, req.body.role, requestMeta(req));
    return success(res, user, 'Account role updated.');
  } catch (error) {
    return next(error);
  }
}

async function resetUserPassword(req, res, next) {
  try {
    const userId = parseIdParam(req.params.id, 'account identifier');
    const result = await adminService.resetUserPassword(
      req.user,
      userId,
      req.body.newPassword,
      requestMeta(req)
    );
    return success(res, result, result.message);
  } catch (error) {
    return next(error);
  }
}

async function listCategories(req, res, next) {
  try {
    return success(res, await adminService.listAllCategories(req.user), 'Service categories loaded.');
  } catch (error) {
    return next(error);
  }
}

async function createCategory(req, res, next) {
  try {
    return created(
      res,
      await adminService.createCategory(req.user, req.body, requestMeta(req)),
      'Service category created.'
    );
  } catch (error) {
    return next(error);
  }
}

async function updateCategory(req, res, next) {
  try {
    const categoryId = parseIdParam(req.params.id, 'category identifier');
    return success(
      res,
      await adminService.updateCategory(req.user, categoryId, req.body, requestMeta(req)),
      'Service category updated.'
    );
  } catch (error) {
    return next(error);
  }
}

async function setCategoryStatus(req, res, next) {
  try {
    const categoryId = parseIdParam(req.params.id, 'category identifier');
    return success(
      res,
      await adminService.setCategoryStatus(req.user, categoryId, req.body.isActive, requestMeta(req)),
      'Service category status updated.'
    );
  } catch (error) {
    return next(error);
  }
}

async function listTeams(req, res, next) {
  try {
    return success(res, await adminService.listAllTeams(req.user, req.query), 'Service teams loaded.');
  } catch (error) {
    return next(error);
  }
}

async function createTeam(req, res, next) {
  try {
    return created(res, await adminService.createTeam(req.user, req.body, requestMeta(req)), 'Service team created.');
  } catch (error) {
    return next(error);
  }
}

async function updateTeam(req, res, next) {
  try {
    const teamId = parseIdParam(req.params.id, 'team identifier');
    return success(
      res,
      await adminService.updateTeam(req.user, teamId, req.body, requestMeta(req)),
      'Service team updated.'
    );
  } catch (error) {
    return next(error);
  }
}

async function setTeamStatus(req, res, next) {
  try {
    const teamId = parseIdParam(req.params.id, 'team identifier');
    return success(
      res,
      await adminService.setTeamStatus(req.user, teamId, req.body.isActive, requestMeta(req)),
      'Service team status updated.'
    );
  } catch (error) {
    return next(error);
  }
}

async function listLocations(req, res, next) {
  try {
    return success(res, await adminService.listAllLocations(req.user, req.query), 'Campus locations loaded.');
  } catch (error) {
    return next(error);
  }
}

async function createLocation(req, res, next) {
  try {
    return created(
      res,
      await adminService.createLocation(req.user, req.body, requestMeta(req)),
      'Campus location created.'
    );
  } catch (error) {
    return next(error);
  }
}

async function updateLocation(req, res, next) {
  try {
    const locationId = parseIdParam(req.params.id, 'location identifier');
    return success(
      res,
      await adminService.updateLocation(req.user, locationId, req.body, requestMeta(req)),
      'Campus location updated.'
    );
  } catch (error) {
    return next(error);
  }
}

async function setLocationStatus(req, res, next) {
  try {
    const locationId = parseIdParam(req.params.id, 'location identifier');
    return success(
      res,
      await adminService.setLocationStatus(req.user, locationId, req.body.isActive, requestMeta(req)),
      'Campus location status updated.'
    );
  } catch (error) {
    return next(error);
  }
}

async function listSettings(req, res, next) {
  try {
    return success(res, await adminService.listSettings(req.user), 'System settings loaded.');
  } catch (error) {
    return next(error);
  }
}

async function updateSetting(req, res, next) {
  try {
    return success(
      res,
      await adminService.updateSetting(req.user, req.params.key, req.body.value, requestMeta(req)),
      'System setting updated.'
    );
  } catch (error) {
    return next(error);
  }
}

async function listAuditLogs(req, res, next) {
  try {
    const result = await adminService.listAuditLogs(req.user, req.query);
    return success(res, result.items, 'Audit records loaded.', 200, result.meta);
  } catch (error) {
    return next(error);
  }
}

async function systemHealth(req, res, next) {
  try {
    return success(res, await adminService.getSystemHealth(req.user), 'System health loaded.');
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  roles,
  listUsers,
  createUser,
  getUser,
  updateUser,
  setUserStatus,
  setUserRole,
  resetUserPassword,
  listCategories,
  createCategory,
  updateCategory,
  setCategoryStatus,
  listTeams,
  createTeam,
  updateTeam,
  setTeamStatus,
  listLocations,
  createLocation,
  updateLocation,
  setLocationStatus,
  listSettings,
  updateSetting,
  listAuditLogs,
  systemHealth,
};
