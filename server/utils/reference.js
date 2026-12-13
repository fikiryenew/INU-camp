const { queryOn } = require('../config/database');

/**
 * Generate the next human-readable request reference in the form
 * INU-YYYY-NNNNNN. The sequence row is locked/updated atomically so two
 * simultaneous submissions can never receive the same reference.
 */
async function nextRequestReference(connection, date = new Date()) {
  const year = date.getFullYear();

  await connection.execute(
    `INSERT INTO request_reference_sequences (ref_year, last_value)
     VALUES (?, LAST_INSERT_ID(1))
     ON DUPLICATE KEY UPDATE last_value = LAST_INSERT_ID(last_value + 1)`,
    [year]
  );

  const rows = await queryOn(connection, 'SELECT LAST_INSERT_ID() AS sequenceValue');
  const sequenceValue = Number(rows[0].sequenceValue);
  return `INU-${year}-${String(sequenceValue).padStart(6, '0')}`;
}

module.exports = {
  nextRequestReference,
};
