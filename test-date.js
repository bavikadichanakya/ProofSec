const { Client } = require('pg');
require('dotenv').config();
const c = new Client({ connectionString: process.env.DATABASE_URL });
c.connect().then(() => c.query('SELECT "createdAt", "findingId" FROM "Occurrence" ORDER BY "createdAt" DESC LIMIT 5'))
.then(res => console.log('Latest occurrences:', res.rows))
.finally(() => c.end());
