const { run } = require('../utils/db');

async function revoke({ jti, userId, expiresAt, reason }, connection = null) {
  await run(
    connection,
    `INSERT IGNORE INTO revoked_tokens (jti, user_id, expires_at, reason)
     VALUES (?, ?, ?, ?)`,
    [jti, userId, expiresAt, reason || 'LOGOUT']
  );
}

async function isRevoked(jti, connection = null) {
  const rows = await run(connection, 'SELECT id FROM revoked_tokens WHERE jti = ? LIMIT 1', [jti]);
  return rows.length > 0;
}

async function deleteExpired(connection = null) {
  await run(connection, 'DELETE FROM revoked_tokens WHERE expires_at < NOW()');
  await run(connection, 'DELETE FROM password_reset_tokens WHERE expires_at < NOW() AND used_at IS NULL');
}

async function invalidateResetTokensForUser(userId, connection = null) {
  await run(
    connection,
    'UPDATE password_reset_tokens SET used_at = NOW() WHERE user_id = ? AND used_at IS NULL',
    [userId]
  );
}

async function createResetToken({ userId, tokenHash, expiresAt }, connection = null) {
  await invalidateResetTokensForUser(userId, connection);
  await run(
    connection,
    `INSERT INTO password_reset_tokens (user_id, token_hash, expires_at)
     VALUES (?, ?, ?)`,
    [userId, tokenHash, expiresAt]
  );
}

async function findValidResetToken(tokenHash, connection = null) {
  const rows = await run(
    connection,
    `SELECT
       prt.id, prt.user_id AS userId, prt.expires_at AS expiresAt,
       u.email, u.full_name AS fullName, u.status
     FROM password_reset_tokens prt
     JOIN users u ON u.id = prt.user_id
     WHERE prt.token_hash = ? AND prt.used_at IS NULL AND prt.expires_at > NOW()
     LIMIT 1`,
    [tokenHash]
  );
  return rows[0] || null;
}

async function markResetTokenUsed(id, connection = null) {
  await run(connection, 'UPDATE password_reset_tokens SET used_at = NOW() WHERE id = ?', [id]);
}

module.exports = {
  revoke,
  isRevoked,
  deleteExpired,
  createResetToken,
  findValidResetToken,
  markResetTokenUsed,
  invalidateResetTokensForUser,
};
