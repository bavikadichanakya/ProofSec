const { Client } = require('pg');
const dotenv = require('dotenv');
dotenv.config();

const client = new Client({
  connectionString: process.env.DATABASE_URL
});

async function main() {
  await client.connect();
  const res = await client.query('SELECT id, status, "failedStage", "failureReason" FROM "Investigation" ORDER BY "createdAt" DESC LIMIT 5');
  console.log("Investigations:", res.rows);
  
  const q = await client.query('SELECT id, status, "lastError", attempts FROM "JobQueue" ORDER BY "createdAt" DESC LIMIT 5');
  console.log("JobQueue:", q.rows);
  
  await client.end();
}

main().catch(console.error);
