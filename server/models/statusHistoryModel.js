const { run } = require('../utils/db');

async function create(data, connection = null) {
  const result = await run(
    connection,
    `INSERT INTO request_status_history (request_id, from_status, to_status, actor_id, note)
     VALUES (?, ?, ?, ?, ?)`,
    [data.requestId, data.fromStatus || null, data.toStatus, data.actorId || null, data.note || null]
  );
  return result.insertId;
}

async function listByRequest(requestId, connection = null) {
  return run(
    connection,
    `SELECT
       h.id, h.request_id AS requestId, h.from_status AS fromStatus, h.to_status AS toStatus,
       h.actor_id AS actorId, h.note, h.created_at AS createdAt,
       u.full_name AS actorName, r.name AS actorRole
     FROM request_status_history h
     LEFT JOIN users u ON u.id = h.actor_id
     LEFT JOIN roles r ON r.id = u.role_id
     WHERE h.request_id = ?
     ORDER BY h.created_at ASC, h.id ASC`,
    [requestId]
  );
}

async function findById(id, connection = null) {
  const rows = await run(
    connection,
    `SELECT id, request_id AS requestId, from_status AS fromStatus, to_status AS toStatus,
            actor_id AS actorId, note, created_at AS createdAt
     FROM request_status_history WHERE id = ? LIMIT 1`,
    [id]
  );
  return rows[0] || null;
}

module.exports = {
  create,
  listByRequest,
  findById,
};
