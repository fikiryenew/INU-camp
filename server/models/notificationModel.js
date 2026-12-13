const { run } = require('../utils/db');

const NOTIFICATION_SELECT = `
  n.id, n.recipient_id AS recipientId, n.request_id AS requestId,
  n.type, n.title, n.message, n.is_read AS isRead, n.read_at AS readAt, n.created_at AS createdAt
`;

async function create(data, connection = null) {
  const result = await run(
    connection,
    `INSERT INTO notifications (recipient_id, request_id, type, title, message)
     VALUES (?, ?, ?, ?, ?)`,
    [data.recipientId, data.requestId || null, data.type, data.title, data.message]
  );
  return result.insertId;
}

async function createMany(rows, connection = null) {
  if (!rows.length) {
    return 0;
  }
  const values = [];
  const params = [];
  rows.forEach((row) => {
    values.push('(?, ?, ?, ?, ?)');
    params.push(row.recipientId, row.requestId || null, row.type, row.title, row.message);
  });

  const result = await run(
    connection,
    `INSERT INTO notifications (recipient_id, request_id, type, title, message) VALUES ${values.join(', ')}`,
    params
  );
  return result.affectedRows;
}

async function listByRecipient(recipientId, { unreadOnly = false, limit = 10, offset = 0 } = {}, connection = null) {
  const where = ['n.recipient_id = ?'];
  const params = [recipientId];
  if (unreadOnly) {
    where.push('n.is_read = 0');
  }

  const rows = await run(
    connection,
    `SELECT ${NOTIFICATION_SELECT}
     FROM notifications n
     WHERE ${where.join(' AND ')}
     ORDER BY n.created_at DESC, n.id DESC
     LIMIT ? OFFSET ?`,
    [...params, limit, offset]
  );

  const countRows = await run(
    connection,
    `SELECT COUNT(*) AS total FROM notifications n WHERE ${where.join(' AND ')}`,
    params
  );

  return { rows, total: Number(countRows[0].total) };
}

async function unreadCount(recipientId, connection = null) {
  const rows = await run(
    connection,
    'SELECT COUNT(*) AS total FROM notifications WHERE recipient_id = ? AND is_read = 0',
    [recipientId]
  );
  return Number(rows[0].total);
}

async function findByIdForRecipient(id, recipientId, connection = null) {
  const rows = await run(
    connection,
    `SELECT ${NOTIFICATION_SELECT} FROM notifications n WHERE n.id = ? AND n.recipient_id = ? LIMIT 1`,
    [id, recipientId]
  );
  return rows[0] || null;
}

async function markRead(id, recipientId, connection = null) {
  await run(
    connection,
    'UPDATE notifications SET is_read = 1, read_at = NOW() WHERE id = ? AND recipient_id = ?',
    [id, recipientId]
  );
  return findByIdForRecipient(id, recipientId, connection);
}

async function markAllRead(recipientId, connection = null) {
  const result = await run(
    connection,
    'UPDATE notifications SET is_read = 1, read_at = NOW() WHERE recipient_id = ? AND is_read = 0',
    [recipientId]
  );
  return result.affectedRows;
}

module.exports = {
  create,
  createMany,
  listByRecipient,
  unreadCount,
  findByIdForRecipient,
  markRead,
  markAllRead,
};
