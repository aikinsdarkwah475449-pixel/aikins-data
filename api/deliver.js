export default async function handler(req, res) {
  const { phone, package_id } = req.body;
  const r = await fetch("https://padodatagh.online/api/v1/orders", {
    method: "POST",
    headers: {
      "x-api-key": process.env.PADO_API_KEY,
      "Content-Type": "application/json",
      "Idempotency-Key": Date.now().toString()
    },
    body: JSON.stringify({ package_id, phone, network: "MTN" })
  });
  res.json({ success: true });
      }
