const { Client } = require('pg');
const dotenv = require('dotenv');
dotenv.config();

const client = new Client({
  connectionString: process.env.DATABASE_URL
});

async function main() {
  await client.connect();
  const q = await client.query('SELECT id, status, "workerId", "createdAt", attempts FROM "JobQueue" ORDER BY "createdAt" DESC LIMIT 5');
  console.log("JobQueue:");
  q.rows.forEach(r => console.log(r));
  
  await client.end();
}

main().catch(console.error);
