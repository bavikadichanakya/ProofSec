const auth = require('./controllers/auth');
const express = require('express');
const app = express();
app.post('/login', auth.login);
app.post('/transfer', auth.transfer); // Missing CSRF
app.listen(3000);