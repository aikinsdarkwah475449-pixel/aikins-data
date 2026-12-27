export default async function handler(req, res) {
  try {
    const id = req.query.id || req.body?.id || req.body?.pado_order_id;
    if (!id) return res.json({success:false, message:'Missing order id'});
    const PADO_KEY = process.env.PADODATA_KEY || process.env.PADO_API_KEY || '';
    if (!PADO_KEY) return res.json({success:false, message:'PADODATA_KEY missing'});

    const r = await fetch(`https://api.padodatagh.online/api/v1/order/status/${id}`, {
      headers:{ Authorization:`Bearer ${PADO_KEY}` }
    });
    const j = await r.json().catch(()=>({}));
    console.log('PADO status:', j);
    const d = j.data || j.order || j;
    const raw = String(d.status || j.status || 'processing').toLowerCase();
    const status = raw.includes('deliver') || raw.includes('success') || raw.includes('complete') ? 'DELIVERED'
      : raw.includes('reject') || raw.includes('fail') ? 'REJECTED' : 'PROCESSING';
    return res.json({success:true, status, pado:j});
  } catch(e) {
    return res.json({success:false, message:e.message});
  }
}
