const noticeService = require('../services/noticeService');
const { requestMeta } = require('../utils/requestMeta');
const { success, created } = require('../utils/response');
const { parseIdParam } = require('../utils/params');

async function list(req, res, next) {
  try {
    const result = await noticeService.listNotices(req.user, req.query);
    return success(res, result.items, 'Campus notices loaded.', 200, result.meta);
  } catch (error) {
    return next(error);
  }
}

async function detail(req, res, next) {
  try {
    const noticeId = parseIdParam(req.params.id, 'notice identifier');
    const notice = await noticeService.getNotice(req.user, noticeId);
    return success(res, notice, 'Campus notice loaded.');
  } catch (error) {
    return next(error);
  }
}

async function create(req, res, next) {
  try {
    const notice = await noticeService.createNotice(req.user, req.body, requestMeta(req));
    return created(res, notice, 'Campus notice published.');
  } catch (error) {
    return next(error);
  }
}

async function update(req, res, next) {
  try {
    const noticeId = parseIdParam(req.params.id, 'notice identifier');
    const notice = await noticeService.updateNotice(req.user, noticeId, req.body, requestMeta(req));
    return success(res, notice, 'Campus notice updated.');
  } catch (error) {
    return next(error);
  }
}

async function remove(req, res, next) {
  try {
    const noticeId = parseIdParam(req.params.id, 'notice identifier');
    const notice = await noticeService.deactivateNotice(req.user, noticeId, requestMeta(req));
    return success(res, notice, 'Campus notice unpublished.');
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  list,
  detail,
  create,
  update,
  remove,
};
