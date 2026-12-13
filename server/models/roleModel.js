const { run } = require('../utils/db');

const ROLE_SELECT = `
  id, name, display_name AS displayName, description, created_at AS createdAt
`;

async function findAll(connection = null) {
  return run(connection, `SELECT ${ROLE_SELECT} FROM roles ORDER BY id ASC`);
}

async function findById(id, connection = null) {
  const rows = await run(connection, `SELECT ${ROLE_SELECT} FROM roles WHERE id = ? LIMIT 1`, [id]);
  return rows[0] || null;
}

async function findByName(name, connection = null) {
  const rows = await run(connection, `SELECT ${ROLE_SELECT} FROM roles WHERE name = ? LIMIT 1`, [name]);
  return rows[0] || null;
}

module.exports = {
  findAll,
  findById,
  findByName,
};
