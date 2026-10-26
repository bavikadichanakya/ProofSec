const fetch = require('node-fetch'); // or native fetch if Node 18+
require('dotenv').config();

async function test() {
  const apiKey = process.env.OPENROUTER_API_KEY;
  const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json"
    },
    body: JSON.stringify({
        model: "google/gemini-3.6-flash",
        messages: [{ role: "user", content: "Hello" }]
    })
  });
  console.log(res.status, await res.text());
}
test();
