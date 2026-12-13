const { run } = require('../utils/db');

async function create(data, connection = null) {
  const result = await run(
    connection,
    `INSERT INTO assignments
       (request_id, team_id, technician_id, assigned_by, action, reason, is_active)
     VALUES (?, ?, ?, ?, ?, ?, 1)`,
    [
      data.requestId,
      data.teamId,
      data.technicianId || null,
      data.assignedBy,
      data.action,
      data.reason || null,
    ]
  );
  return result.insertId;
}

async function deactivateActive(requestId, connection = null) {
  await run(connection, 'UPDATE assignments SET is_active = 0 WHERE request_id = ? AND is_active = 1', [requestId]);
}

async function listByRequest(requestId, connection = null) {
  return run(
    connection,
    `SELECT
       a.id, a.request_id AS requestId, a.team_id AS teamId, t.name AS teamName,
       a.technician_id AS technicianId, tech.full_name AS technicianName,
       a.assigned_by AS assignedBy, actor.full_name AS assignedByName,
       a.action, a.reason, a.is_active AS isActive, a.assigned_at AS assignedAt
     FROM assignments a
     JOIN service_teams t ON t.id = a.team_id
     LEFT JOIN users tech ON tech.id = a.technician_id
     JOIN users actor ON actor.id = a.assigned_by
     WHERE a.request_id = ?
     ORDER BY a.assigned_at ASC, a.id ASC`,
    [requestId]
  );
}

async function findActive(requestId, connection = null) {
  const rows = await run(
    connection,
    `SELECT id, request_id AS requestId, team_id AS teamId, technician_id AS technicianId,
            assigned_by AS assignedBy, action, reason, assigned_at AS assignedAt
     FROM assignments
     WHERE request_id = ? AND is_active = 1
     ORDER BY assigned_at DESC, id DESC
     LIMIT 1`,
    [requestId]
  );
  return rows[0] || null;
}

module.exports = {
  create,
  deactivateActive,
  listByRequest,
  findActive,
};
