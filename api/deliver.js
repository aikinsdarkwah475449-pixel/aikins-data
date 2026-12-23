export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({success:false, message:'Method not allowed'});
  try {
    const { phone, bundle, bundle_name, network, amount, reference, skipVerify } = req.body || {};
    if (!phone || !bundle) return res.json({success:false, message:'Missing phone or bundle'});

    const isTrusted = skipVerify === true || req.headers['x-internal-trusted'] === 'yes';
    if (!isTrusted) {
      const secret = process.env.PAYSTACK_SECRET_KEY;
      if (!secret) return res.json({success:false, message:'PAYSTACK_SECRET_KEY missing'});
      const v = await fetch(`https://api.paystack.co/transaction/verify/${reference}`, { headers:{ Authorization:`Bearer ${secret}` }});
      const vj = await v.json();
      if (!vj?.data || vj.data.status !== 'success') return res.json({success:false, message:'Payment not verified'});
    }

    // PADO - USE YOUR REAL KEY FROM aikins-data
    const PADO_KEY = process.env.PADODATA_KEY || process.env.PADO_API_KEY || '';
    if (!PADO_KEY) return res.json({success:false, message:'PADODATA_KEY missing in Vercel'});
    const BASE = 'https://api.padodatagh.online/api/v1';
    const net = (network||'MTN').toLowerCase();
    const netPath = net.includes('telecel') ? 'telecel' : net.includes('at') || net.includes('airtel') ? 'at' : 'mtn';

    // 1. Find plan_id from PADO offers - bundle like MTN_1GB
    let plan_id = bundle;
    // If bundle is NOT a UUID, look it up
    if (!bundle.includes('-')) {
      const off = await fetch(`${BASE}/offers`, { headers:{ Authorization:`Bearer ${PADO_KEY}` }});
      const oj = await off.json().catch(()=>({}));
      const list = oj.data || oj.offers || oj || [];
      const arr = Array.isArray(list) ? list : [];
      const want = (bundle_name||bundle).toLowerCase().replace('mtn_','').replace('_',' ');
      const found = arr.find(o => (o.name||'').toLowerCase().includes(want) && (o.network||'').toLowerCase().includes(netPath)) || arr.find(o => (o.name||'').toLowerCase().includes(want));
      if (found) plan_id = found.plan_id || found.id;
      console.log('PADO plan lookup:', { bundle, want, plan_id });
      if (!plan_id || plan_id === bundle) return res.json({success:false, message:`PADO plan not found for ${bundle}. Check PADO /offers`});
    }

    // 2. Send order to PADO
    const pr = await fetch(`${BASE}/order/${netPath}`, {
      method:'POST',
      headers:{'Content-Type':'application/json', Authorization:`Bearer ${PADO_KEY}`},
      body: JSON.stringify({ phone, plan_id, reference: reference || `ADB-${Date.now()}` })
    });
    const pj = await pr.json().catch(()=>({}));
    console.log('PADO result:', pj);
    if (pj.success === false) return res.json({success:false, message: pj.message || 'PADO rejected'});
    return res.json({success:true, message:'Delivered', pado: pj});
  } catch(e) {
    console.log('Deliver error', e.message);
    return res.json({success:false, message:e.message});
  }
}
