export default async function handler(req, res) {
  try {
    const id = req.query.id || req.body?.id;
    if (!id) return res.json({success:false, message:'Missing order id'});
    const KEY = process.env.PADODATA_KEY || process.env.PADO_API_KEY || '';
    const r = await fetch(`https://api.padodatagh.online/api/v1/order/status/${encodeURIComponent(id)}`, {
      headers:{ Authorization:`Bearer ${KEY}` }
    });
    const j = await r.json().catch(()=>({}));
    let found = '';
    (function walk(o){
      if (!o || typeof o !== 'object' || found) return;
      for (const [k,v] of Object.entries(o)) {
        if (typeof v === 'string' && /status|state/i.test(k)) { found = v; return; }
        walk(v);
      }
    })(j);
    const raw = found.toLowerCase();
    const status = /deliver|success|complete/.test(raw) ? 'DELIVERED'
      : /reject|fail|cancel/.test(raw) ? 'REJECTED' : 'PROCESSING';
    return res.json({success:true, status, raw:found, pado:j});
  } catch(e) {
    return res.json({success:false, message:e.message});
  }
}
