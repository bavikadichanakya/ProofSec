const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const testsDir = path.join(__dirname, 'tests');

if (!fs.existsSync(testsDir)) {
  fs.mkdirSync(testsDir);
}

const tests = {
  '01-small-express': {
    'package.json': JSON.stringify({ name: 'small-express', dependencies: { express: '*' } }, null, 2),
    'app.js': `const express = require('express');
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

app.listen(3000);`
  },
  '02-medium-multifile': {
    'package.json': JSON.stringify({ name: 'medium-multifile' }, null, 2),
    'index.js': `const auth = require('./controllers/auth');\nconst express = require('express');\nconst app = express();\napp.post('/login', auth.login);\napp.post('/transfer', auth.transfer); // Missing CSRF\napp.listen(3000);`,
    'controllers/auth.js': `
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
};`,
    'models/db.js': `
const AWS_SECRET_KEY = "AKIAIOSFODNN7EXAMPLE"; // Hardcoded Secret (CWE-798)
module.exports = {
  check: (u, p) => true,
  transfer: (a, t) => true
};`,
    'utils/helper.js': `module.exports.format = (str) => str.trim();`
  },
  '03-secure-project': {
    'package.json': JSON.stringify({ name: 'secure-project' }, null, 2),
    'server.js': `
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
app.listen(3000);`
  },
  '04-mixed-project': {
    'package.json': JSON.stringify({ name: 'mixed-project' }, null, 2),
    'safe-routes.js': `
const express = require('express');
const router = express.Router();
router.get('/download', (req, res) => {
  const path = require('path');
  const file = path.basename(req.query.file);
  res.sendFile(path.join(__dirname, 'public', file));
});
module.exports = router;`,
    'unsafe-routes.js': `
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
module.exports = router;`
  },
  '05-large-project': {
    'index.js': `
const express = require('express');
const app = express();
app.get('/debug', (req, res) => {
  // Information Disclosure (CWE-200)
  res.send(process.env);
});
app.listen(3000);`
  },
  '06-broken-syntax': {
    'broken.js': `
const express = require('express');
function ( { return; }
app.get('/' (req, res) => {`
  },
  '07-unsupported-lang': {
    'Cargo.toml': `[package]\nname = "test"\nversion = "0.1.0"`,
    'main.rs': `fn main() {\n  println!("Hello World");\n}`
  },
  '08-zip-upload': {
    'payload/index.js': `
const multer = require('multer');
const upload = multer({ dest: 'uploads/' });
const express = require('express');
const app = express();
// Insecure File Upload (CWE-434)
app.post('/upload', upload.single('avatar'), (req, res) => {
  res.send('Uploaded');
});
app.listen(3000);`
  },
  '09-nested-folders': {
    'src/app/api/auth/v1/legacy/handler.js': `
const LEGACY_TOKEN = "jwt-secret-xyz-12345"; // Hardcoded Secret (CWE-798)
module.exports = (req, res) => res.send('ok');`
  },
  '10-edge-cases': {
    'bundle.min.js': `function a(b,c){var d="SELECT * FROM table WHERE id="+b.query.id;c.send(d)}`,
    'weird-encoding.js': Buffer.from(`const express = require('express');
app.get('/xss', (req, res) => {
  res.send(req.query.input); // Reflected XSS
});`).toString('base64')
  }
};

Object.entries(tests).forEach(([dirName, files]) => {
  const fullDirPath = path.join(testsDir, dirName);
  if (!fs.existsSync(fullDirPath)) {
    fs.mkdirSync(fullDirPath, { recursive: true });
  }

  Object.entries(files).forEach(([fileName, content]) => {
    const fullFilePath = path.join(fullDirPath, fileName);
    const fileDir = path.dirname(fullFilePath);
    if (!fs.existsSync(fileDir)) {
      fs.mkdirSync(fileDir, { recursive: true });
    }
    
    if (fileName === 'weird-encoding.js') {
       fs.writeFileSync(fullFilePath, Buffer.from(content, 'base64').toString('utf16le'));
    } else {
       fs.writeFileSync(fullFilePath, content);
    }
  });
});

// Create 50 bloat files for large project
const largeProjectDir = path.join(testsDir, '05-large-project');
for (let i = 0; i < 50; i++) {
  let content = '';
  for(let j=0; j<1000; j++) {
     content += `const val${j} = "${Math.random()}";\n`;
  }
  content += `module.exports = function() { return 'ok'; };\n`;
  fs.writeFileSync(path.join(largeProjectDir, `bloat_${i}.js`), content);
}

// Zip payload for 08-zip-upload
try {
  const payloadDir = path.join(testsDir, '08-zip-upload', 'payload');
  const zipPath = path.join(testsDir, '08-zip-upload', 'payload.zip');
  execSync('powershell Compress-Archive -Path "' + payloadDir + '\\*" -DestinationPath "' + zipPath + '" -Force');
  fs.rmSync(payloadDir, { recursive: true, force: true });
} catch(e) {
  console.log("Zip failed:", e);
}

console.log("Test suite generated successfully!");
