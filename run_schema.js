const { execSync } = require('child_process');
const fs = require('fs');
const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

async function run() {
  console.log("Generating schema...");
  // Node child_process.execSync uses UTF-8 natively
  const sql = execSync('npx prisma migrate diff --from-empty --to-schema ./prisma/schema.prisma --script', { encoding: 'utf8' });
  
  console.log("Got SQL length:", sql.length);
  const client = await pool.connect();
  try {
    console.log("Running DDL transaction...");
    await client.query(sql);
    console.log("Success! Schema created.");
  } catch (err) {
    console.error("SQL Error:", err.message);
  } finally {
    client.release();
    pool.end();
  }
}
run();
