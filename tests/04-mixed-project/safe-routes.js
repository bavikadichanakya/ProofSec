
const express = require('express');
const router = express.Router();
router.get('/download', (req, res) => {
  const path = require('path');
  const file = path.basename(req.query.file);
  res.sendFile(path.join(__dirname, 'public', file));
});
module.exports = router;