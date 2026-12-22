export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  console.log('Webhook received:', req.body?.event);

  // Only handle successful payment
  if (req.body?.event !== 'charge.success') {
    return res.status(200).json({ status: 'ignored' });
  }

  try {
    const data = req.body.data || {};
    const meta = data.metadata || {};

    const reference = data.reference;
    const phone = meta.phone || meta.phone_number || meta.customer_phone;
    const network = meta.network || meta.provider;
    const bundle = meta.bundle || meta.package || meta.plan;

    console.log('Webhook deliver attempt:', { reference, phone, network, bundle });

    if (!reference || !phone || !bundle) {
      console.log('Webhook missing data:', { reference, phone, network, bundle });
      return res.status(200).json({ status: 'missing data' });
    }

    // Call your deliver file to send to PADO
    const baseUrl = `https://${req.headers.host}`;
    const deliverRes = await fetch(`${baseUrl}/api/deliver`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reference, phone, network, bundle })
    });

    const deliverData = await deliverRes.json().catch(() => ({}));
    console.log('Webhook -> Deliver result:', deliverData);

    return res.status(200).json({ status: 'delivered', deliverData });
  } catch (e) {
    console.log('Webhook error:', e.message);
    return res.status(200).json({ status: 'error', error: e.message });
  }
}
