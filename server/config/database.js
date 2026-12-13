const mysql = require('mysql2/promise');
const env = require('./env');

const pool = mysql.createPool({
  host: env.db.host,
  port: env.db.port,
  user: env.db.user,
  password: env.db.password,
  database: env.db.database,
  waitForConnections: true,
  connectionLimit: env.db.connectionLimit,
  queueLimit: 0,
  charset: 'utf8mb4',
  dateStrings: true,
  decimalNumbers: true,
  supportBigNumbers: true,
  bigNumberStrings: false,
});

/**
 * Run a parameterised query against the pool.
 * Always pass user values through `params`; never concatenate them into SQL.
 */
async function query(sql, params = []) {
  const [rows] = await pool.execute(sql, params);
  return rows;
}

/** Run a query on an existing transaction connection. */
async function queryOn(connection, sql, params = []) {
  const [rows] = await connection.execute(sql, params);
  return rows;
}

/**
 * Execute a callback inside a single database transaction. The callback must
 * use the provided connection for every statement that belongs to the unit of
 * work. The transaction is rolled back on any thrown error.
 */
async function withTransaction(callback) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const result = await callback(connection);
    await connection.commit();
    return result;
  } catch (error) {
    try {
      await connection.rollback();
    } catch (rollbackError) {
      // Preserve the original error; a rollback failure is logged by the caller.
      error.rollbackError = rollbackError.message;
    }
    throw error;
  } finally {
    connection.release();
  }
}

async function testConnection() {
  await pool.query('SELECT 1');
}

async function closePool() {
  await pool.end();
}

module.exports = {
  pool,
  query,
  queryOn,
  withTransaction,
  testConnection,
  closePool,
};
