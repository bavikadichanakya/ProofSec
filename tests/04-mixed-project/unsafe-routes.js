
const express = require('express');
const router = express.Router();
router.get('/read', (req, res) => {
  const fs = require('fs');
  // Path Traversal (CWE-22)
  const content = fs.readFileSync(req.query.file);
  res.send(content);
});
router.get('/redirect', (req, res) => {
  // Open Redirect (CWE-601)
  res.redirect(req.query.url);
});
module.exports = router;