const { run } = require('../utils/db');

const FEEDBACK_SELECT = `
  f.id, f.request_id AS requestId, f.requester_id AS requesterId,
  u.full_name AS requesterName, f.rating, f.comment,
  f.created_at AS createdAt, f.updated_at AS updatedAt
`;

async function create(data, connection = null) {
  const result = await run(
    connection,
    `INSERT INTO feedback (request_id, requester_id, rating, comment)
     VALUES (?, ?, ?, ?)`,
    [data.requestId, data.requesterId, data.rating, data.comment || null]
  );
  const rows = await run(
    connection,
    `SELECT ${FEEDBACK_SELECT} FROM feedback f JOIN users u ON u.id = f.requester_id WHERE f.id = ?`,
    [result.insertId]
  );
  return rows[0];
}

async function findByRequest(requestId, connection = null) {
  const rows = await run(
    connection,
    `SELECT ${FEEDBACK_SELECT}
     FROM feedback f JOIN users u ON u.id = f.requester_id
     WHERE f.request_id = ? LIMIT 1`,
    [requestId]
  );
  return rows[0] || null;
}

async function averageRating(connection = null) {
  const rows = await run(connection, 'SELECT ROUND(AVG(rating), 2) AS average, COUNT(*) AS total FROM feedback');
  return {
    average: rows[0].average === null ? null : Number(rows[0].average),
    total: Number(rows[0].total),
  };
}

module.exports = {
  create,
  findByRequest,
  averageRating,
};
