const { Client } = require('pg');
require('dotenv').config();

async function testConnection() {
  console.log("Testing DIRECT_URL:", process.env.DIRECT_URL);
  const client = new Client({
    connectionString: process.env.DIRECT_URL,
    connectionTimeoutMillis: 5000,
  });

  try {
    await client.connect();
    console.log("Connected successfully to DIRECT_URL!");
    const res = await client.query('SELECT NOW()');
    console.log("Time:", res.rows[0].now);
    await client.end();
  } catch (err) {
    console.error("Connection error for DIRECT_URL:", err.message);
  }
}

testConnection();
