const { Client } = require('pg');
const dotenv = require('dotenv');
dotenv.config();

const client = new Client({
  connectionString: process.env.DATABASE_URL
});

async function main() {
  await client.connect();
  const job = await client.query('SELECT * FROM "JobQueue" WHERE id = \'b4b6fece-e310-492d-a054-1564dcce9de9\'');
  const payload = job.rows[0].payload;
  const investigationId = payload.investigationId;
  
  const scan = await client.query(`SELECT id FROM "Scan" WHERE "investigationId" = '${investigationId}'`);
  console.log("Scan:", scan.rows);
  if (scan.rows.length > 0) {
    const scanId = scan.rows[0].id;
    const occ = await client.query(`SELECT count(*) FROM "Occurrence" WHERE "scanId" = '${scanId}'`);
    console.log("Occurrences:", occ.rows);
  }
  
  await client.end();
}

main().catch(console.error);
