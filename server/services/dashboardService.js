const { ROLES, REQUEST_STATUSES } = require('../config/constants');
const reportModel = require('../models/reportModel');
const requestModel = require('../models/requestModel');
const userModel = require('../models/userModel');
const categoryModel = require('../models/categoryModel');
const teamModel = require('../models/teamModel');
const auditService = require('../services/auditService');

/**
 * The dashboard is role-aware. Requesters and technicians see only their own
 * work; coordinators and supervisors see operational queues; the system
 * administrator sees system health; university management sees aggregates.
 */
async function getDashboard(user) {
  if (user.roleName === ROLES.STUDENT || user.roleName === ROLES.INSTRUCTOR || user.roleName === ROLES.ADMINISTRATIVE_STAFF) {
    const [summary, recent] = await Promise.all([
      reportModel.requesterSummary(user.id),
      requestModel.findRecentByRequester(user.id, 5),
    ]);
    return { role: user.roleName, summary, recent };
  }

  if (user.roleName === ROLES.SERVICE_TECHNICIAN) {
    const [summary, recent] = await Promise.all([
      reportModel.technicianSummary(user.id),
      requestModel.findRecentAssigned(user.id, 5),
    ]);
    return { role: user.roleName, summary, recent };
  }

  if (user.roleName === ROLES.REQUEST_COORDINATOR) {
    const [summary, queue, escalated] = await Promise.all([
      reportModel.coordinatorSummary(),
      requestModel.findRecentQueue(6),
      requestModel.findRecentEscalated(4),
    ]);
    return { role: user.roleName, summary, recent: queue, escalated };
  }

  if (user.roleName === ROLES.SERVICE_SUPERVISOR) {
    const [summary, escalated, awaitingClosure] = await Promise.all([
      reportModel.coordinatorSummary(),
      requestModel.findRecentEscalated(6),
      requestModel.list(
        { status: REQUEST_STATUSES.RESOLVED, limit: 6, offset: 0, sortBy: 'updatedAt', order: 'DESC' }
      ),
    ]);
    return { role: user.roleName, summary, recent: escalated, awaitingClosure: awaitingClosure.rows };
  }

  if (user.roleName === ROLES.SYSTEM_ADMINISTRATOR) {
    const [requestTotals, totalUsers, activeUsers, usersByRole, categories, teams, auditsToday] = await Promise.all([
      reportModel.totals(),
      userModel.countAll(),
      userModel.countActive(),
      userModel.countByRole(),
      categoryModel.countActive(),
      teamModel.countActive(),
      auditService.countToday(),
    ]);
    return {
      role: user.roleName,
      summary: {
        totalUsers,
        activeUsers,
        inactiveUsers: totalUsers - activeUsers,
        totalRequests: requestTotals.total,
        activeRequests: requestTotals.active,
        resolvedRequests: requestTotals.resolved,
        closedRequests: requestTotals.closed,
        activeCategories: categories,
        activeTeams: teams,
        auditEventsToday: auditsToday,
      },
      usersByRole,
    };
  }

  if (user.roleName === ROLES.UNIVERSITY_MANAGEMENT) {
    const [summary, byCategory, feedback] = await Promise.all([
      reportModel.managementSummary(),
      reportModel.byCategory(),
      reportModel.feedbackSummary(),
    ]);
    return { role: user.roleName, summary, byCategory, feedback };
  }

  return { role: user.roleName ?? 'unknown', summary: {} };
}

module.exports = {
  getDashboard,
};
