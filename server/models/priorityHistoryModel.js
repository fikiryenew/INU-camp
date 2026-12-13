const { run } = require('../utils/db');

async function create(data, connection = null) {
  const result = await run(
    connection,
    `INSERT INTO request_priority_history
       (request_id, old_priority, new_priority, changed_by, reason)
     VALUES (?, ?, ?, ?, ?)`,
    [data.requestId, data.oldPriority, data.newPriority, data.changedBy, data.reason]
  );
  return result.insertId;
}

async function listByRequest(requestId, connection = null) {
  return run(
    connection,
    `SELECT
       h.id, h.request_id AS requestId, h.old_priority AS oldPriority,
       h.new_priority AS newPriority, h.changed_by AS changedBy, h.reason,
       h.created_at AS createdAt, u.full_name AS changedByName, r.name AS changedByRole
     FROM request_priority_history h
     JOIN users u ON u.id = h.changed_by
     JOIN roles r ON r.id = u.role_id
     WHERE h.request_id = ?
     ORDER BY h.created_at ASC, h.id ASC`,
    [requestId]
  );
}

module.exports = {
  create,
  listByRequest,
};
