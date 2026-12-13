const attachmentService = require('../services/attachmentService');
const feedbackService = require('../services/feedbackService');
const { requestMeta } = require('../utils/requestMeta');
const { success, created } = require('../utils/response');
const { parseIdParam } = require('../utils/params');

async function upload(req, res, next) {
  try {
    const requestId = parseIdParam(req.params.id, 'request identifier');
    const attachment = await attachmentService.uploadAttachment(
      req.user,
      requestId,
      req.file,
      requestMeta(req)
    );
    return created(res, attachment, 'Evidence file uploaded.');
  } catch (error) {
    return next(error);
  }
}

async function list(req, res, next) {
  try {
    const requestId = parseIdParam(req.params.id, 'request identifier');
    const attachments = await attachmentService.listAttachments(req.user, requestId);
    return success(res, attachments, 'Evidence files loaded.');
  } catch (error) {
    return next(error);
  }
}

async function download(req, res, next) {
  try {
    const requestId = parseIdParam(req.params.id, 'request identifier');
    const attachmentId = parseIdParam(req.params.attachmentId, 'attachment identifier');
    const { attachment, absolutePath } = await attachmentService.getAttachmentForDownload(
      req.user,
      requestId,
      attachmentId
    );

    res.setHeader('X-Content-Type-Options', 'nosniff');
    return res.download(absolutePath, attachment.originalName, (error) => {
      if (error && !res.headersSent) {
        next(error);
      }
    });
  } catch (error) {
    return next(error);
  }
}

async function remove(req, res, next) {
  try {
    const requestId = parseIdParam(req.params.id, 'request identifier');
    const attachmentId = parseIdParam(req.params.attachmentId, 'attachment identifier');
    const result = await attachmentService.deleteAttachment(
      req.user,
      requestId,
      attachmentId,
      requestMeta(req)
    );
    return success(res, result, 'Evidence file removed.');
  } catch (error) {
    return next(error);
  }
}

async function submitFeedback(req, res, next) {
  try {
    const requestId = parseIdParam(req.params.id, 'request identifier');
    const feedback = await feedbackService.submitFeedback(req.user, requestId, req.body, requestMeta(req));
    return created(res, feedback, 'Thank you. Your feedback has been recorded.');
  } catch (error) {
    return next(error);
  }
}

async function getFeedback(req, res, next) {
  try {
    const requestId = parseIdParam(req.params.id, 'request identifier');
    const feedback = await feedbackService.getFeedback(req.user, requestId);
    return success(res, feedback, feedback ? 'Feedback loaded.' : 'No feedback has been submitted yet.');
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  upload,
  list,
  download,
  remove,
  submitFeedback,
  getFeedback,
};
