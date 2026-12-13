const { run } = require('../utils/db');

async function findAll(connection = null) {
  return run(
    connection,
    `SELECT id, setting_key AS settingKey, setting_value AS settingValue,
            description, updated_by AS updatedBy, created_at AS createdAt, updated_at AS updatedAt
     FROM system_settings ORDER BY setting_key ASC`
  );
}

async function findByKey(settingKey, connection = null) {
  const rows = await run(
    connection,
    `SELECT id, setting_key AS settingKey, setting_value AS settingValue, description,
            updated_by AS updatedBy, updated_at AS updatedAt
     FROM system_settings WHERE setting_key = ? LIMIT 1`,
    [settingKey]
  );
  return rows[0] || null;
}

async function updateValue(settingKey, settingValue, updatedBy, connection = null) {
  await run(
    connection,
    'UPDATE system_settings SET setting_value = ?, updated_by = ? WHERE setting_key = ?',
    [settingValue, updatedBy, settingKey]
  );
  return findByKey(settingKey, connection);
}

async function upsert(settingKey, settingValue, updatedBy, description = null, connection = null) {
  await run(
    connection,
    `INSERT INTO system_settings (setting_key, setting_value, description, updated_by)
     VALUES (?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       setting_value = VALUES(setting_value),
       updated_by = VALUES(updated_by),
       description = COALESCE(VALUES(description), description)`,
    [settingKey, settingValue, description, updatedBy]
  );
  return findByKey(settingKey, connection);
}

module.exports = {
  findAll,
  findByKey,
  updateValue,
  upsert,
};
