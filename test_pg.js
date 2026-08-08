const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

pool.query('SELECT NOW()')
  .then(res => {
    console.log("PG Connected:", res.rows);
    pool.end();
  })
  .catch(err => {
    console.error("PG Error:", err);
    pool.end();
  });
