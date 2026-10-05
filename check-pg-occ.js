const { Client } = require('pg');
const dotenv = require('dotenv');
dotenv.config();

const client = new Client({
  connectionString: process.env.DATABASE_URL
});

async function main() {
  await client.connect();
  const res = await client.query('SELECT count(*) FROM "Scan" WHERE "investigationId" = \'e47b1720-b978-4080-a80f-d6be270f10b9\'');
  console.log("Scans for e47:", res.rows);
  
  const scanRes = await client.query('SELECT id FROM "Scan" WHERE "investigationId" = \'e47b1720-b978-4080-a80f-d6be270f10b9\'');
  if (scanRes.rows.length > 0) {
    const scanId = scanRes.rows[0].id;
    const occ = await client.query(`SELECT count(*) FROM "Occurrence" WHERE "scanId" = '${scanId}'`);
    console.log("Occurrences for e47:", occ.rows);
  }
  
  await client.end();
}

main().catch(console.error);
