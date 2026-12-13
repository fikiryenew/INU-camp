const { run } = require('../utils/db');

const CATEGORY_SELECT = `
  c.id, c.code, c.name, c.description,
  c.responsible_department AS responsibleDepartment,
  c.is_active AS isActive,
  c.created_at AS createdAt, c.updated_at AS updatedAt,
  (SELECT COUNT(*) FROM service_teams t WHERE t.category_id = c.id AND t.is_active = 1) AS activeTeamCount
`;

async function findAll({ activeOnly = false } = {}, connection = null) {
  const where = activeOnly ? 'WHERE c.is_active = 1' : '';
  return run(connection, `SELECT ${CATEGORY_SELECT} FROM service_categories c ${where} ORDER BY c.name ASC`);
}

async function findById(id, connection = null) {
  const rows = await run(connection, `SELECT ${CATEGORY_SELECT} FROM service_categories c WHERE c.id = ? LIMIT 1`, [id]);
  return rows[0] || null;
}

async function findByCode(code, connection = null) {
  const rows = await run(connection, `SELECT ${CATEGORY_SELECT} FROM service_categories c WHERE c.code = ? LIMIT 1`, [
    code,
  ]);
  return rows[0] || null;
}

async function create(data, connection = null) {
  const result = await run(
    connection,
    `INSERT INTO service_categories (code, name, description, responsible_department, is_active)
     VALUES (?, ?, ?, ?, ?)`,
    [data.code, data.name, data.description || null, data.responsibleDepartment || null, data.isActive === false ? 0 : 1]
  );
  return findById(result.insertId, connection);
}

async function update(id, data, connection = null) {
  await run(
    connection,
    `UPDATE service_categories
     SET name = COALESCE(?, name),
         description = COALESCE(?, description),
         responsible_department = COALESCE(?, responsible_department),
         is_active = COALESCE(?, is_active)
     WHERE id = ?`,
    [
      data.name || null,
      data.description ?? null,
      data.responsibleDepartment ?? null,
      data.isActive === undefined ? null : data.isActive ? 1 : 0,
      id,
    ]
  );
  return findById(id, connection);
}

async function setActive(id, isActive, connection = null) {
  await run(connection, 'UPDATE service_categories SET is_active = ? WHERE id = ?', [isActive ? 1 : 0, id]);
  return findById(id, connection);
}

async function countActive(connection = null) {
  const rows = await run(connection, 'SELECT COUNT(*) AS total FROM service_categories WHERE is_active = 1');
  return Number(rows[0].total);
}

async function countAll(connection = null) {
  const rows = await run(connection, 'SELECT COUNT(*) AS total FROM service_categories');
  return Number(rows[0].total);
}

module.exports = {
  findAll,
  findById,
  findByCode,
  create,
  update,
  setActive,
  countActive,
  countAll,
};
