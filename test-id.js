const { Client } = require('pg');
const dotenv = require('dotenv');
dotenv.config();

const client = new Client({
  connectionString: process.env.DATABASE_URL
});

async function main() {
  await client.connect();
  const res = await client.query('SELECT id FROM "Investigation" WHERE id = \'39171029-8029-45e4-9155-24f40fa5b74f\'');
  console.log("Found:", res.rows);
  await client.end();
}

main().catch(console.error);
