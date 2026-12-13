const { run } = require('../utils/db');

async function create(data, connection = null) {
  const result = await run(
    connection,
    `INSERT INTO work_updates
       (request_id, technician_id, progress_status, work_log, resolution_details, status_history_id)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [
      data.requestId,
      data.technicianId,
      data.progressStatus,
      data.workLog,
      data.resolutionDetails || null,
      data.statusHistoryId || null,
    ]
  );
  return result.insertId;
}

async function listByRequest(requestId, connection = null) {
  return run(
    connection,
    `SELECT
       w.id, w.request_id AS requestId, w.technician_id AS technicianId,
       u.full_name AS technicianName, w.progress_status AS progressStatus,
       w.work_log AS workLog, w.resolution_details AS resolutionDetails,
       w.status_history_id AS statusHistoryId, w.created_at AS createdAt
     FROM work_updates w
     JOIN users u ON u.id = w.technician_id
     WHERE w.request_id = ?
     ORDER BY w.created_at ASC, w.id ASC`,
    [requestId]
  );
}

async function findById(id, connection = null) {
  const rows = await run(connection, 'SELECT * FROM work_updates WHERE id = ? LIMIT 1', [id]);
  return rows[0] || null;
}

module.exports = {
  create,
  listByRequest,
  findById,
};
