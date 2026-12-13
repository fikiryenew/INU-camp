const assignmentService = require('../services/assignmentService');
const workUpdateService = require('../services/workUpdateService');
const clarificationService = require('../services/clarificationService');
const { requestMeta } = require('../utils/requestMeta');
const { success, created } = require('../utils/response');
const { parseIdParam } = require('../utils/params');

async function assign(req, res, next) {
  try {
    const requestId = parseIdParam(req.params.id, 'request identifier');
    const request = await assignmentService.assignRequest(req.user, requestId, req.body, requestMeta(req));
    return success(res, request, 'Service work assigned.');
  } catch (error) {
    return next(error);
  }
}

async function listAssignments(req, res, next) {
  try {
    const requestId = parseIdParam(req.params.id, 'request identifier');
    const assignments = await assignmentService.listAssignments(req.user, requestId);
    return success(res, assignments, 'Assignment history loaded.');
  } catch (error) {
    return next(error);
  }
}

async function createWorkUpdate(req, res, next) {
  try {
    const requestId = parseIdParam(req.params.id, 'request identifier');
    const request = await workUpdateService.recordWorkUpdate(req.user, requestId, req.body, requestMeta(req));
    return success(res, request, 'Work update recorded.');
  } catch (error) {
    return next(error);
  }
}

async function listWorkUpdates(req, res, next) {
  try {
    const requestId = parseIdParam(req.params.id, 'request identifier');
    const updates = await workUpdateService.listWorkUpdates(req.user, requestId);
    return success(res, updates, 'Work updates loaded.');
  } catch (error) {
    return next(error);
  }
}

async function requestClarification(req, res, next) {
  try {
    const requestId = parseIdParam(req.params.id, 'request identifier');
    const request = await clarificationService.requestClarification(
      req.user,
      requestId,
      req.body,
      requestMeta(req)
    );
    return created(res, request, 'Clarification requested from the requester.');
  } catch (error) {
    return next(error);
  }
}

async function respondToClarification(req, res, next) {
  try {
    const requestId = parseIdParam(req.params.id, 'request identifier');
    const clarificationId = parseIdParam(req.params.clarificationId, 'clarification identifier');
    const request = await clarificationService.respondToClarification(
      req.user,
      requestId,
      clarificationId,
      req.body,
      requestMeta(req)
    );
    return created(res, request, 'Clarification response submitted.');
  } catch (error) {
    return next(error);
  }
}

async function listMessages(req, res, next) {
  try {
    const requestId = parseIdParam(req.params.id, 'request identifier');
    const messages = await clarificationService.listMessages(req.user, requestId);
    return success(res, messages, 'Clarification messages loaded.');
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  assign,
  listAssignments,
  createWorkUpdate,
  listWorkUpdates,
  requestClarification,
  respondToClarification,
  listMessages,
};
