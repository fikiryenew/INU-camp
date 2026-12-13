/* eslint-disable no-console */
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const env = require('../config/env');

async function run() {
  const schemaPath = path.join(__dirname, 'database.sql');
  const sql = fs.readFileSync(schemaPath, 'utf8');

  const connection = await mysql.createConnection({
    host: env.db.host,
    port: env.db.port,
    user: env.db.user,
    password: env.db.password,
    multipleStatements: true,
  });

  try {
    console.log(`Applying ${schemaPath} ...`);
    await connection.query(sql);
    const [[database]] = await connection.query('SELECT DATABASE() AS name');
    console.log(`Database schema ready: ${database.name || env.db.database}`);
    console.log('Reference data inserted. Initial administrator: admin@inu.edu.et');
    console.log('Change the initial administrator password immediately after first sign-in.');
  } finally {
    await connection.end();
  }
}

run().catch((error) => {
  console.error('Database initialization failed:', error.message);
  process.exitCode = 1;
});
