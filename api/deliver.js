export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({success:false, message:'Method not allowed'});
  try {
    const { phone, bundle, bundle_name, network, amount, reference, skipVerify } = req.body || {};
    console.log('Deliver called:', { phone, bundle, network, reference, skipVerify });
    if (!phone || !bundle) return res.json({success:false, message:'Missing phone or bundle'});

    // 1. VERIFY PAYMENT - SKIP if webhook already verified it
    const isTrusted = skipVerify === true || req.headers['x-internal-trusted'] === 'yes';
    if (!isTrusted) {
      const secret = process.env.PAYSTACK_SECRET_KEY;
      if (!secret) return res.json({success:false, message:'Payment not verified - PAYSTACK_SECRET_KEY missing in Vercel'});
      const v = await fetch(`https://api.paystack.co/transaction/verify/${reference}`, { headers:{ Authorization:`Bearer ${secret}` }});
      const vj = await v.json();
      if (!vj?.data || vj.data.status !== 'success') return res.json({success:false, message:'Payment not verified'});
    } else {
      console.log('Deliver: trusted from webhook, skipping Paystack re-verify');
    }

    // 2. SEND TO PADO
    const PADO_URL = process.env.PADO_URL || process.env.PADO_API_URL || '';
    const PADO_KEY = process.env.PADO_API_KEY || process.env.PADO_KEY || '';
    if (!PADO_URL || !PADO_KEY) {
      console.log('Deliver: PADO keys missing, cannot send to PADO');
      return res.json({success:false, message:'PADO keys missing in Vercel - set PADO_URL and PADO_API_KEY'});
    }
    const pr = await fetch(PADO_URL, {
      method:'POST',
      headers:{'Content-Type':'application/json', Authorization:`Bearer ${PADO_KEY}`},
      body: JSON.stringify({ phone, bundle, bundle_code: bundle, network, amount, reference })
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
