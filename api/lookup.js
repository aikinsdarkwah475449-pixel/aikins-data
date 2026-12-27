export default async function handler(req, res) {
  try {
    const PADO_KEY = process.env.PADODATA_KEY || process.env.PADO_API_KEY || '';
    if (!PADO_KEY) return res.json({success:false, message:'PADODATA_KEY missing'});
    const BASE = 'https://api.padodatagh.online/api/v1';
    const headers = {'Content-Type':'application/json', Authorization:`Bearer ${PADO_KEY}`};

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
    let network = String(req.body?.network || req.query.network || 'mtn').toLowerCase();
    if (network.includes('telecel')) network = 'telecel';
    else if (network.includes('at') || network.includes('airtel')) network = 'at';
    else network = 'mtn';
    if (!phone) return res.json({success:false, message:'Missing phone'});

    const r = await fetch(`${BASE}/name-lookup`, {
      method:'POST', headers,
      body: JSON.stringify({phone, network})
    });
    const j = await r.json().catch(()=>({}));
    console.log('PADO name lookup:', j);
    const d = j.data || j;
    const name = d.account_name || d.name || d.recipient_name || '';
    return res.json({success:!!name, name, verified:name ? true : null, raw:j});
  } catch(e) {
    return res.json({success:false, message:e.message});
  }
}
