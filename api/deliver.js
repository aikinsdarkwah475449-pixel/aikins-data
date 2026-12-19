// api/deliver.js - CORRECT PADO VERSION
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ success: false });

  const { phone, bundle_name, network, amount, reference } = req.body;

  // 1. Turn "5GB" -> 5, "10GB" -> 10
  const volume = parseFloat(String(bundle_name).replace('GB','').trim());

  // 2. Turn "MTN" -> "mtn", "Telecel" -> "telecel", "AT" -> "airteltigo"
  let net = network.toLowerCase();
  if (net === 'at') net = 'airteltigo';

  // 3. Verify Paystack payment
  const verify = await fetch(`https://api.paystack.co/transaction/verify/${reference}`, {
    headers: { Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}` }
  });
  const verifyData = await verify.json();
  if (!verifyData.data || verifyData.data.status !== 'success') {
    return res.status(400).json({ success: false, message: 'Payment not verified' });
  }

  // 4. Send to Pado - CORRECT WAY!
  const padoRes = await fetch('https://padodatagh.online/api/v1/order', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': process.env.PADODATA_KEY,
      'Idempotency-Key': reference
    },
    body: JSON.stringify({ phone, network: net, volume })
  });
  const padoData = await padoRes.json();
  console.log('PADO:', padoData);

  if (padoRes.ok) return res.json({ success: true, pado: padoData });
  return res.status(500).json({ success: false, pado: padoData });
}
