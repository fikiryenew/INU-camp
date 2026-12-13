const requestService = require('../services/requestService');
const { requestMeta } = require('../utils/requestMeta');
const { success, created } = require('../utils/response');
const { parseIdParam } = require('../utils/params');

async function create(req, res, next) {
  try {
    const request = await requestService.createRequest(req.user, req.body, req.file, requestMeta(req));
    return created(res, request, `Service request ${request.referenceNo} submitted.`);
  } catch (error) {
    return next(error);
  }
}

async function list(req, res, next) {
  try {
    const result = await requestService.listRequests(req.user, req.query);
    return success(res, result.items, 'Service requests loaded.', 200, result.meta);
  } catch (error) {
    return next(error);
  }
}

async function detail(req, res, next) {
  try {
    const requestId = parseIdParam(req.params.id, 'request identifier');
    const request = await requestService.getRequestDetail(req.user, requestId);
    return success(res, request, 'Service request loaded.');
  } catch (error) {
    return next(error);
  }
}

async function history(req, res, next) {
  try {
    const requestId = parseIdParam(req.params.id, 'request identifier');
    const result = await requestService.getRequestHistory(req.user, requestId);
    return success(res, result, 'Request history loaded.');
  } catch (error) {
    return next(error);
  }
}

async function updatePriority(req, res, next) {
  try {
    const requestId = parseIdParam(req.params.id, 'request identifier');
    const request = await requestService.updatePriority(req.user, requestId, req.body, requestMeta(req));
    return success(res, request, 'Request priority updated.');
  } catch (error) {
    return next(error);
  }
}

async function changeStatus(req, res, next) {
  try {
    const requestId = parseIdParam(req.params.id, 'request identifier');
    const request = await requestService.changeStatus(req.user, requestId, req.body, requestMeta(req));
    return success(res, request, 'Request status updated.');
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  create,
  list,
  detail,
  history,
  updatePriority,
  changeStatus,
};
