const { query, queryOn } = require('../config/database');

/**
 * Run a statement on a transaction connection when one is supplied, otherwise
 * on the shared pool. Model functions accept an optional connection so
 * services can compose several writes into one transaction.
 */
async function run(connection, sql, params = []) {
  if (connection) {
    return queryOn(connection, sql, params);
  }
  return query(sql, params);
}

module.exports = { run };
