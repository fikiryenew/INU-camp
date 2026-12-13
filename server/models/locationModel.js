const { run } = require('../utils/db');

const LOCATION_SELECT = `
  l.id, l.building, l.room_area AS roomArea, l.description,
  l.is_active AS isActive, l.created_at AS createdAt, l.updated_at AS updatedAt
`;

async function findAll({ activeOnly = false, search = null } = {}, connection = null) {
  const where = [];
  const params = [];
  if (activeOnly) {
    where.push('l.is_active = 1');
  }
  if (search) {
    where.push('(l.building LIKE ? OR l.room_area LIKE ?)');
    params.push(`%${search}%`, `%${search}%`);
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  return run(
    connection,
    `SELECT ${LOCATION_SELECT} FROM campus_locations l ${whereSql}
     ORDER BY l.building ASC, l.room_area ASC`,
    params
  );
}

async function findById(id, connection = null) {
  const rows = await run(connection, `SELECT ${LOCATION_SELECT} FROM campus_locations l WHERE l.id = ? LIMIT 1`, [
    id,
  ]);
  return rows[0] || null;
}

async function create(data, connection = null) {
  const result = await run(
    connection,
    `INSERT INTO campus_locations (building, room_area, description, is_active)
     VALUES (?, ?, ?, ?)`,
    [data.building, data.roomArea || null, data.description || null, data.isActive === false ? 0 : 1]
  );
  return findById(result.insertId, connection);
}

async function update(id, data, connection = null) {
  await run(
    connection,
    `UPDATE campus_locations
     SET building = COALESCE(?, building),
         room_area = COALESCE(?, room_area),
         description = COALESCE(?, description),
         is_active = COALESCE(?, is_active)
     WHERE id = ?`,
    [
      data.building || null,
      data.roomArea ?? null,
      data.description ?? null,
      data.isActive === undefined ? null : data.isActive ? 1 : 0,
      id,
    ]
  );
  return findById(id, connection);
}

async function setActive(id, isActive, connection = null) {
  await run(connection, 'UPDATE campus_locations SET is_active = ? WHERE id = ?', [isActive ? 1 : 0, id]);
  return findById(id, connection);
}

module.exports = {
  findAll,
  findById,
  create,
  update,
  setActive,
};
