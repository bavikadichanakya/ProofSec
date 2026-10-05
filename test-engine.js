const { Client } = require('pg');
require('dotenv').config();
const c = new Client({ connectionString: process.env.DATABASE_URL });
c.connect()
.then(() => c.query('SELECT a.engine, COUNT(*) FROM "Occurrence" o JOIN "Finding" f ON o."findingId" = f.id JOIN "Analysis" a ON f.id = a."findingId" GROUP BY a.engine'))
.then(res => console.log('Engines:', res.rows))
.finally(() => c.end());
