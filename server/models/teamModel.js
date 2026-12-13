const { run } = require('../utils/db');

const TEAM_SELECT = `
  t.id, t.category_id AS categoryId, c.name AS categoryName,
  t.name, t.description, t.contact_email AS contactEmail,
  t.is_active AS isActive, t.created_at AS createdAt, t.updated_at AS updatedAt
`;

async function findAll({ categoryId = null, activeOnly = false } = {}, connection = null) {
  const where = [];
  const params = [];
  if (categoryId) {
    where.push('t.category_id = ?');
    params.push(categoryId);
  }
  if (activeOnly) {
    where.push('t.is_active = 1');
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  return run(
    connection,
    `SELECT ${TEAM_SELECT}
     FROM service_teams t JOIN service_categories c ON c.id = t.category_id
     ${whereSql}
     ORDER BY c.name ASC, t.name ASC`,
    params
  );
}

async function findById(id, connection = null) {
  const rows = await run(
    connection,
    `SELECT ${TEAM_SELECT}
     FROM service_teams t JOIN service_categories c ON c.id = t.category_id
     WHERE t.id = ? LIMIT 1`,
    [id]
  );
  return rows[0] || null;
}

async function create(data, connection = null) {
  const result = await run(
    connection,
    `INSERT INTO service_teams (category_id, name, description, contact_email, is_active)
     VALUES (?, ?, ?, ?, ?)`,
    [data.categoryId, data.name, data.description || null, data.contactEmail || null, data.isActive === false ? 0 : 1]
  );
  return findById(result.insertId, connection);
}

async function update(id, data, connection = null) {
  await run(
    connection,
    `UPDATE service_teams
     SET category_id = COALESCE(?, category_id),
         name = COALESCE(?, name),
         description = COALESCE(?, description),
         contact_email = COALESCE(?, contact_email),
         is_active = COALESCE(?, is_active)
     WHERE id = ?`,
    [
      data.categoryId || null,
      data.name || null,
      data.description ?? null,
      data.contactEmail ?? null,
      data.isActive === undefined ? null : data.isActive ? 1 : 0,
      id,
    ]
  );
  return findById(id, connection);
}

async function setActive(id, isActive, connection = null) {
  await run(connection, 'UPDATE service_teams SET is_active = ? WHERE id = ?', [isActive ? 1 : 0, id]);
  return findById(id, connection);
}

async function countActive(connection = null) {
  const rows = await run(connection, 'SELECT COUNT(*) AS total FROM service_teams WHERE is_active = 1');
  return Number(rows[0].total);
}

module.exports = {
  findAll,
  findById,
  create,
  update,
  setActive,
  countActive,
};
