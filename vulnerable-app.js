const express = require('express');
const app = express();
const { exec } = require('child_process');
const fs = require('fs');
const mysql = require('mysql');

const db = mysql.createConnection({
  host: 'localhost',
  user: 'root',
  password: 'hardcoded_super_secret_password123', // Hardcoded Secret
  database: 'mydb'
});

app.use(express.json());

app.post('/login', (req, res) => {
  // SQL Injection & Weak Auth
  const query = 'SELECT * FROM users WHERE username = ' + req.body.username;
  db.query(query, (err, results) => {
    if (results.length > 0) res.send('Logged in!');
  });
});

app.get('/ping', (req, res) => {
  // Command Injection
  exec('ping -c 4 ' + req.query.ip, (err, stdout) => {
    res.send(stdout);
  });
});

app.get('/read', (req, res) => {
  // Path Traversal
  const filePath = '/var/www/uploads/' + req.query.file;
  res.send(fs.readFileSync(filePath));
});

app.get('/search', (req, res) => {
  // Reflected XSS
  res.send('<h1>Search results for: ' + req.query.q + '</h1>');
});

app.get('/api/users', (req, res) => {
  // Information Disclosure
  res.send({ users: [{ name: 'admin', passwordHash: 'abcd1234efgh' }]});
});

app.get('/redirect', (req, res) => {
  // Open Redirect
  res.redirect(req.query.url);
});

app.post('/upload', (req, res) => {
  // Insecure File Upload
  const file = req.files.uploadedFile;
  file.mv('/var/www/uploads/' + file.name);
  res.send('File uploaded!');
});

app.get('/admin', (req, res) => {
  // Weak Authentication (No password required)
  if (req.query.user === 'admin') {
     res.send('Welcome Admin!');
  } else {
     // Broken Access Control
     res.send('Admin Dashboard Data');
  }
});

app.listen(3000);
