const ApiError = require('../utils/ApiError');
const { withTransaction } = require('../config/database');
const {
  ROLES,
  REQUEST_STATUSES,
  MESSAGE_TYPES,
  NOTIFICATION_TYPES,
  AUDIT_ACTIONS,
} = require('../config/constants');
const requestModel = require('../models/requestModel');
const messageModel = require('../models/messageModel');
const statusHistoryModel = require('../models/statusHistoryModel');
const auditService = require('./auditService');
const notificationService = require('./notificationService');
const accessService = require('./accessService');
const { getRequestDetail } = require('./requestService');

const CLARIFICATION_ALLOWED_FROM = [
  REQUEST_STATUSES.SUBMITTED,
  REQUEST_STATUSES.UNDER_REVIEW,
  REQUEST_STATUSES.ASSIGNED,
  REQUEST_STATUSES.IN_PROGRESS,
  REQUEST_STATUSES.ESCALATED,
  REQUEST_STATUSES.AWAITING_INFORMATION,
];

async function requestClarification(user, requestId, data, meta = {}) {
  if (user.roleName !== ROLES.REQUEST_COORDINATOR) {
    throw ApiError.forbidden('Only a request coordinator can request clarification.', 'COORDINATOR_ONLY');
  }

  return withTransaction(async (connection) => {
    const request = await requestModel.findByIdForUpdate(requestId, connection);
    if (!request) {
      throw ApiError.notFound('The service request was not found.');
    }
    if (!CLARIFICATION_ALLOWED_FROM.includes(request.status)) {
      throw ApiError.conflict(
        `Clarification cannot be requested while the request is ${request.status}.`,
        { status: request.status },
        'CLARIFICATION_NOT_ALLOWED'
      );
    }

    const messageId = await messageModel.create(
      {
        requestId,
        senderId: user.id,
        messageType: MESSAGE_TYPES.CLARIFICATION_REQUEST,
        message: data.message.trim(),
      },
      connection
    );

    if (request.status !== REQUEST_STATUSES.AWAITING_INFORMATION) {
      await requestModel.updateWorkflowFields(
        requestId,
        { status: REQUEST_STATUSES.AWAITING_INFORMATION },
        connection
      );
      await statusHistoryModel.create(
        {
          requestId,
          fromStatus: request.status,
          toStatus: REQUEST_STATUSES.AWAITING_INFORMATION,
          actorId: user.id,
          note: 'Clarification requested from the requester.',
        },
        connection
      );
    }

    await auditService.record(
      {
        actorId: user.id,
        action: AUDIT_ACTIONS.CLARIFICATION_REQUESTED,
        entityType: 'SERVICE_REQUEST',
        entityId: requestId,
        oldValues: { status: request.status },
        newValues: { status: REQUEST_STATUSES.AWAITING_INFORMATION, messageId },
        ...meta,
      },
      connection
    );

    await notificationService.create(
      request.requesterId,
      {
        requestId,
        type: NOTIFICATION_TYPES.CLARIFICATION_REQUESTED,
        title: 'Information requested for your service request',
        message: `More information is needed for request ${request.referenceNo}. Open the request to respond.`,
      },
      connection
    );

    return getRequestDetail(user, requestId, connection);
  });
}

async function respondToClarification(user, requestId, clarificationId, data, meta = {}) {
  return withTransaction(async (connection) => {
    const request = await requestModel.findByIdForUpdate(requestId, connection);
    if (!request) {
      throw ApiError.notFound('The service request was not found.');
    }
    accessService.assertRequesterOwns(user, request);

    if (request.status !== REQUEST_STATUSES.AWAITING_INFORMATION) {
      throw ApiError.conflict(
        'A clarification response can be submitted only while the request is Awaiting Information.',
        { status: request.status },
        'NOT_AWAITING_INFORMATION'
      );
    }

    const clarification = await messageModel.findById(clarificationId, connection);
    if (
      !clarification ||
      Number(clarification.requestId) !== Number(requestId) ||
      clarification.messageType !== MESSAGE_TYPES.CLARIFICATION_REQUEST
    ) {
      throw ApiError.notFound('The clarification request was not found on this service request.');
    }

    const responseId = await messageModel.create(
      {
        requestId,
        senderId: user.id,
        messageType: MESSAGE_TYPES.CLARIFICATION_RESPONSE,
        message: data.message.trim(),
        relatedMessageId: clarification.id,
      },
      connection
    );

    await requestModel.updateWorkflowFields(
      requestId,
      { status: REQUEST_STATUSES.UNDER_REVIEW },
      connection
    );
    await statusHistoryModel.create(
      {
        requestId,
        fromStatus: REQUEST_STATUSES.AWAITING_INFORMATION,
        toStatus: REQUEST_STATUSES.UNDER_REVIEW,
        actorId: user.id,
        note: 'Requester supplied the requested clarification.',
      },
      connection
    );

    await auditService.record(
      {
        actorId: user.id,
        action: AUDIT_ACTIONS.CLARIFICATION_RESPONDED,
        entityType: 'SERVICE_REQUEST',
        entityId: requestId,
        oldValues: { status: REQUEST_STATUSES.AWAITING_INFORMATION },
        newValues: { status: REQUEST_STATUSES.UNDER_REVIEW, messageId: responseId },
        ...meta,
      },
      connection
    );

    await notificationService.notifyRoles(
      [ROLES.REQUEST_COORDINATOR],
      {
        requestId,
        type: NOTIFICATION_TYPES.CLARIFICATION_RESPONDED,
        title: 'Clarification response received',
        message: `The requester responded to a clarification request on ${request.referenceNo}.`,
      },
      { excludeUserId: user.id },
      connection
    );

    if (request.assignedTechnicianId) {
      await notificationService.create(
        request.assignedTechnicianId,
        {
          requestId,
          type: NOTIFICATION_TYPES.CLARIFICATION_RESPONDED,
          title: 'Clarification response received',
          message: `New information was supplied for request ${request.referenceNo}.`,
        },
        connection
      );
    }

    return getRequestDetail(user, requestId, connection);
  });
}

async function listMessages(user, requestId) {
  const request = await requestModel.findById(requestId);
  if (!request) {
    throw ApiError.notFound('The service request was not found.');
  }
  accessService.assertCanViewRequest(user, request);
  return messageModel.listByRequest(requestId);
}

module.exports = {
  requestClarification,
  respondToClarification,
  listMessages,
};
