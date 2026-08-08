const fs = require('fs');

async function testScan() {
    const code = fs.readFileSync('./vulnerable-app.js', 'utf8');
    
    try {
        const res = await fetch('http://localhost:3000/api/scan', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                code: code,
                language: 'javascript',
                fileName: 'vulnerable-app.js'
            })
        });

        const data = await res.json();
        console.log(JSON.stringify(data, null, 2));
    } catch (err) {
        console.error(err);
    }
}

testScan();
