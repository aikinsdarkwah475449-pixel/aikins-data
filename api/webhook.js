export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ok:false});
  try {
    const body = req.body || {};
    if (body.event && body.event !== 'charge.success') {
      return res.status(200).json({ok:true, skipped:true, event:body.event});
    }
    const data = body.data || {};
    const meta = data.metadata || {};
    const phone = meta.phone || meta.recipient || '';
    const bundle = meta.bundle || meta.bundle_code || '';
    const network = meta.network || 'MTN';
    const reference = data.reference || '';
    const amount = data.amount ? data.amount/100 : 0;
    console.log('Webhook deliver attempt:', { reference, phone, network, bundle });
    if (!phone || !bundle) return res.status(200).json({ok:true, skipped:true});

    const base = `https://${req.headers.host}`;
    const r = await fetch(`${base}/api/deliver`, {
      method:'POST',
      headers:{'Content-Type':'application/json','x-internal-trusted':'yes'},
      body: JSON.stringify({
        phone, bundle,
        bundle_name: meta.bundle_name || bundle,
        network, amount, reference, skipVerify:true
      })
    });
    const result = await r.json().catch(()=>({}));
    console.log('Webhook -> Deliver result:', result);
    return res.status(200).json({ok:true, result});
  } catch(e) {
    console.log('Webhook error', e.message);
    return res.status(200).json({ok:true});
  }
}
