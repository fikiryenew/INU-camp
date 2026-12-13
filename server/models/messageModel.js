const { run } = require('../utils/db');

const MESSAGE_SELECT = `
  m.id, m.request_id AS requestId, m.sender_id AS senderId,
  u.full_name AS senderName, r.name AS senderRole,
  m.message_type AS messageType, m.message, m.related_message_id AS relatedMessageId,
  m.created_at AS createdAt
`;

async function create(data, connection = null) {
  const result = await run(
    connection,
    `INSERT INTO request_messages (request_id, sender_id, message_type, message, related_message_id)
     VALUES (?, ?, ?, ?, ?)`,
    [data.requestId, data.senderId, data.messageType, data.message, data.relatedMessageId || null]
  );
  return result.insertId;
}

async function listByRequest(requestId, connection = null) {
  return run(
    connection,
    `SELECT ${MESSAGE_SELECT}
     FROM request_messages m
     JOIN users u ON u.id = m.sender_id
     JOIN roles r ON r.id = u.role_id
     WHERE m.request_id = ?
     ORDER BY m.created_at ASC, m.id ASC`,
    [requestId]
  );
}

async function findById(id, connection = null) {
  const rows = await run(
    connection,
    `SELECT ${MESSAGE_SELECT}
     FROM request_messages m
     JOIN users u ON u.id = m.sender_id
     JOIN roles r ON r.id = u.role_id
     WHERE m.id = ? LIMIT 1`,
    [id]
  );
  return rows[0] || null;
}

module.exports = {
  create,
  listByRequest,
  findById,
};
