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

    const PADO_KEY = process.env.PADODATA_KEY || process.env.PADO_API_KEY || '';
    if (!PADO_KEY) return res.json({success:false, message:'PADODATA_KEY missing in Vercel'});
    const BASE = 'https://api.padodatagh.online/api/v1';
    const net = (network||'MTN').toLowerCase();
    const netPath = net.includes('telecel') ? 'telecel' : net.includes('at') || net.includes('airtel') ? 'at' : 'mtn';
    const ref = reference || `ADB-${Date.now()}`;

    let pr, pj;

    if (netPath === 'mtn') {
      // MTN EXPRESS - no Master Beneficiary again
      const text = `${bundle_name||''} ${bundle||''}`;
      const m = text.match(/(\d+(?:\.\d+)?)\s*GB/i);
      const volume = m ? Number(m[1]) : null;
      if (!volume) return res.json({success:false, message:`Cannot find GB volume from ${bundle}`});

      pr = await fetch(`${BASE}/order`, {
        method:'POST',
        headers:{'Content-Type':'application/json', Authorization:`Bearer ${PADO_KEY}`},
        body: JSON.stringify({
          offer_slug:'mtn_express_data',
          volume,
          phone,
          recipient:phone,
          reference:ref
        })
      });
      pj = await pr.json().catch(()=>({}));
      console.log('PADO EXPRESS result:', pj);
    } else {
      // Telecel / AT - keep old way, no break am
      let plan_id = bundle;
      if (!bundle.includes('-')) {
        const off = await fetch(`${BASE}/offers`, { headers:{ Authorization:`Bearer ${PADO_KEY}` }});
        const oj = await off.json().catch(()=>({}));
        const list = oj.data || oj.offers || oj || [];
        const arr = Array.isArray(list) ? list : [];
        const want = (bundle_name||bundle).toLowerCase().replace('mtn_','').replace('_',' ');
        const found = arr.find(o => (o.name||'').toLowerCase().includes(want) && (o.network||'').toLowerCase().includes(netPath)) || arr.find(o => (o.name||'').toLowerCase().includes(want));
        if (found) plan_id = found.plan_id || found.id;
        if (!plan_id || plan_id === bundle) return res.json({success:false, message:`PADO plan not found for ${bundle}. Check PADO /offers`});
      }
      pr = await fetch(`${BASE}/order/${netPath}`, {
        method:'POST',
        headers:{'Content-Type':'application/json', Authorization:`Bearer ${PADO_KEY}`},
        body: JSON.stringify({ phone, plan_id, reference:ref })
      });
      pj = await pr.json().catch(()=>({}));
      console.log('PADO result:', pj);
    }

    if (pj.success === false) return res.json({success:false, message: pj.message || 'PADO rejected', pado:pj});

    const d = pj.data || pj.order || pj;
    const statusRaw = String(d.status || pj.status || 'processing').toLowerCase();
    const status = statusRaw.includes('deliver') || statusRaw.includes('success') || statusRaw.includes('complete') ? 'DELIVERED'
      : statusRaw.includes('reject') || statusRaw.includes('fail') ? 'REJECTED' : 'PROCESSING';

    return res.json({
      success:true,
      message:status,
      status,
      pado_order_id:d.id || d.order_id || pj.id || pj.order_id || null,
      reference:ref,
      pado:pj
    });
  } catch(e) {
    console.log('Deliver error', e.message);
    return res.json({success:false, message:e.message});
  }
}
