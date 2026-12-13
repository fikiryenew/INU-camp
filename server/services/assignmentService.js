const ApiError = require('../utils/ApiError');
const { withTransaction } = require('../config/database');
const {
  ROLES,
  REQUEST_STATUSES,
  NOTIFICATION_TYPES,
  AUDIT_ACTIONS,
} = require('../config/constants');
const requestModel = require('../models/requestModel');
const teamModel = require('../models/teamModel');
const assignmentModel = require('../models/assignmentModel');
const userModel = require('../models/userModel');
const statusHistoryModel = require('../models/statusHistoryModel');
const auditService = require('./auditService');
const notificationService = require('./notificationService');
const workflowService = require('./workflowService');
const accessService = require('./accessService');
const { getRequestDetail } = require('./requestService');

async function assignRequest(user, requestId, data, meta = {}) {
  if (user.roleName !== ROLES.REQUEST_COORDINATOR) {
    throw ApiError.forbidden('Only a request coordinator can assign or reassign service work.', 'COORDINATOR_ONLY');
  }

  return withTransaction(async (connection) => {
    const request = await requestModel.findByIdForUpdate(requestId, connection);
    if (!request) {
      throw ApiError.notFound('The service request was not found.');
    }
    workflowService.assertAssignable(user, request);

    const team = await teamModel.findById(data.teamId, connection);
    if (!team || !team.isActive) {
      throw ApiError.badRequest('Select an active service team.');
    }
    if (Number(team.categoryId) !== Number(request.categoryId)) {
      throw ApiError.badRequest(
        `The selected team handles ${team.categoryName}, which does not match this request category.`,
        null,
        'TEAM_CATEGORY_MISMATCH'
      );
    }

    let technician = null;
    if (data.technicianId) {
      technician = await userModel.findById(data.technicianId, connection);
      if (!technician || technician.status !== 'active' || technician.roleName !== ROLES.SERVICE_TECHNICIAN) {
        throw ApiError.badRequest('Select an active service technician.');
      }
    }

    const previousAssignment = await assignmentModel.findActive(requestId, connection);
    const isReassignment = Boolean(previousAssignment);
    const sameTeam = Number(request.assignedTeamId) === Number(team.id);
    const sameTechnician = Number(request.assignedTechnicianId || 0) === Number(technician ? technician.id : 0);

    if (
      isReassignment &&
      sameTeam &&
      sameTechnician &&
      [REQUEST_STATUSES.ASSIGNED, REQUEST_STATUSES.IN_PROGRESS, REQUEST_STATUSES.ESCALATED].includes(
        request.status
      )
    ) {
      throw ApiError.badRequest('This request is already assigned to the selected team and technician.');
    }

    if (isReassignment && (!data.reason || data.reason.trim().length < 5)) {
      throw ApiError.unprocessable('A reassignment reason of at least 5 characters is required.');
    }

    const oldTechnicianId = request.assignedTechnicianId;

    await assignmentModel.deactivateActive(requestId, connection);
    await assignmentModel.create(
      {
        requestId,
        teamId: team.id,
        technicianId: technician ? technician.id : null,
        assignedBy: user.id,
        action: isReassignment ? 'REASSIGNED' : 'ASSIGNED',
        reason: data.reason ? data.reason.trim() : null,
      },
      connection
    );

    await requestModel.updateWorkflowFields(
      requestId,
      {
        status: REQUEST_STATUSES.ASSIGNED,
        assignedTeamId: team.id,
        assignedTechnicianId: technician ? technician.id : null,
        assignedAt: new Date(),
        startedAt: null,
      },
      connection
    );

    if (request.status !== REQUEST_STATUSES.ASSIGNED) {
      await statusHistoryModel.create(
        {
          requestId,
          fromStatus: request.status,
          toStatus: REQUEST_STATUSES.ASSIGNED,
          actorId: user.id,
          note: `Assigned to ${team.name}${technician ? ` and ${technician.fullName}` : ''}.`,
        },
        connection
      );
    }

    await auditService.record(
      {
        actorId: user.id,
        action: isReassignment ? AUDIT_ACTIONS.REQUEST_REASSIGNED : AUDIT_ACTIONS.REQUEST_ASSIGNED,
        entityType: 'SERVICE_REQUEST',
        entityId: requestId,
        oldValues: {
          teamId: request.assignedTeamId,
          technicianId: request.assignedTechnicianId,
          status: request.status,
        },
        newValues: {
          teamId: team.id,
          teamName: team.name,
          technicianId: technician ? technician.id : null,
          technicianName: technician ? technician.fullName : null,
          reason: data.reason || null,
        },
        ...meta,
      },
      connection
    );

    await notificationService.create(
      request.requesterId,
      {
        requestId,
        type: isReassignment ? NOTIFICATION_TYPES.REQUEST_REASSIGNED : NOTIFICATION_TYPES.REQUEST_ASSIGNED,
        title: isReassignment ? 'Service request reassigned' : 'Service request assigned',
        message: `Request ${request.referenceNo} has been assigned to ${team.name}${
          technician ? ` (${technician.fullName})` : ''
        }.`,
      },
      connection
    );

    if (technician) {
      await notificationService.create(
        technician.id,
        {
          requestId,
          type: NOTIFICATION_TYPES.REQUEST_ASSIGNED,
          title: 'New service work assigned',
          message: `Request ${request.referenceNo} has been assigned to you.`,
        },
        connection
      );
    }

    if (isReassignment && oldTechnicianId && Number(oldTechnicianId) !== Number(technician ? technician.id : 0)) {
      await notificationService.create(
        oldTechnicianId,
        {
          requestId,
          type: NOTIFICATION_TYPES.REQUEST_REASSIGNED,
          title: 'Service work reassigned',
          message: `Request ${request.referenceNo} has been reassigned to another team or technician.`,
        },
        connection
      );
    }

    return getRequestDetail(user, requestId, connection);
  });
}

async function listAssignments(user, requestId) {
  const request = await requestModel.findById(requestId);
  if (!request) {
    throw ApiError.notFound('The service request was not found.');
  }
  accessService.assertCanViewRequest(user, request);
  return assignmentModel.listByRequest(requestId);
}

module.exports = {
  assignRequest,
  listAssignments,
};
