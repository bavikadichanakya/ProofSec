const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

async function run() {
  const client = await pool.connect();
  try {
    const users = await client.query('SELECT id, email FROM auth.users');
    const profiles = await client.query('SELECT id, email FROM public."Profile"');
    console.log("Auth Users:", users.rows);
    console.log("Profiles:", profiles.rows);
  } catch(e) {
    console.error(e);
  } finally {
    client.release();
    pool.end();
  }
}
run();
