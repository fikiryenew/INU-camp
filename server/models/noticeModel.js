const { run } = require('../utils/db');

const NOTICE_SELECT = `
  n.id, n.title, n.description, n.posted_by AS postedBy,
  u.full_name AS postedByName, n.posted_date AS postedDate, n.expiry_date AS expiryDate,
  n.is_published AS isPublished, n.created_at AS createdAt, n.updated_at AS updatedAt
`;

async function list({ activeOnly = false, includeUnpublished = false, limit = 20, offset = 0, today = null } = {}, connection = null) {
  const where = [];
  const params = [];

  if (activeOnly) {
    where.push('n.is_published = 1');
    where.push('n.posted_date <= ?');
    where.push('n.expiry_date >= ?');
    params.push(today, today);
  } else if (!includeUnpublished) {
    where.push('n.is_published = 1');
  }

  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

  const rows = await run(
    connection,
    `SELECT ${NOTICE_SELECT}
     FROM service_notices n JOIN users u ON u.id = n.posted_by
     ${whereSql}
     ORDER BY n.posted_date DESC, n.id DESC
     LIMIT ? OFFSET ?`,
    [...params, limit, offset]
  );

  const countRows = await run(
    connection,
    `SELECT COUNT(*) AS total FROM service_notices n ${whereSql}`,
    params
  );

  return { rows, total: Number(countRows[0].total) };
}

async function findById(id, connection = null) {
  const rows = await run(
    connection,
    `SELECT ${NOTICE_SELECT} FROM service_notices n JOIN users u ON u.id = n.posted_by WHERE n.id = ? LIMIT 1`,
    [id]
  );
  return rows[0] || null;
}

async function create(data, connection = null) {
  const result = await run(
    connection,
    `INSERT INTO service_notices (title, description, posted_by, posted_date, expiry_date, is_published)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [data.title, data.description, data.postedBy, data.postedDate, data.expiryDate, data.isPublished === false ? 0 : 1]
  );
  return findById(result.insertId, connection);
}

async function update(id, data, connection = null) {
  await run(
    connection,
    `UPDATE service_notices
     SET title = COALESCE(?, title),
         description = COALESCE(?, description),
         posted_date = COALESCE(?, posted_date),
         expiry_date = COALESCE(?, expiry_date),
         is_published = COALESCE(?, is_published)
     WHERE id = ?`,
    [
      data.title || null,
      data.description ?? null,
      data.postedDate || null,
      data.expiryDate || null,
      data.isPublished === undefined ? null : data.isPublished ? 1 : 0,
      id,
    ]
  );
  return findById(id, connection);
}

async function deactivate(id, connection = null) {
  await run(connection, 'UPDATE service_notices SET is_published = 0 WHERE id = ?', [id]);
  return findById(id, connection);
}

module.exports = {
  list,
  findById,
  create,
  update,
  deactivate,
};
