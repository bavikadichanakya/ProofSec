
const express = require('express');
const app = express();
app.get('/debug', (req, res) => {
  // Information Disclosure (CWE-200)
  res.send(process.env);
});
app.listen(3000);