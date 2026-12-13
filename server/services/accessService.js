const ApiError = require('../utils/ApiError');
const { REQUESTER_ROLES, ROLES } = require('../config/constants');

function isRequester(user) {
  return REQUESTER_ROLES.includes(user.roleName);
}

function isOversight(user) {
  return [ROLES.REQUEST_COORDINATOR, ROLES.SERVICE_SUPERVISOR, ROLES.SYSTEM_ADMINISTRATOR].includes(
    user.roleName
  );
}

function isAssignedTechnician(user, request) {
  return (
    user.roleName === ROLES.SERVICE_TECHNICIAN &&
    Number(request.assignedTechnicianId) === Number(user.id)
  );
}

/**
 * Server-side request visibility. UI navigation is not trusted; every read
 * must pass through this rule (NFR-02, BR-02).
 */
function canViewRequest(user, request) {
  if (!user || !request) {
    return false;
  }
  if (isRequester(user)) {
    return Number(request.requesterId) === Number(user.id);
  }
  if (user.roleName === ROLES.SERVICE_TECHNICIAN) {
    return isAssignedTechnician(user, request);
  }
  if ([ROLES.REQUEST_COORDINATOR, ROLES.SERVICE_SUPERVISOR, ROLES.SYSTEM_ADMINISTRATOR].includes(user.roleName)) {
    return true;
  }
  // University Management receives aggregate reports only (BR-08).
  return false;
}

function assertCanViewRequest(user, request) {
  if (!canViewRequest(user, request)) {
    throw ApiError.forbidden('You do not have access to this service request.', 'REQUEST_ACCESS_DENIED');
  }
}

function assertRequesterOwns(user, request) {
  if (!isRequester(user) || Number(request.requesterId) !== Number(user.id)) {
    throw ApiError.forbidden('Only the requester who submitted this request can perform this action.', 'OWNER_ONLY');
  }
}

module.exports = {
  isRequester,
  isOversight,
  isAssignedTechnician,
  canViewRequest,
  assertCanViewRequest,
  assertRequesterOwns,
};
