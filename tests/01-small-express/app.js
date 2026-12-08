const express = require('express');
const app = express();
const { exec } = require('child_process');
const db = require('mysql');

app.get('/user', (req, res) => {
  // SQL Injection (CWE-89)
  const query = "SELECT * FROM users WHERE id = '" + req.query.id + "'";
  db.query(query, (err, result) => {
    // Reflected XSS (CWE-79)
    res.send('User found: ' + req.query.id);
  });
});

app.post('/ping', (req, res) => {
  // Command Injection (CWE-78)
  exec('ping -c 1 ' + req.body.host, (err, stdout) => {
    res.send(stdout);
  });
});

app.listen(3000);