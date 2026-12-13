const { run } = require('../utils/db');
const { ACTIVE_REQUEST_STATUSES } = require('../config/constants');

function dateFilter(alias, filters = {}, column = 'created_at') {
  const where = [];
  const params = [];
  if (filters.from) {
    where.push(`${alias}.${column} >= ?`);
    params.push(`${filters.from} 00:00:00`);
  }
  if (filters.to) {
    where.push(`${alias}.${column} < DATE_ADD(?, INTERVAL 1 DAY)`);
    params.push(filters.to);
  }
  return {
    sql: where.length ? `AND ${where.join(' AND ')}` : '',
    whereSql: where.length ? `WHERE ${where.join(' AND ')}` : '',
    params,
  };
}

function activePlaceholders() {
  return ACTIVE_REQUEST_STATUSES.map(() => '?').join(', ');
}

async function totals(filters = {}, connection = null) {
  const date = dateFilter('r', filters);
  const rows = await run(
    connection,
    `SELECT
       COUNT(*) AS total,
       COALESCE(SUM(CASE WHEN r.status IN (${activePlaceholders()}) THEN 1 ELSE 0 END), 0) AS active,
       COALESCE(SUM(CASE WHEN r.status = 'SUBMITTED' THEN 1 ELSE 0 END), 0) AS submitted,
       COALESCE(SUM(CASE WHEN r.status = 'UNDER_REVIEW' THEN 1 ELSE 0 END), 0) AS underReview,
       COALESCE(SUM(CASE WHEN r.status = 'AWAITING_INFORMATION' THEN 1 ELSE 0 END), 0) AS awaitingInformation,
       COALESCE(SUM(CASE WHEN r.status = 'ASSIGNED' THEN 1 ELSE 0 END), 0) AS assigned,
       COALESCE(SUM(CASE WHEN r.status = 'IN_PROGRESS' THEN 1 ELSE 0 END), 0) AS inProgress,
       COALESCE(SUM(CASE WHEN r.status = 'ESCALATED' THEN 1 ELSE 0 END), 0) AS escalated,
       COALESCE(SUM(CASE WHEN r.status = 'RESOLVED' THEN 1 ELSE 0 END), 0) AS resolved,
       COALESCE(SUM(CASE WHEN r.status = 'CLOSED' THEN 1 ELSE 0 END), 0) AS closed,
       COALESCE(SUM(CASE WHEN r.status = 'REOPENED' THEN 1 ELSE 0 END), 0) AS reopened,
       COALESCE(SUM(CASE WHEN r.status = 'REJECTED' THEN 1 ELSE 0 END), 0) AS rejected,
       COALESCE(SUM(CASE WHEN r.assigned_team_id IS NULL THEN 1 ELSE 0 END), 0) AS unassigned,
       ROUND(AVG(CASE WHEN r.resolved_at IS NOT NULL
         THEN TIMESTAMPDIFF(MINUTE, r.created_at, r.resolved_at) / 60 END), 2) AS averageResolutionHours
     FROM service_requests r
     WHERE 1 = 1 ${date.sql}`,
    [...ACTIVE_REQUEST_STATUSES, ...date.params]
  );

  const row = rows[0] || {};
  Object.keys(row).forEach((key) => {
    if (key !== 'averageResolutionHours') {
      row[key] = Number(row[key]);
    } else {
      row[key] = row[key] === null ? null : Number(row[key]);
    }
  });
  return row;
}

async function byStatus(filters = {}, connection = null) {
  const date = dateFilter('r', filters);
  return run(
    connection,
    `SELECT r.status, COUNT(*) AS total
     FROM service_requests r
     WHERE 1 = 1 ${date.sql}
     GROUP BY r.status
     ORDER BY FIELD(r.status, 'SUBMITTED','UNDER_REVIEW','AWAITING_INFORMATION','ASSIGNED',
       'IN_PROGRESS','ESCALATED','RESOLVED','CLOSED','REOPENED','REJECTED')`,
    date.params
  ).then((rows) => rows.map((row) => ({ status: row.status, total: Number(row.total) })));
}

async function byCategory(filters = {}, connection = null) {
  const date = dateFilter('r', filters);
  const rows = await run(
    connection,
    `SELECT
       c.id AS categoryId, c.code AS categoryCode, c.name AS categoryName,
       COUNT(r.id) AS total,
       COALESCE(SUM(CASE WHEN r.status IN (${activePlaceholders()}) THEN 1 ELSE 0 END), 0) AS active,
       COALESCE(SUM(CASE WHEN r.status = 'RESOLVED' THEN 1 ELSE 0 END), 0) AS resolved,
       COALESCE(SUM(CASE WHEN r.status = 'CLOSED' THEN 1 ELSE 0 END), 0) AS closed,
       ROUND(AVG(CASE WHEN r.resolved_at IS NOT NULL
         THEN TIMESTAMPDIFF(MINUTE, r.created_at, r.resolved_at) / 60 END), 2) AS averageResolutionHours
     FROM service_categories c
     LEFT JOIN service_requests r ON r.category_id = c.id
       AND 1 = 1 ${date.sql.replace(/r\.created_at/g, 'r.created_at')}
     GROUP BY c.id, c.code, c.name
     ORDER BY total DESC, c.name ASC`,
    [...ACTIVE_REQUEST_STATUSES, ...date.params]
  );
  return rows.map((row) => ({
    ...row,
    total: Number(row.total),
    active: Number(row.active),
    resolved: Number(row.resolved),
    closed: Number(row.closed),
    averageResolutionHours: row.averageResolutionHours === null ? null : Number(row.averageResolutionHours),
  }));
}

async function byPriority(filters = {}, connection = null) {
  const date = dateFilter('r', filters);
  const rows = await run(
    connection,
    `SELECT r.priority, COUNT(*) AS total
     FROM service_requests r
     WHERE 1 = 1 ${date.sql}
     GROUP BY r.priority
     ORDER BY FIELD(r.priority, 'high','medium','low')`,
    date.params
  );
  return rows.map((row) => ({ priority: row.priority, total: Number(row.total) }));
}

async function byTeam(filters = {}, connection = null) {
  const date = dateFilter('r', filters);
  const rows = await run(
    connection,
    `SELECT
       t.id AS teamId, t.name AS teamName, c.name AS categoryName,
       COUNT(r.id) AS total,
       COALESCE(SUM(CASE WHEN r.status IN (${activePlaceholders()}) THEN 1 ELSE 0 END), 0) AS active,
       COALESCE(SUM(CASE WHEN r.status IN ('RESOLVED','CLOSED') THEN 1 ELSE 0 END), 0) AS completed,
       COALESCE(SUM(CASE WHEN r.status = 'ESCALATED' THEN 1 ELSE 0 END), 0) AS escalated,
       ROUND(AVG(CASE WHEN r.resolved_at IS NOT NULL
         THEN TIMESTAMPDIFF(MINUTE, r.created_at, r.resolved_at) / 60 END), 2) AS averageResolutionHours
     FROM service_teams t
     JOIN service_categories c ON c.id = t.category_id
     LEFT JOIN service_requests r ON r.assigned_team_id = t.id
       AND 1 = 1 ${date.sql.replace(/r\.created_at/g, 'r.created_at')}
     GROUP BY t.id, t.name, c.name
     ORDER BY total DESC, t.name ASC`,
    [...ACTIVE_REQUEST_STATUSES, ...date.params]
  );
  return rows.map((row) => ({
    ...row,
    total: Number(row.total),
    active: Number(row.active),
    completed: Number(row.completed),
    escalated: Number(row.escalated),
    averageResolutionHours: row.averageResolutionHours === null ? null : Number(row.averageResolutionHours),
  }));
}

async function trends(filters = {}, groupBy = 'day', connection = null) {
  const formats = {
    day: '%Y-%m-%d',
    week: '%x-W%v',
    month: '%Y-%m',
  };
  const format = formats[groupBy] || formats.day;

  const submittedDate = dateFilter('r', filters, 'created_at');
  const resolvedDate = dateFilter('r', filters, 'resolved_at');

  const submitted = await run(
    connection,
    `SELECT DATE_FORMAT(r.created_at, ?) AS period, COUNT(*) AS total
     FROM service_requests r
     WHERE 1 = 1 ${submittedDate.sql}
     GROUP BY period ORDER BY period ASC`,
    [format, ...submittedDate.params]
  );

  const resolved = await run(
    connection,
    `SELECT DATE_FORMAT(r.resolved_at, ?) AS period, COUNT(*) AS total
     FROM service_requests r
     WHERE r.resolved_at IS NOT NULL ${resolvedDate.sql}
     GROUP BY period ORDER BY period ASC`,
    [format, ...resolvedDate.params]
  );

  const map = new Map();
  submitted.forEach((row) => map.set(row.period, { period: row.period, submitted: Number(row.total), resolved: 0 }));
  resolved.forEach((row) => {
    const current = map.get(row.period) || { period: row.period, submitted: 0, resolved: 0 };
    current.resolved = Number(row.total);
    map.set(row.period, current);
  });

  return Array.from(map.values()).sort((a, b) => String(a.period).localeCompare(String(b.period)));
}

async function requesterSummary(requesterId, connection = null) {
  const rows = await run(
    connection,
    `SELECT
       COUNT(*) AS total,
       COALESCE(SUM(CASE WHEN status = 'SUBMITTED' THEN 1 ELSE 0 END), 0) AS submitted,
       COALESCE(SUM(CASE WHEN status = 'UNDER_REVIEW' THEN 1 ELSE 0 END), 0) AS underReview,
       COALESCE(SUM(CASE WHEN status = 'AWAITING_INFORMATION' THEN 1 ELSE 0 END), 0) AS awaitingInformation,
       COALESCE(SUM(CASE WHEN status = 'ASSIGNED' THEN 1 ELSE 0 END), 0) AS assigned,
       COALESCE(SUM(CASE WHEN status = 'IN_PROGRESS' THEN 1 ELSE 0 END), 0) AS inProgress,
       COALESCE(SUM(CASE WHEN status = 'ESCALATED' THEN 1 ELSE 0 END), 0) AS escalated,
       COALESCE(SUM(CASE WHEN status = 'RESOLVED' THEN 1 ELSE 0 END), 0) AS resolved,
       COALESCE(SUM(CASE WHEN status = 'CLOSED' THEN 1 ELSE 0 END), 0) AS closed,
       COALESCE(SUM(CASE WHEN status = 'REOPENED' THEN 1 ELSE 0 END), 0) AS reopened,
       COALESCE(SUM(CASE WHEN status = 'REJECTED' THEN 1 ELSE 0 END), 0) AS rejected
     FROM service_requests
     WHERE requester_id = ?`,
    [requesterId]
  );
  const row = rows[0];
  Object.keys(row).forEach((key) => {
    row[key] = Number(row[key]);
  });
  row.pending = row.submitted + row.underReview + row.awaitingInformation;
  row.active = row.submitted + row.underReview + row.awaitingInformation + row.assigned + row.inProgress + row.escalated + row.reopened;
  row.completed = row.resolved + row.closed;
  return row;
}

async function technicianSummary(technicianId, connection = null) {
  const rows = await run(
    connection,
    `SELECT
       COUNT(*) AS total,
       COALESCE(SUM(CASE WHEN status = 'ASSIGNED' THEN 1 ELSE 0 END), 0) AS assigned,
       COALESCE(SUM(CASE WHEN status = 'IN_PROGRESS' THEN 1 ELSE 0 END), 0) AS inProgress,
       COALESCE(SUM(CASE WHEN status = 'ESCALATED' THEN 1 ELSE 0 END), 0) AS escalated,
       COALESCE(SUM(CASE WHEN status = 'RESOLVED' THEN 1 ELSE 0 END), 0) AS resolved,
       COALESCE(SUM(CASE WHEN status = 'CLOSED' THEN 1 ELSE 0 END), 0) AS closed
     FROM service_requests
     WHERE assigned_technician_id = ?`,
    [technicianId]
  );
  const row = rows[0];
  Object.keys(row).forEach((key) => {
    row[key] = Number(row[key]);
  });
  row.activeWork = row.assigned + row.inProgress + row.escalated;
  row.readyToClose = row.resolved;
  return row;
}

async function coordinatorSummary(connection = null) {
  const rows = await run(
    connection,
    `SELECT
       COUNT(*) AS total,
       COALESCE(SUM(CASE WHEN status IN ('SUBMITTED','UNDER_REVIEW') THEN 1 ELSE 0 END), 0) AS awaitingReview,
       COALESCE(SUM(CASE WHEN status = 'AWAITING_INFORMATION' THEN 1 ELSE 0 END), 0) AS awaitingInformation,
       COALESCE(SUM(CASE WHEN status IN ('ASSIGNED','IN_PROGRESS','ESCALATED','REOPENED') THEN 1 ELSE 0 END), 0) AS activeWork,
       COALESCE(SUM(CASE WHEN assigned_team_id IS NULL AND status NOT IN ('CLOSED','REJECTED') THEN 1 ELSE 0 END), 0) AS unassigned,
       COALESCE(SUM(CASE WHEN status = 'ESCALATED' THEN 1 ELSE 0 END), 0) AS escalated,
       COALESCE(SUM(CASE WHEN status IN ('RESOLVED','CLOSED') THEN 1 ELSE 0 END), 0) AS completed
     FROM service_requests`
  );
  const row = rows[0];
  Object.keys(row).forEach((key) => {
    row[key] = Number(row[key]);
  });
  return row;
}

async function managementSummary(connection = null) {
  return totals({}, connection);
}

async function feedbackSummary(connection = null) {
  const rows = await run(
    connection,
    `SELECT ROUND(AVG(rating), 2) AS averageRating, COUNT(*) AS totalFeedback,
            COALESCE(SUM(CASE WHEN rating >= 4 THEN 1 ELSE 0 END), 0) AS positiveFeedback
     FROM feedback`
  );
  return {
    averageRating: rows[0].averageRating === null ? null : Number(rows[0].averageRating),
    totalFeedback: Number(rows[0].totalFeedback),
    positiveFeedback: Number(rows[0].positiveFeedback),
  };
}

module.exports = {
  totals,
  byStatus,
  byCategory,
  byPriority,
  byTeam,
  trends,
  requesterSummary,
  technicianSummary,
  coordinatorSummary,
  managementSummary,
  feedbackSummary,
};
