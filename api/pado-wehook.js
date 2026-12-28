async function notify(title,msg){
  try{
    await fetch('https://ntfy.sh/aikins-walet-7392',{
      method:'POST',
      headers:{'Title':title,'Priority':'high','Tags':'bell'},
      body:msg
    });
  }catch(e){}
}
export default async function handler(req,res){
  try{
    const body=req.body||{};
    console.log('PADO webhook:',JSON.stringify(body));
    const d=body.data||body.order||body;
    const raw=String(d.status||body.status||body.event||'').toLowerCase();
    const phone=d.phone||d.recipient||body.phone||'';
    const ref=d.reference||body.reference||d.orderId||d.order_id||'';
    const bundle=d.bundle||d.plan_name||d.offer_name||'';

    let status=null;
    if(raw.includes('deliver')||raw.includes('success')||raw.includes('complete'))status='✅ DELIVERED';
    else if(raw.includes('reject'))status='❌ REJECTED';
    else if(raw.includes('fail'))status='❌ FAILED';
    else if(raw.includes('process')||raw.includes('pending'))status='⏳ PROCESSING';

    if(status){
      const time=new Date().toLocaleTimeString('en-GB',{hour:'numeric',minute:'2-digit'});
      await notify('Order Status Update',
        `${bundle} ${phone}\nStatus: ${status}\n${time}${ref?'\nRef: '+ref:''}`);
    }
    return res.json({success:true});
  }catch(e){
    return res.json({success:true});
  }
}
