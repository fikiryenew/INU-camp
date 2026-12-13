const { run } = require('../utils/db');

const BASE_COLUMNS = `
  r.id,
  r.reference_no AS referenceNo,
  r.requester_id AS requesterId,
  r.category_id AS categoryId,
  r.title,
  r.description,
  r.location_id AS locationId,
  r.location_text AS locationText,
  r.priority,
  r.status,
  r.assigned_team_id AS assignedTeamId,
  r.assigned_technician_id AS assignedTechnicianId,
  r.assigned_at AS assignedAt,
  r.started_at AS startedAt,
  r.escalated_at AS escalatedAt,
  r.resolved_by AS resolvedBy,
  r.resolved_at AS resolvedAt,
  r.closed_by AS closedBy,
  r.closed_at AS closedAt,
  r.reopened_at AS reopenedAt,
  r.rejection_reason AS rejectionReason,
  r.created_at AS createdAt,
  r.updated_at AS updatedAt
`;

const DETAIL_SELECT = `
  ${BASE_COLUMNS},
  c.code AS categoryCode,
  c.name AS categoryName,
  u.full_name AS requesterName,
  u.university_id AS requesterUniversityId,
  u.email AS requesterEmail,
  u.phone AS requesterPhone,
  u.department AS requesterDepartment,
  t.name AS assignedTeamName,
  tech.full_name AS assignedTechnicianName,
  resolver.full_name AS resolvedByName,
  closer.full_name AS closedByName,
  (SELECT COUNT(*) FROM attachments a WHERE a.request_id = r.id) AS attachmentCount,
  EXISTS(SELECT 1 FROM feedback f WHERE f.request_id = r.id) AS hasFeedback
`;

const LIST_SELECT = `
  r.id,
  r.reference_no AS referenceNo,
  r.title,
  r.description,
  r.location_text AS locationText,
  r.priority,
  r.status,
  r.category_id AS categoryId,
  r.requester_id AS requesterId,
  r.assigned_team_id AS assignedTeamId,
  r.assigned_technician_id AS assignedTechnicianId,
  r.assigned_at AS assignedAt,
  r.resolved_at AS resolvedAt,
  r.created_at AS createdAt,
  r.updated_at AS updatedAt,
  c.code AS categoryCode,
  c.name AS categoryName,
  u.full_name AS requesterName,
  u.university_id AS requesterUniversityId,
  t.name AS assignedTeamName,
  tech.full_name AS assignedTechnicianName,
  (SELECT COUNT(*) FROM attachments a WHERE a.request_id = r.id) AS attachmentCount,
  EXISTS(SELECT 1 FROM feedback f WHERE f.request_id = r.id) AS hasFeedback
`;

const SORT_COLUMNS = {
  createdAt: 'r.created_at',
  updatedAt: 'r.updated_at',
  referenceNo: 'r.reference_no',
  status: 'r.status',
  priority: "FIELD(r.priority, 'low', 'medium', 'high')",
  resolvedAt: 'r.resolved_at',
};

const EDITABLE_FIELDS = {
  status: 'status',
  assignedTeamId: 'assigned_team_id',
  assignedTechnicianId: 'assigned_technician_id',
  assignedAt: 'assigned_at',
  startedAt: 'started_at',
  escalatedAt: 'escalated_at',
  resolvedBy: 'resolved_by',
  resolvedAt: 'resolved_at',
  closedBy: 'closed_by',
  closedAt: 'closed_at',
  reopenedAt: 'reopened_at',
  rejectionReason: 'rejection_reason',
  priority: 'priority',
};

function buildFilters(filters = {}) {
  const where = [];
  const params = [];

  if (filters.requesterId) {
    where.push('r.requester_id = ?');
    params.push(filters.requesterId);
  }
  if (filters.technicianId) {
    where.push('r.assigned_technician_id = ?');
    params.push(filters.technicianId);
  }
  if (filters.categoryId) {
    where.push('r.category_id = ?');
    params.push(filters.categoryId);
  }
  if (filters.teamId) {
    where.push('r.assigned_team_id = ?');
    params.push(filters.teamId);
  }
  if (filters.priority) {
    where.push('r.priority = ?');
    params.push(filters.priority);
  }
  if (filters.statuses && filters.statuses.length) {
    where.push(`r.status IN (${filters.statuses.map(() => '?').join(', ')})`);
    params.push(...filters.statuses);
  } else if (filters.status) {
    where.push('r.status = ?');
    params.push(filters.status);
  }
  if (filters.unassigned === true) {
    where.push('r.assigned_team_id IS NULL');
  }
  if (filters.search) {
    where.push(
      `(r.reference_no LIKE ? OR r.title LIKE ? OR r.description LIKE ? OR r.location_text LIKE ?
        OR u.full_name LIKE ? OR u.university_id LIKE ? OR tech.full_name LIKE ?)`
    );
    const search = `%${filters.search}%`;
    params.push(search, search, search, search, search, search, search);
  }
  if (filters.dateFrom) {
    where.push('r.created_at >= ?');
    params.push(`${filters.dateFrom} 00:00:00`);
  }
  if (filters.dateTo) {
    where.push('r.created_at < DATE_ADD(?, INTERVAL 1 DAY)');
    params.push(filters.dateTo);
  }

  return { whereSql: where.length ? `WHERE ${where.join(' AND ')}` : '', params };
}

const FROM_SQL = `
  FROM service_requests r
  JOIN users u ON u.id = r.requester_id
  JOIN service_categories c ON c.id = r.category_id
  LEFT JOIN service_teams t ON t.id = r.assigned_team_id
  LEFT JOIN users tech ON tech.id = r.assigned_technician_id
`;

async function create(data, connection = null) {
  const result = await run(
    connection,
    `INSERT INTO service_requests
       (reference_no, requester_id, category_id, title, description, location_id, location_text, priority, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      data.referenceNo,
      data.requesterId,
      data.categoryId,
      data.title,
      data.description,
      data.locationId || null,
      data.locationText,
      data.priority,
      data.status,
    ]
  );
  return result.insertId;
}

async function findById(id, connection = null) {
  const rows = await run(
    connection,
    `SELECT ${DETAIL_SELECT}
     ${FROM_SQL}
     LEFT JOIN users resolver ON resolver.id = r.resolved_by
     LEFT JOIN users closer ON closer.id = r.closed_by
     WHERE r.id = ? LIMIT 1`,
    [id]
  );
  return rows[0] || null;
}

async function findByIdForUpdate(id, connection) {
  const rows = await run(
    connection,
    `SELECT ${BASE_COLUMNS}
     FROM service_requests r
     WHERE r.id = ? LIMIT 1
     FOR UPDATE`,
    [id]
  );
  return rows[0] || null;
}

async function list(filters = {}, connection = null) {
  const { whereSql, params } = buildFilters(filters);
  const sortColumn = SORT_COLUMNS[filters.sortBy] || SORT_COLUMNS.createdAt;
  const order = filters.order === 'ASC' ? 'ASC' : 'DESC';
  const limit = Number(filters.limit) || 10;
  const offset = Number(filters.offset) || 0;

  const rows = await run(
    connection,
    `SELECT ${LIST_SELECT}
     ${FROM_SQL}
     ${whereSql}
     ORDER BY ${sortColumn} ${order}, r.id DESC
     LIMIT ? OFFSET ?`,
    [...params, limit, offset]
  );

  const countRows = await run(
    connection,
    `SELECT COUNT(*) AS total
     ${FROM_SQL}
     ${whereSql}`,
    params
  );

  return { rows, total: Number(countRows[0].total) };
}

async function updateWorkflowFields(id, fields, connection = null) {
  const assignments = [];
  const params = [];

  Object.entries(fields).forEach(([key, value]) => {
    const column = EDITABLE_FIELDS[key];
    if (column) {
      assignments.push(`${column} = ?`);
      params.push(value);
    }
  });

  if (!assignments.length) {
    return;
  }

  params.push(id);
  await run(
    connection,
    `UPDATE service_requests SET ${assignments.join(', ')}, updated_at = NOW() WHERE id = ?`,
    params
  );
}

async function findRecentByRequester(requesterId, limit = 5, connection = null) {
  const result = await list(
    { requesterId, limit, offset: 0, sortBy: 'createdAt', order: 'DESC' },
    connection
  );
  return result.rows;
}

async function findRecentAssigned(technicianId, limit = 5, connection = null) {
  const result = await list(
    { technicianId, limit, offset: 0, sortBy: 'updatedAt', order: 'DESC' },
    connection
  );
  return result.rows;
}

async function findRecentEscalated(limit = 5, connection = null) {
  const result = await list(
    { status: 'ESCALATED', limit, offset: 0, sortBy: 'updatedAt', order: 'DESC' },
    connection
  );
  return result.rows;
}

async function findRecentQueue(limit = 5, connection = null) {
  const result = await list(
    { statuses: ['SUBMITTED', 'UNDER_REVIEW', 'AWAITING_INFORMATION', 'REOPENED'], limit, offset: 0 },
    connection
  );
  return result.rows;
}

module.exports = {
  create,
  findById,
  findByIdForUpdate,
  list,
  updateWorkflowFields,
  findRecentByRequester,
  findRecentAssigned,
  findRecentEscalated,
  findRecentQueue,
  buildFilters,
};
