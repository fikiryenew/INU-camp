const { run } = require('../utils/db');

const USER_SELECT = `
  u.id,
  u.university_id AS universityId,
  u.full_name AS fullName,
  u.email,
  u.phone,
  u.department,
  u.status,
  u.last_login_at AS lastLoginAt,
  u.token_version AS tokenVersion,
  u.created_at AS createdAt,
  u.updated_at AS updatedAt,
  r.id AS roleId,
  r.name AS roleName,
  r.display_name AS roleDisplayName
`;

const SORT_COLUMNS = {
  createdAt: 'u.created_at',
  fullName: 'u.full_name',
  lastLoginAt: 'u.last_login_at',
  status: 'u.status',
  roleName: 'r.name',
};

async function findById(id, connection = null) {
  const rows = await run(
    connection,
    `SELECT ${USER_SELECT} FROM users u JOIN roles r ON r.id = u.role_id WHERE u.id = ? LIMIT 1`,
    [id]
  );
  return rows[0] || null;
}

async function findByLogin(identifier, connection = null) {
  const rows = await run(
    connection,
    `SELECT
       u.id, u.university_id AS universityId, u.full_name AS fullName, u.email, u.phone,
       u.department, u.password_hash AS passwordHash, u.status, u.token_version AS tokenVersion,
       u.failed_login_attempts AS failedLoginAttempts, u.locked_until AS lockedUntil,
       u.last_login_at AS lastLoginAt, u.created_at AS createdAt,
       r.id AS roleId, r.name AS roleName, r.display_name AS roleDisplayName
     FROM users u JOIN roles r ON r.id = u.role_id
     WHERE u.email = ? OR u.university_id = ?
     LIMIT 1`,
    [identifier, identifier]
  );
  return rows[0] || null;
}

async function findByIdWithPassword(id, connection = null) {
  const rows = await run(
    connection,
    `SELECT
       u.id, u.university_id AS universityId, u.full_name AS fullName, u.email, u.phone,
       u.department, u.password_hash AS passwordHash, u.status, u.token_version AS tokenVersion,
       r.id AS roleId, r.name AS roleName, r.display_name AS roleDisplayName
     FROM users u JOIN roles r ON r.id = u.role_id
     WHERE u.id = ? LIMIT 1`,
    [id]
  );
  return rows[0] || null;
}

async function findByEmail(email, connection = null) {
  const rows = await run(connection, 'SELECT id, email, status FROM users WHERE email = ? LIMIT 1', [email]);
  return rows[0] || null;
}

async function findByUniversityId(universityId, connection = null) {
  const rows = await run(
    connection,
    'SELECT id, university_id AS universityId FROM users WHERE university_id = ? LIMIT 1',
    [universityId]
  );
  return rows[0] || null;
}

async function create(data, connection = null) {
  const result = await run(
    connection,
    `INSERT INTO users
       (university_id, full_name, email, phone, department, password_hash, role_id, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      data.universityId,
      data.fullName,
      data.email,
      data.phone || null,
      data.department || null,
      data.passwordHash,
      data.roleId,
      data.status || 'active',
    ]
  );
  return findById(result.insertId, connection);
}

async function updateProfile(id, data, connection = null) {
  await run(
    connection,
    `UPDATE users SET full_name = COALESCE(?, full_name), email = COALESCE(?, email),
       phone = COALESCE(?, phone), department = COALESCE(?, department)
     WHERE id = ?`,
    [data.fullName || null, data.email || null, data.phone ?? null, data.department ?? null, id]
  );
  return findById(id, connection);
}

async function adminUpdate(id, data, connection = null) {
  await run(
    connection,
    `UPDATE users
     SET full_name = ?, email = ?, phone = ?, department = ?
     WHERE id = ?`,
    [data.fullName, data.email, data.phone ?? null, data.department ?? null, id]
  );
  return findById(id, connection);
}

async function updatePassword(id, passwordHash, connection = null) {
  await run(
    connection,
    `UPDATE users
     SET password_hash = ?, password_changed_at = NOW(),
         token_version = token_version + 1,
         failed_login_attempts = 0, locked_until = NULL
     WHERE id = ?`,
    [passwordHash, id]
  );
}

async function updateStatus(id, status, connection = null) {
  await run(
    connection,
    `UPDATE users
     SET status = ?, token_version = token_version + 1,
         failed_login_attempts = 0, locked_until = NULL
     WHERE id = ?`,
    [status, id]
  );
  return findById(id, connection);
}

async function updateRole(id, roleId, connection = null) {
  await run(connection, 'UPDATE users SET role_id = ?, token_version = token_version + 1 WHERE id = ?', [
    roleId,
    id,
  ]);
  return findById(id, connection);
}

async function recordSuccessfulLogin(id, connection = null) {
  await run(
    connection,
    'UPDATE users SET last_login_at = NOW(), failed_login_attempts = 0, locked_until = NULL WHERE id = ?',
    [id]
  );
}

async function recordFailedLogin(id, maxAttempts, lockMinutes, connection = null) {
  await run(
    connection,
    `UPDATE users
     SET failed_login_attempts = failed_login_attempts + 1,
         locked_until = CASE
           WHEN failed_login_attempts + 1 >= ? THEN DATE_ADD(NOW(), INTERVAL ? MINUTE)
           ELSE locked_until
         END
     WHERE id = ?`,
    [maxAttempts, lockMinutes, id]
  );
  const rows = await run(
    connection,
    'SELECT failed_login_attempts AS failedLoginAttempts, locked_until AS lockedUntil FROM users WHERE id = ?',
    [id]
  );
  return rows[0] || null;
}

async function list(filters = {}, connection = null) {
  const where = [];
  const params = [];

  if (filters.roleName) {
    where.push('r.name = ?');
    params.push(filters.roleName);
  }
  if (filters.status) {
    where.push('u.status = ?');
    params.push(filters.status);
  }
  if (filters.search) {
    where.push('(u.full_name LIKE ? OR u.email LIKE ? OR u.university_id LIKE ?)');
    const search = `%${filters.search}%`;
    params.push(search, search, search);
  }
  if (filters.excludeUserId) {
    where.push('u.id <> ?');
    params.push(filters.excludeUserId);
  }

  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const sortColumn = SORT_COLUMNS[filters.sortBy] || SORT_COLUMNS.createdAt;
  const order = filters.order === 'ASC' ? 'ASC' : 'DESC';
  const limit = Number(filters.limit) || 10;
  const offset = Number(filters.offset) || 0;

  const rows = await run(
    connection,
    `SELECT ${USER_SELECT}
     FROM users u JOIN roles r ON r.id = u.role_id
     ${whereSql}
     ORDER BY ${sortColumn} ${order}
     LIMIT ? OFFSET ?`,
    [...params, limit, offset]
  );

  const countRows = await run(
    connection,
    `SELECT COUNT(*) AS total
     FROM users u JOIN roles r ON r.id = u.role_id
     ${whereSql}`,
    params
  );

  return { rows, total: Number(countRows[0].total) };
}

async function findActiveIdsByRoles(roleNames, connection = null) {
  if (!roleNames.length) {
    return [];
  }
  const placeholders = roleNames.map(() => '?').join(', ');
  const rows = await run(
    connection,
    `SELECT u.id FROM users u JOIN roles r ON r.id = u.role_id
     WHERE u.status = 'active' AND r.name IN (${placeholders})`,
    roleNames
  );
  return rows.map((row) => row.id);
}

async function countActiveByRole(roleName, connection = null) {
  const rows = await run(
    connection,
    `SELECT COUNT(*) AS total FROM users u JOIN roles r ON r.id = u.role_id
     WHERE u.status = 'active' AND r.name = ?`,
    [roleName]
  );
  return Number(rows[0].total);
}

async function countAll(connection = null) {
  const rows = await run(connection, 'SELECT COUNT(*) AS total FROM users');
  return Number(rows[0].total);
}

async function countByRole(connection = null) {
  return run(
    connection,
    `SELECT r.name AS roleName, r.display_name AS roleDisplayName, COUNT(u.id) AS total
     FROM roles r LEFT JOIN users u ON u.role_id = r.id
     GROUP BY r.id, r.name, r.display_name
     ORDER BY r.id`
  );
}

async function countActive(connection = null) {
  const rows = await run(connection, "SELECT COUNT(*) AS total FROM users WHERE status = 'active'");
  return Number(rows[0].total);
}

module.exports = {
  findById,
  findByIdWithPassword,
  findByLogin,
  findByEmail,
  findByUniversityId,
  create,
  updateProfile,
  adminUpdate,
  updatePassword,
  updateStatus,
  updateRole,
  recordSuccessfulLogin,
  recordFailedLogin,
  list,
  findActiveIdsByRoles,
  countActiveByRole,
  countAll,
  countByRole,
  countActive,
};
