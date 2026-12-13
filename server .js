// Run: npm install express node-fetch
// Run: node server.js
const express = require('express');
const app = express();
app.use(express.json());

const PADO_API_KEY = process.env.PADO_API_KEY;
const PADO_BASE = "https://padodatagh.online/api/v1";

app.post('/api/deliver', async (req, res) => {
  const { phone, package_id } = req.body;
  try {
    const response = await fetch(`${PADO_BASE}/orders`, {
      method: 'POST',
      headers: {
        'x-api-key': PADO_API_KEY,
        'Content-Type': 'application/json',
        'Idempotency-Key': Date.now().toString()
      },
      body: JSON.stringify({
        package_id: package_id,
        phone: phone,
        network: "MTN"
      })
    });
    const data = await response.json();
    console.log(data);
    res.json({ success: true });
  } catch(e){
    res.json({ success: false });
  }
});

app.listen(3000, ()=> console.log("Server running"));