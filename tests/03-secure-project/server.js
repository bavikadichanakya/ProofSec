
const express = require('express');
const app = express();
const csurf = require('csurf');
app.use(csurf());
app.get('/', (req, res) => {
  const safeId = parseInt(req.query.id, 10);
  if (isNaN(safeId)) return res.status(400).send('Invalid');
  // Safe DB query simulation
  res.json({ id: safeId, status: 'ok' });
});
app.listen(3000);