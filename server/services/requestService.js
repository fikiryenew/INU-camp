const ApiError = require('../utils/ApiError');
const { withTransaction } = require('../config/database');
const {
  ROLES,
  REQUESTER_ROLES,
  REQUEST_STATUSES,
  PRIORITIES,
  PRIORITY_LABELS,
  NOTIFICATION_TYPES,
  AUDIT_ACTIONS,
} = require('../config/constants');
const { nextRequestReference } = require('../utils/reference');
const { getPagination, paginationMeta, escapeLike } = require('../utils/pagination');
const requestModel = require('../models/requestModel');
const categoryModel = require('../models/categoryModel');
const locationModel = require('../models/locationModel');
const statusHistoryModel = require('../models/statusHistoryModel');
const priorityHistoryModel = require('../models/priorityHistoryModel');
const assignmentModel = require('../models/assignmentModel');
const workUpdateModel = require('../models/workUpdateModel');
const attachmentModel = require('../models/attachmentModel');
const messageModel = require('../models/messageModel');
const feedbackModel = require('../models/feedbackModel');
const auditService = require('./auditService');
const notificationService = require('./notificationService');
const workflowService = require('./workflowService');
const accessService = require('./accessService');

function parseStatusFilter(rawStatus) {
  if (!rawStatus) {
    return null;
  }
  const values = String(rawStatus)
    .split(',')
    .map((item) => item.trim().toUpperCase())
    .filter(Boolean);
  const valid = Object.values(REQUEST_STATUSES);
  const invalid = values.filter((value) => !valid.includes(value));
  if (invalid.length) {
    throw ApiError.badRequest(`Unknown request status: ${invalid.join(', ')}.`);
  }
  return values;
}

function buildListFilters(user, query = {}) {
  if (user.roleName === ROLES.UNIVERSITY_MANAGEMENT) {
    throw ApiError.forbidden(
      'University Management receives aggregate reports only. Request-level records are not available to this role.',
      'SUMMARY_ACCESS_ONLY'
    );
  }

  const pagination = getPagination(query, {
    allowedSort: ['createdAt', 'updatedAt', 'referenceNo', 'status', 'priority', 'resolvedAt'],
    defaultSort: 'createdAt',
  });

  const filters = {
    ...pagination,
    statuses: parseStatusFilter(query.status),
    categoryId: query.categoryId ? Number(query.categoryId) : null,
    priority: query.priority || null,
    teamId: query.teamId ? Number(query.teamId) : null,
    technicianId: query.technicianId ? Number(query.technicianId) : null,
    requesterId: query.requesterId ? Number(query.requesterId) : null,
    search: query.search ? escapeLike(query.search.trim()) : null,
    unassigned: String(query.unassigned || '').toLowerCase() === 'true',
    dateFrom: query.dateFrom || null,
    dateTo: query.dateTo || null,
  };

  if (filters.priority && !PRIORITIES.includes(filters.priority)) {
    throw ApiError.badRequest('Priority must be low, medium or high.');
  }

  // Enforce row visibility from the authenticated account, never from a
  // client-supplied role or portal choice.
  if (REQUESTER_ROLES.includes(user.roleName)) {
    filters.requesterId = user.id;
    filters.technicianId = null;
  } else if (user.roleName === ROLES.SERVICE_TECHNICIAN) {
    filters.technicianId = user.id;
    filters.requesterId = null;
  }

  return filters;
}

async function listRequests(user, query = {}) {
  const filters = buildListFilters(user, query);
  const { rows, total } = await requestModel.list(filters);
  return {
    items: rows.map((row) => ({ ...row, hasFeedback: Boolean(row.hasFeedback), attachmentCount: Number(row.attachmentCount) })),
    meta: paginationMeta(total, filters.page, filters.limit),
  };
}

async function assertCategoryAndLocation(data, connection = null) {
  const category = await categoryModel.findById(data.categoryId, connection);
  if (!category || !category.isActive) {
    throw ApiError.badRequest('Select an active service category.');
  }

  let locationId = null;
  let locationText = data.locationText ? data.locationText.trim() : '';

  if (data.locationId) {
    const location = await locationModel.findById(data.locationId, connection);
    if (!location || !location.isActive) {
      throw ApiError.badRequest('Select an active campus location.');
    }
    locationId = location.id;
    locationText = locationText || [location.building, location.roomArea].filter(Boolean).join(' - ');
  }

  if (!locationText) {
    throw ApiError.badRequest('Campus location is required.');
  }

  return { category, locationId, locationText };
}

async function createRequest(user, data, file, meta = {}) {
  if (!REQUESTER_ROLES.includes(user.roleName)) {
    throw ApiError.forbidden('Only students, instructors and administrative staff can submit service requests.');
  }

  return withTransaction(async (connection) => {
    const { category, locationId, locationText } = await assertCategoryAndLocation(data, connection);
    const referenceNo = await nextRequestReference(connection);

    const requestId = await requestModel.create(
      {
        referenceNo,
        requesterId: user.id,
        categoryId: category.id,
        title: data.title.trim(),
        description: data.description.trim(),
        locationId,
        locationText,
        priority: data.priority || 'medium',
        status: REQUEST_STATUSES.SUBMITTED,
      },
      connection
    );

    await statusHistoryModel.create(
      {
        requestId,
        fromStatus: null,
        toStatus: REQUEST_STATUSES.SUBMITTED,
        actorId: user.id,
        note: 'Service request submitted.',
      },
      connection
    );

    if (file) {
      await attachmentModel.create(
        {
          requestId,
          uploadedBy: user.id,
          originalName: file.originalname,
          storedName: file.filename,
          mimeType: file.mimetype,
          sizeBytes: file.size,
        },
        connection
      );
    }

    await auditService.record(
      {
        actorId: user.id,
        action: AUDIT_ACTIONS.REQUEST_CREATED,
        entityType: 'SERVICE_REQUEST',
        entityId: requestId,
        newValues: {
          referenceNo,
          title: data.title.trim(),
          category: category.name,
          priority: data.priority || 'medium',
        },
        ...meta,
      },
      connection
    );

    const request = await requestModel.findById(requestId, connection);
    return request;
  });
}

async function getRequestDetail(user, requestId, connection = null) {
  const request = await requestModel.findById(requestId, connection);
  if (!request) {
    throw ApiError.notFound('The service request was not found.');
  }
  accessService.assertCanViewRequest(user, request);

  const [history, priorityHistory, assignments, workUpdates, attachments, messages] = await Promise.all([
    statusHistoryModel.listByRequest(requestId, connection),
    priorityHistoryModel.listByRequest(requestId, connection),
    assignmentModel.listByRequest(requestId, connection),
    workUpdateModel.listByRequest(requestId, connection),
    attachmentModel.listByRequest(requestId, connection),
    messageModel.listByRequest(requestId, connection),
  ]);

  const canSeeFeedback =
    accessService.isRequester(user) || accessService.isOversight(user);
  const feedback = canSeeFeedback ? await feedbackModel.findByRequest(requestId, connection) : null;

  return {
    ...request,
    hasFeedback: Boolean(request.hasFeedback),
    attachmentCount: Number(request.attachmentCount),
    history,
    priorityHistory,
    assignments,
    workUpdates,
    attachments,
    messages,
    feedback,
    canSubmitFeedback:
      accessService.isRequester(user) &&
      Number(request.requesterId) === Number(user.id) &&
      [REQUEST_STATUSES.RESOLVED, REQUEST_STATUSES.CLOSED].includes(request.status) &&
      !request.hasFeedback,
  };
}

async function updatePriority(user, requestId, data, meta = {}) {
  if (user.roleName !== ROLES.REQUEST_COORDINATOR) {
    throw ApiError.forbidden('Only a request coordinator can review or change priority.', 'COORDINATOR_ONLY');
  }

  return withTransaction(async (connection) => {
    const request = await requestModel.findByIdForUpdate(requestId, connection);
    if (!request) {
      throw ApiError.notFound('The service request was not found.');
    }
    if ([REQUEST_STATUSES.CLOSED, REQUEST_STATUSES.REJECTED].includes(request.status)) {
      throw ApiError.conflict('Priority cannot be changed after a request is closed or rejected.');
    }
    if (request.priority === data.priority) {
      throw ApiError.badRequest('The request already has this priority.');
    }
    if (!data.reason || data.reason.trim().length < 5) {
      throw ApiError.unprocessable('A reason of at least 5 characters is required when priority changes.');
    }

    await requestModel.updateWorkflowFields(requestId, { priority: data.priority }, connection);
    await priorityHistoryModel.create(
      {
        requestId,
        oldPriority: request.priority,
        newPriority: data.priority,
        changedBy: user.id,
        reason: data.reason.trim(),
      },
      connection
    );

    await auditService.record(
      {
        actorId: user.id,
        action: AUDIT_ACTIONS.REQUEST_PRIORITY_CHANGED,
        entityType: 'SERVICE_REQUEST',
        entityId: requestId,
        oldValues: { priority: request.priority },
        newValues: { priority: data.priority, reason: data.reason.trim() },
        ...meta,
      },
      connection
    );

    await notificationService.create(
      request.requesterId,
      {
        requestId,
        type: NOTIFICATION_TYPES.PRIORITY_CHANGED,
        title: 'Request priority updated',
        message: `The priority of request ${request.referenceNo} is now ${PRIORITY_LABELS[data.priority]}.`,
      },
      connection
    );

    return getRequestDetail(user, requestId, connection);
  });
}

async function changeStatus(user, requestId, data, meta = {}) {
  const targetStatus = data.status;

  return withTransaction(async (connection) => {
    const request = await requestModel.findByIdForUpdate(requestId, connection);
    if (!request) {
      throw ApiError.notFound('The service request was not found.');
    }

    workflowService.assertStatusTransition(user, request, targetStatus, data.note);
    const fields = { status: targetStatus };
    const now = new Date();

    if (targetStatus === REQUEST_STATUSES.CLOSED) {
      fields.closedAt = now;
      fields.closedBy = user.id;
    }
    if (targetStatus === REQUEST_STATUSES.REOPENED) {
      fields.reopenedAt = now;
      fields.closedAt = null;
      fields.closedBy = null;
      fields.resolvedAt = null;
      fields.resolvedBy = null;
      fields.startedAt = null;
      fields.rejectionReason = null;
    }
    if (targetStatus === REQUEST_STATUSES.REJECTED) {
      fields.rejectionReason = data.note.trim();
    }
    if (targetStatus === REQUEST_STATUSES.ESCALATED) {
      fields.escalatedAt = now;
    }

    await requestModel.updateWorkflowFields(requestId, fields, connection);
    await statusHistoryModel.create(
      {
        requestId,
        fromStatus: request.status,
        toStatus: targetStatus,
        actorId: user.id,
        note: data.note ? data.note.trim() : `Status changed to ${targetStatus}.`,
      },
      connection
    );

    await auditService.record(
      {
        actorId: user.id,
        action: AUDIT_ACTIONS.REQUEST_STATUS_CHANGED,
        entityType: 'SERVICE_REQUEST',
        entityId: requestId,
        oldValues: { status: request.status },
        newValues: { status: targetStatus, note: data.note || null },
        ...meta,
      },
      connection
    );

    const title = 'Request status updated';
    const message = `Request ${request.referenceNo} is now ${targetStatus.replace(/_/g, ' ').toLowerCase()}.`;

    if (targetStatus === REQUEST_STATUSES.ESCALATED) {
      await notificationService.create(
        request.requesterId,
        {
          requestId,
          type: NOTIFICATION_TYPES.REQUEST_ESCALATED,
          title: 'Request escalated',
          message: `Request ${request.referenceNo} has been escalated for supervisor support.`,
        },
        connection
      );
      await notificationService.notifyRoles(
        [ROLES.SERVICE_SUPERVISOR],
        {
          requestId,
          type: NOTIFICATION_TYPES.REQUEST_ESCALATED,
          title: 'Request awaiting supervisor support',
          message: `Request ${request.referenceNo} was escalated by ${user.fullName}.`,
        },
        { excludeUserId: user.id },
        connection
      );
    } else if (targetStatus === REQUEST_STATUSES.REOPENED) {
      await notificationService.create(
        request.requesterId,
        {
          requestId,
          type: NOTIFICATION_TYPES.REQUEST_REOPENED,
          title: 'Request reopened',
          message: `Request ${request.referenceNo} has been reopened for further handling.`,
        },
        connection
      );
      await notificationService.notifyRoles(
        [ROLES.REQUEST_COORDINATOR],
        {
          requestId,
          type: NOTIFICATION_TYPES.REQUEST_REOPENED,
          title: 'Request reopened',
          message: `Request ${request.referenceNo} was reopened and needs coordination.`,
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
          title,
          message,
        },
        connection
      );
    }

    return getRequestDetail(user, requestId, connection);
  });
}

async function getRequestHistory(user, requestId) {
  const request = await requestModel.findById(requestId);
  if (!request) {
    throw ApiError.notFound('The service request was not found.');
  }
  accessService.assertCanViewRequest(user, request);

  const [history, priorityHistory, assignments, workUpdates, messages] = await Promise.all([
    statusHistoryModel.listByRequest(requestId),
    priorityHistoryModel.listByRequest(requestId),
    assignmentModel.listByRequest(requestId),
    workUpdateModel.listByRequest(requestId),
    messageModel.listByRequest(requestId),
  ]);

  return { history, priorityHistory, assignments, workUpdates, messages };
}

module.exports = {
  listRequests,
  createRequest,
  getRequestDetail,
  updatePriority,
  changeStatus,
  getRequestHistory,
  parseStatusFilter,
};
