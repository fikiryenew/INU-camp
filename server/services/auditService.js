const auditLogModel = require('../models/auditLogModel');

/**
 * Append an audit record. This function accepts the transaction connection so
 * a business change and its audit entry commit (or roll back) together.
 */
async function record(data, connection = null) {
  return auditLogModel.create(data, connection);
}

async function list(filters, connection = null) {
  return auditLogModel.list(filters, connection);
}

async function countToday(connection = null) {
  return auditLogModel.countToday(connection);
}

module.exports = {
  record,
  list,
  countToday,
};
