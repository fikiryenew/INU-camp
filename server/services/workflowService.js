const ApiError = require('../utils/ApiError');
const { ROLES, REQUEST_STATUSES, REQUEST_STATUS_VALUES } = require('../config/constants');

/**
 * Allowed coordinator/supervisor status changes through the generic status
 * endpoint. ASSIGNED is created only by the assignment endpoint; AWAITING
 * INFORMATION only by the clarification endpoint; IN_PROGRESS and RESOLVED only
 * by recorded technician work updates.
 */
const STATUS_TRANSITIONS = [
  {
    to: REQUEST_STATUSES.UNDER_REVIEW,
    from: [REQUEST_STATUSES.SUBMITTED, REQUEST_STATUSES.REOPENED],
    roles: [ROLES.REQUEST_COORDINATOR],
    requiresNote: false,
  },
  {
    to: REQUEST_STATUSES.ESCALATED,
    from: [REQUEST_STATUSES.UNDER_REVIEW, REQUEST_STATUSES.ASSIGNED, REQUEST_STATUSES.IN_PROGRESS],
    roles: [ROLES.REQUEST_COORDINATOR],
    requiresNote: true,
    noteLabel: 'escalation reason',
  },
  {
    to: REQUEST_STATUSES.CLOSED,
    from: [REQUEST_STATUSES.RESOLVED],
    roles: [ROLES.SERVICE_SUPERVISOR],
    requiresNote: false,
  },
  {
    to: REQUEST_STATUSES.REOPENED,
    from: [REQUEST_STATUSES.RESOLVED, REQUEST_STATUSES.CLOSED, REQUEST_STATUSES.REJECTED],
    roles: [ROLES.REQUEST_COORDINATOR, ROLES.SERVICE_SUPERVISOR],
    requiresNote: true,
    noteLabel: 'reopening reason',
  },
  {
    to: REQUEST_STATUSES.REJECTED,
    from: [
      REQUEST_STATUSES.SUBMITTED,
      REQUEST_STATUSES.UNDER_REVIEW,
      REQUEST_STATUSES.AWAITING_INFORMATION,
      REQUEST_STATUSES.REOPENED,
    ],
    roles: [ROLES.REQUEST_COORDINATOR, ROLES.SERVICE_SUPERVISOR],
    requiresNote: true,
    noteLabel: 'rejection reason',
  },
];

function findTransition(targetStatus, fromStatus) {
  return STATUS_TRANSITIONS.find(
    (rule) => rule.to === targetStatus && rule.from.includes(fromStatus)
  );
}

function assertStatusTransition(user, request, targetStatus, note) {
  if (!REQUEST_STATUS_VALUES.includes(targetStatus)) {
    throw ApiError.badRequest('The requested status is not part of the approved workflow.');
  }

  const rule = findTransition(targetStatus, request.status);
  if (!rule) {
    throw ApiError.conflict(
      `A request cannot move from ${request.status} to ${targetStatus} under the approved workflow.`,
      { from: request.status, to: targetStatus },
      'INVALID_STATUS_TRANSITION'
    );
  }

  if (!rule.roles.includes(user.roleName)) {
    throw ApiError.forbidden('Your role cannot perform this status change.', 'STATUS_ROLE_NOT_PERMITTED');
  }

  if (rule.requiresNote && (!note || String(note).trim().length < 5)) {
    throw ApiError.unprocessable(`Please provide a ${rule.noteLabel || 'reason'} of at least 5 characters.`);
  }

  return rule;
}

/**
 * Technician progress updates. Every update adds a WorkUpdate row; only a
 * change of status also adds a StatusHistory row.
 */
const WORK_UPDATE_RULES = [
  {
    to: REQUEST_STATUSES.IN_PROGRESS,
    from: [REQUEST_STATUSES.ASSIGNED, REQUEST_STATUSES.ESCALATED],
  },
  {
    to: REQUEST_STATUSES.ESCALATED,
    from: [REQUEST_STATUSES.ASSIGNED, REQUEST_STATUSES.IN_PROGRESS],
    requiresNote: true,
    noteLabel: 'escalation reason',
  },
  {
    to: REQUEST_STATUSES.RESOLVED,
    from: [REQUEST_STATUSES.ASSIGNED, REQUEST_STATUSES.IN_PROGRESS, REQUEST_STATUSES.ESCALATED],
    requiresNote: true,
    noteLabel: 'resolution note',
  },
];

function assertWorkUpdateTransition(user, request, progressStatus, workLog, resolutionDetails) {
  if (user.roleName !== ROLES.SERVICE_TECHNICIAN) {
    throw ApiError.forbidden('Only an assigned service technician can record service work.', 'TECHNICIAN_ONLY');
  }
  if (Number(request.assignedTechnicianId) !== Number(user.id)) {
    throw ApiError.forbidden('You can update work only for requests assigned to you.', 'NOT_ASSIGNED_TECHNICIAN');
  }

  // A work log on the current progress state is allowed (for example a second
  // In Progress note). A different state must follow the approved rules.
  if (progressStatus === request.status && progressStatus === REQUEST_STATUSES.IN_PROGRESS) {
    return { to: REQUEST_STATUSES.IN_PROGRESS, from: request.status, statusChanged: false };
  }

  const rule = WORK_UPDATE_RULES.find(
    (candidate) => candidate.to === progressStatus && candidate.from.includes(request.status)
  );

  if (!rule) {
    throw ApiError.conflict(
      `A work update cannot move this request from ${request.status} to ${progressStatus}.`,
      { from: request.status, to: progressStatus },
      'INVALID_WORK_TRANSITION'
    );
  }

  if (rule.requiresNote && (!workLog || workLog.trim().length < 5)) {
    throw ApiError.unprocessable(`Please provide a ${rule.noteLabel || 'note'} of at least 5 characters.`);
  }

  if (progressStatus === REQUEST_STATUSES.RESOLVED) {
    if (!resolutionDetails || resolutionDetails.trim().length < 10) {
      throw ApiError.unprocessable('Resolution details of at least 10 characters are required when resolving a request.');
    }
  }

  return { ...rule, statusChanged: true };
}

const ASSIGNABLE_STATUSES = [
  REQUEST_STATUSES.SUBMITTED,
  REQUEST_STATUSES.UNDER_REVIEW,
  REQUEST_STATUSES.ASSIGNED,
  REQUEST_STATUSES.IN_PROGRESS,
  REQUEST_STATUSES.ESCALATED,
  REQUEST_STATUSES.REOPENED,
];

function assertAssignable(user, request) {
  if (user.roleName !== ROLES.REQUEST_COORDINATOR) {
    throw ApiError.forbidden('Only a request coordinator can assign service work.', 'COORDINATOR_ONLY');
  }
  if (!ASSIGNABLE_STATUSES.includes(request.status)) {
    throw ApiError.conflict(
      `A request in ${request.status} cannot be assigned. Reopen it first if work is required again.`,
      { status: request.status },
      'REQUEST_NOT_ASSIGNABLE'
    );
  }
}

module.exports = {
  STATUS_TRANSITIONS,
  WORK_UPDATE_RULES,
  ASSIGNABLE_STATUSES,
  findTransition,
  assertStatusTransition,
  assertWorkUpdateTransition,
  assertAssignable,
};
