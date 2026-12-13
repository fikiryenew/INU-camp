const { run } = require('../utils/db');

const ATTACHMENT_SELECT = `
  a.id, a.request_id AS requestId, a.uploaded_by AS uploadedBy,
  u.full_name AS uploadedByName, a.original_name AS originalName,
  a.stored_name AS storedName, a.mime_type AS mimeType, a.size_bytes AS sizeBytes,
  a.created_at AS createdAt
`;

async function create(data, connection = null) {
  const result = await run(
    connection,
    `INSERT INTO attachments
       (request_id, uploaded_by, original_name, stored_name, mime_type, size_bytes)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [data.requestId, data.uploadedBy, data.originalName, data.storedName, data.mimeType, data.sizeBytes]
  );
  return result.insertId;
}

async function listByRequest(requestId, connection = null) {
  return run(
    connection,
    `SELECT ${ATTACHMENT_SELECT}
     FROM attachments a JOIN users u ON u.id = a.uploaded_by
     WHERE a.request_id = ?
     ORDER BY a.created_at ASC, a.id ASC`,
    [requestId]
  );
}

async function findById(id, connection = null) {
  const rows = await run(
    connection,
    `SELECT ${ATTACHMENT_SELECT}, r.requester_id AS requesterId, r.assigned_technician_id AS assignedTechnicianId,
            r.status AS requestStatus
     FROM attachments a
     JOIN users u ON u.id = a.uploaded_by
     JOIN service_requests r ON r.id = a.request_id
     WHERE a.id = ? LIMIT 1`,
    [id]
  );
  return rows[0] || null;
}

async function remove(id, connection = null) {
  await run(connection, 'DELETE FROM attachments WHERE id = ?', [id]);
}

async function countForRequest(requestId, connection = null) {
  const rows = await run(connection, 'SELECT COUNT(*) AS total FROM attachments WHERE request_id = ?', [requestId]);
  return Number(rows[0].total);
}

module.exports = {
  create,
  listByRequest,
  findById,
  remove,
  countForRequest,
};
