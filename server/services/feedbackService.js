const ApiError = require('../utils/ApiError');
const { withTransaction } = require('../config/database');
const { ROLES, REQUEST_STATUSES, NOTIFICATION_TYPES, AUDIT_ACTIONS } = require('../config/constants');
const requestModel = require('../models/requestModel');
const feedbackModel = require('../models/feedbackModel');
const auditService = require('./auditService');
const notificationService = require('./notificationService');
const accessService = require('./accessService');

const FEEDBACK_ALLOWED_STATUSES = [REQUEST_STATUSES.RESOLVED, REQUEST_STATUSES.CLOSED];

async function submitFeedback(user, requestId, data, meta = {}) {
  return withTransaction(async (connection) => {
    const request = await requestModel.findByIdForUpdate(requestId, connection);
    if (!request) {
      throw ApiError.notFound('The service request was not found.');
    }
    accessService.assertRequesterOwns(user, request);

    if (!FEEDBACK_ALLOWED_STATUSES.includes(request.status)) {
      throw ApiError.conflict(
        'Feedback can be submitted only after the request has been resolved or closed.',
        { status: request.status },
        'FEEDBACK_NOT_AVAILABLE'
      );
    }

    const existing = await feedbackModel.findByRequest(requestId, connection);
    if (existing) {
      throw ApiError.conflict('Feedback has already been submitted for this service request.', null, 'FEEDBACK_EXISTS');
    }

    const feedback = await feedbackModel.create(
      {
        requestId,
        requesterId: user.id,
        rating: data.rating,
        comment: data.comment ? data.comment.trim() : null,
      },
      connection
    );

    await auditService.record(
      {
        actorId: user.id,
        action: AUDIT_ACTIONS.FEEDBACK_SUBMITTED,
        entityType: 'SERVICE_REQUEST',
        entityId: requestId,
        newValues: { rating: data.rating, comment: data.comment ? data.comment.trim() : null },
        ...meta,
      },
      connection
    );

    await notificationService.notifyRoles(
      [ROLES.REQUEST_COORDINATOR, ROLES.SERVICE_SUPERVISOR],
      {
        requestId,
        type: NOTIFICATION_TYPES.FEEDBACK_RECEIVED,
        title: 'Service feedback received',
        message: `Feedback (${data.rating}/5) was submitted for request ${request.referenceNo}.`,
      },
      { excludeUserId: user.id },
      connection
    );

    if (request.assignedTechnicianId) {
      await notificationService.create(
        request.assignedTechnicianId,
        {
          requestId,
          type: NOTIFICATION_TYPES.FEEDBACK_RECEIVED,
          title: 'Service feedback received',
          message: `Feedback (${data.rating}/5) was submitted for request ${request.referenceNo}.`,
        },
        connection
      );
    }

    return feedback;
  });
}

async function getFeedback(user, requestId) {
  const request = await requestModel.findById(requestId);
  if (!request) {
    throw ApiError.notFound('The service request was not found.');
  }
  accessService.assertCanViewRequest(user, request);
  return feedbackModel.findByRequest(requestId);
}

module.exports = {
  submitFeedback,
  getFeedback,
};
