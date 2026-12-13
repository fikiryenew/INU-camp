const ApiError = require('../utils/ApiError');
const { withTransaction } = require('../config/database');
const {
  ROLES,
  REQUEST_STATUSES,
  NOTIFICATION_TYPES,
  AUDIT_ACTIONS,
} = require('../config/constants');
const requestModel = require('../models/requestModel');
const workUpdateModel = require('../models/workUpdateModel');
const statusHistoryModel = require('../models/statusHistoryModel');
const auditService = require('./auditService');
const notificationService = require('./notificationService');
const workflowService = require('./workflowService');
const accessService = require('./accessService');
const { getRequestDetail } = require('./requestService');

async function recordWorkUpdate(user, requestId, data, meta = {}) {
  if (user.roleName !== ROLES.SERVICE_TECHNICIAN) {
    throw ApiError.forbidden('Only a service technician can record a work update.', 'TECHNICIAN_ONLY');
  }

  return withTransaction(async (connection) => {
    const request = await requestModel.findByIdForUpdate(requestId, connection);
    if (!request) {
      throw ApiError.notFound('The service request was not found.');
    }

    const transition = workflowService.assertWorkUpdateTransition(
      user,
      request,
      data.progressStatus,
      data.workLog,
      data.resolutionDetails
    );

    const now = new Date();
    const fields = {};
    let statusHistoryId = null;

    if (transition.statusChanged) {
      fields.status = data.progressStatus;

      if (data.progressStatus === REQUEST_STATUSES.IN_PROGRESS) {
        fields.startedAt = request.startedAt || now;
      }
      if (data.progressStatus === REQUEST_STATUSES.ESCALATED) {
        fields.escalatedAt = now;
      }
      if (data.progressStatus === REQUEST_STATUSES.RESOLVED) {
        fields.resolvedBy = user.id;
        fields.resolvedAt = now;
      }

      statusHistoryId = await statusHistoryModel.create(
        {
          requestId,
          fromStatus: request.status,
          toStatus: data.progressStatus,
          actorId: user.id,
          note:
            data.progressStatus === REQUEST_STATUSES.RESOLVED
              ? data.resolutionDetails.trim()
              : data.workLog.trim(),
        },
        connection
      );

      await requestModel.updateWorkflowFields(requestId, fields, connection);
    }

    const updateId = await workUpdateModel.create(
      {
        requestId,
        technicianId: user.id,
        progressStatus: data.progressStatus,
        workLog: data.workLog.trim(),
        resolutionDetails: data.resolutionDetails ? data.resolutionDetails.trim() : null,
        statusHistoryId,
      },
      connection
    );

    await auditService.record(
      {
        actorId: user.id,
        action: AUDIT_ACTIONS.WORK_UPDATE_RECORDED,
        entityType: 'WORK_UPDATE',
        entityId: updateId,
        oldValues: { status: request.status },
        newValues: {
          requestId,
          progressStatus: data.progressStatus,
          statusChanged: transition.statusChanged,
          workLog: data.workLog.trim(),
          resolutionDetails: data.resolutionDetails ? data.resolutionDetails.trim() : null,
        },
        ...meta,
      },
      connection
    );

    if (transition.statusChanged) {
      if (data.progressStatus === REQUEST_STATUSES.RESOLVED) {
        await notificationService.create(
          request.requesterId,
          {
            requestId,
            type: NOTIFICATION_TYPES.REQUEST_RESOLVED,
            title: 'Service request resolved',
            message: `Request ${request.referenceNo} has been resolved. You may review the outcome and submit feedback.`,
          },
          connection
        );
        await notificationService.notifyRoles(
          [ROLES.REQUEST_COORDINATOR, ROLES.SERVICE_SUPERVISOR],
          {
            requestId,
            type: NOTIFICATION_TYPES.REQUEST_RESOLVED,
            title: 'Request resolved and awaiting closure',
            message: `Request ${request.referenceNo} was resolved by ${user.fullName}.`,
          },
          { excludeUserId: user.id },
          connection
        );
      } else if (data.progressStatus === REQUEST_STATUSES.ESCALATED) {
        await notificationService.create(
          request.requesterId,
          {
            requestId,
            type: NOTIFICATION_TYPES.REQUEST_ESCALATED,
            title: 'Service request escalated',
            message: `Request ${request.referenceNo} has been escalated for additional support.`,
          },
          connection
        );
        await notificationService.notifyRoles(
          [ROLES.SERVICE_SUPERVISOR, ROLES.REQUEST_COORDINATOR],
          {
            requestId,
            type: NOTIFICATION_TYPES.REQUEST_ESCALATED,
            title: 'Technician requested support',
            message: `Request ${request.referenceNo} was escalated by ${user.fullName}.`,
          },
          { excludeUserId: user.id },
          connection
        );
      } else {
        await notificationService.create(
          request.requesterId,
          {
            requestId,
            type: NOTIFICATION_TYPES.STATUS_CHANGED,
            title: 'Service work started',
            message: `Work has started on request ${request.referenceNo}.`,
          },
          connection
        );
      }
    }

    return getRequestDetail(user, requestId, connection);
  });
}

async function listWorkUpdates(user, requestId) {
  const request = await requestModel.findById(requestId);
  if (!request) {
    throw ApiError.notFound('The service request was not found.');
  }
  accessService.assertCanViewRequest(user, request);
  return workUpdateModel.listByRequest(requestId);
}

module.exports = {
  recordWorkUpdate,
  listWorkUpdates,
};
