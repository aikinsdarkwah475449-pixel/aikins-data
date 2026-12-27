export default async function handler(req, res) {
  try {
    const PADO_KEY = process.env.PADODATA_KEY || process.env.PADO_API_KEY || '';
    if (!PADO_KEY) return res.json({success:false, message:'PADODATA_KEY missing'});
    const BASE = 'https://api.padodatagh.online/api/v1';
    const headers = {'Content-Type':'application/json', Authorization:`Bearer ${PADO_KEY}`};

    // Wallet - only admin
    if (req.query.wallet) {
      if (process.env.ADMIN_KEY && req.query.key !== process.env.ADMIN_KEY)
        return res.json({success:false, message:'Not allowed'});
      for (const path of ['/wallet/balance','/wallet','/balance','/account/balance']) {
        const r = await fetch(BASE+path, {headers});
        const j = await r.json().catch(()=>({}));
        if (r.ok && j.success !== false) return res.json({success:true, wallet:j});
      }
      return res.json({success:false, message:'Wallet endpoint not found'});
    }

    const phone = req.body?.phone || req.query.phone;
    if (!phone) return res.json({success:false, message:'Missing phone'});

    let name = '', verified = null, raw = {};

    for (const path of ['/name-lookup','/lookup-name','/recipient/name','/verify-recipient','/recipient/verify']) {
      try {
        const r = await fetch(BASE+path, {
          method:'POST', headers,
          body: JSON.stringify({phone, recipient:phone, offer_slug:'mtn_express_data'})
        });
        const j = await r.json().catch(()=>({}));
        raw[path] = j;
        const d = j.data || j;
        if (!name) name = d.name || d.recipient_name || d.customer_name || '';
        if (verified === null && typeof (d.verified ?? d.eligible ?? d.valid) === 'boolean')
          verified = d.verified ?? d.eligible ?? d.valid;
        if (name) break;
      } catch(e) {}
    }

    return res.json({success:true, name, verified, raw});
  } catch(e) {
    return res.json({success:false, message:e.message});
  }
}
