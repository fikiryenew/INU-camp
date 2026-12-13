const { run } = require('../utils/db');

async function create(data, connection = null) {
  const result = await run(
    connection,
    `INSERT INTO audit_logs
       (actor_id, action, entity_type, entity_id, old_values, new_values, ip_address, user_agent)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      data.actorId || null,
      data.action,
      data.entityType,
      data.entityId === undefined || data.entityId === null ? null : String(data.entityId),
      data.oldValues ? JSON.stringify(data.oldValues) : null,
      data.newValues ? JSON.stringify(data.newValues) : null,
      data.ipAddress || null,
      data.userAgent ? String(data.userAgent).slice(0, 255) : null,
    ]
  );
  return result.insertId;
}

async function list(filters = {}, connection = null) {
  const where = [];
  const params = [];

  if (filters.actorId) {
    where.push('a.actor_id = ?');
    params.push(filters.actorId);
  }
  if (filters.action) {
    where.push('a.action = ?');
    params.push(filters.action);
  }
  if (filters.entityType) {
    where.push('a.entity_type = ?');
    params.push(filters.entityType);
  }
  if (filters.entityId) {
    where.push('a.entity_id = ?');
    params.push(String(filters.entityId));
  }
  if (filters.dateFrom) {
    where.push('a.created_at >= ?');
    params.push(`${filters.dateFrom} 00:00:00`);
  }
  if (filters.dateTo) {
    where.push('a.created_at < DATE_ADD(?, INTERVAL 1 DAY)');
    params.push(filters.dateTo);
  }
  if (filters.search) {
    where.push('(u.full_name LIKE ? OR u.email LIKE ? OR a.action LIKE ?)');
    const search = `%${filters.search}%`;
    params.push(search, search, search);
  }

  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const limit = Number(filters.limit) || 10;
  const offset = Number(filters.offset) || 0;

  const rows = await run(
    connection,
    `SELECT
       a.id, a.actor_id AS actorId, u.full_name AS actorName, u.email AS actorEmail,
       a.action, a.entity_type AS entityType, a.entity_id AS entityId,
       a.old_values AS oldValues, a.new_values AS newValues,
       a.ip_address AS ipAddress, a.created_at AS createdAt
     FROM audit_logs a
     LEFT JOIN users u ON u.id = a.actor_id
     ${whereSql}
     ORDER BY a.created_at DESC, a.id DESC
     LIMIT ? OFFSET ?`,
    [...params, limit, offset]
  );

  const countRows = await run(
    connection,
    `SELECT COUNT(*) AS total FROM audit_logs a LEFT JOIN users u ON u.id = a.actor_id ${whereSql}`,
    params
  );

  const parsed = rows.map((row) => ({
    ...row,
    oldValues: row.oldValues ? safeParse(row.oldValues) : null,
    newValues: row.newValues ? safeParse(row.newValues) : null,
  }));

  return { rows: parsed, total: Number(countRows[0].total) };
}

function safeParse(value) {
  try {
    return typeof value === 'string' ? JSON.parse(value) : value;
  } catch {
    return value;
  }
}

async function countToday(connection = null) {
  const rows = await run(
    connection,
    'SELECT COUNT(*) AS total FROM audit_logs WHERE DATE(created_at) = CURRENT_DATE'
  );
  return Number(rows[0].total);
}

module.exports = {
  create,
  list,
  countToday,
};
