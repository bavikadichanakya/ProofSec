const { Client } = require('pg');
require('dotenv').config();
const c = new Client({ connectionString: process.env.DATABASE_URL });
c.connect().then(() => c.query('SELECT COUNT(*) FROM "Occurrence"'))
.then(res => console.log('Total occurrences:', res.rows[0].count))
.finally(() => c.end());
