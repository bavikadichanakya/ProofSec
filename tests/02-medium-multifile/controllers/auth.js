
const db = require('../models/db');
module.exports.login = (req, res) => {
  // Weak Authentication (CWE-287) - MD5 is weak
  const crypto = require('crypto');
  const hash = crypto.createHash('md5').update(req.body.password).digest('hex');
  if (db.check(req.body.username, hash)) {
    res.send('Logged in');
  }
};
module.exports.transfer = (req, res) => {
  // Broken Access Control (CWE-285) & Missing CSRF (CWE-352)
  db.transfer(req.body.amount, req.body.to);
  res.send('Transferred');
};