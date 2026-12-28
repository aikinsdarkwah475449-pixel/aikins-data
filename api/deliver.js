async function notify(title,msg){
  try{
    await fetch('https://ntfy.sh/aikins-walet-7392',{
      method:'POST',
      headers:{'Title':title,'Priority':'high','Tags':'bell'},
      body:msg
    });
  }catch(e){}
}
function findBalance(obj){
  if(!obj||typeof obj!=='object')return null;
  for(const k of ['balance','wallet_balance','amount','credit','wallet']){
    if(typeof obj[k]==='number')return obj[k];
    if(typeof obj[k]==='string'&&!isNaN(parseFloat(obj[k])))return parseFloat(obj[k]);
  }
  for(const v of Object.values(obj)){
    const b=findBalance(v);
    if(b!==null)return b;
  }
  return null;
}
async function checkWalletLow(BASE,headers){
  try{
    for(const path of ['/wallet/balance','/wallet','/balance','/account/balance']){
      const r=await fetch(BASE+path,{headers});
      const j=await r.json().catch(()=>({}));
      if(r.ok&&j.success!==false){
        const bal=findBalance(j);
        if(bal!==null&&bal<20)await notify('Wallet Low',`⚠️ Pado wallet low: GH₵${bal}. Top up now!`);
        return;
      }
    }
  }catch(e){}
}

export default async function handler(req,res){
  if(req.method!=='POST')return res.status(405).json({success:false,message:'Method not allowed'});
  try{
    const {phone,bundle,bundle_name,network,amount,reference,skipVerify,name}=req.body||{};
    if(!phone||!bundle)return res.json({success:false,message:'Missing phone or bundle'});

    const time=new Date().toLocaleString('en-GB',{timeZone:'Africa/Accra',day:'2-digit',month:'short',year:'numeric',hour:'numeric',minute:'2-digit'});
    const label=`👤 ${name||'Customer'}\n📱 ${phone}\n📶 ${bundle_name||bundle} ${(network||'MTN').toUpperCase()}\n💰 GH₵${amount||'-'}\n🧾 ${reference||'-'}\n🕐 ${time}`;

    const isTrusted=skipVerify===true||req.headers['x-internal-trusted']==='yes';
    if(!isTrusted){
      const secret=process.env.PAYSTACK_SECRET_KEY;
      if(!secret)return res.json({success:false,message:'PAYSTACK_SECRET_KEY missing'});
      const v=await fetch(`https://api.paystack.co/transaction/verify/${reference}`,{headers:{Authorization:`Bearer ${secret}`}});
      const vj=await v.json();
      if(!vj?.data||vj.data.status!=='success'){
        await notify('New Order',`🛒 New Order\n${label}\n📦 Status: ❌ FAILED\nPayment not verified`);
        return res.json({success:false,message:'Payment not verified'});
      }
    }

    const PADO_KEY=process.env.PADODATA_KEY||process.env.PADO_API_KEY||'';
    if(!PADO_KEY)return res.json({success:false,message:'PADODATA_KEY missing in Vercel'});
    const BASE='https://api.padodatagh.online/api/v1';
    const headers={'Content-Type':'application/json',Authorization:`Bearer ${PADO_KEY}`};
    const net=(network||'MTN').toLowerCase();
    const netPath=net.includes('telecel')?'telecel':net.includes('at')||net.includes('airtel')?'at':'mtn';
    const ref=reference||`ADB-${Date.now()}`;
    const webhookUrl=`https://${req.headers.host}/api/pado-webhook`;
    let pr,pj;

    if(netPath==='mtn'){
      const text=`${bundle_name||''} ${bundle||''}`;
      const m=text.match(/(\d+(?:\.\d+)?)\s*GB/i);
      const volume=m?Number(m[1]):null;
      if(!volume){
        await notify('New Order',`🛒 New Order\n${label}\n📦 Status: ❌ FAILED\nCannot find GB volume`);
        return res.json({success:false,message:`Cannot find GB volume from ${bundle}`});
      }
      pr=await fetch(`${BASE}/order`,{
        method:'POST',headers,
        body:JSON.stringify({offer_slug:'mtn_express_data',volume,phone,reference:ref,webhookUrl})
      });
      pj=await pr.json().catch(()=>({}));
      console.log('PADO EXPRESS result:',pj);
    }else{
      let plan_id=bundle;
      if(!bundle.includes('-')){
        const off=await fetch(`${BASE}/offers`,{headers:{Authorization:`Bearer ${PADO_KEY}`}});
        const oj=await off.json().catch(()=>({}));
        const list=oj.data||oj.offers||oj||[];
        const arr=Array.isArray(list)?list:[];
        const want=(bundle_name||bundle).toLowerCase().replace('_',' ');
        const found=arr.find(o=>(o.name||'').toLowerCase().includes(want)&&(o.network||'').toLowerCase().includes(netPath))||arr.find(o=>(o.name||'').toLowerCase().includes(want));
        if(found)plan_id=found.plan_id||found.id;
        if(!plan_id||plan_id===bundle){
          await notify('New Order',`🛒 New Order\n${label}\n📦 Status: ❌ REJECTED\nPADO plan not found for ${bundle}`);
          return res.json({success:false,message:`PADO plan not found for ${bundle}`});
        }
      }
      pr=await fetch(`${BASE}/order`,{
        method:'POST',headers,
        body:JSON.stringify({phone,plan_id,reference:ref,webhookUrl})
      });
      pj=await pr.json().catch(()=>({}));
      console.log('PADO result:',pj);
    }

    if(pj.success===false){
      await notify('New Order',`🛒 New Order\n${label}\n📦 Status: ❌ REJECTED\n${pj.message||''}`);
      await checkWalletLow(BASE,headers);
      return res.json({success:false,message:pj.message||'PADO rejected',status:'REJECTED',pado:pj});
    }

    const d=pj.data||pj.order||pj;
    const raw=String(d.status||pj.status||'processing').toLowerCase();
    const status=raw.includes('deliver')||raw.includes('success')||raw.includes('complete')?'DELIVERED'
      :raw.includes('reject')?'REJECTED'
      :raw.includes('fail')?'FAILED':'PROCESSING';
    const icon=status==='DELIVERED'?'✅':status==='PROCESSING'?'⏳':'❌';
    const orderId=d.orderId||d.order_id||d.id||pj.orderId||pj.order_id||pj.id||ref;

    await notify('New Order',`🛒 New Order\n${label}\n📦 Status: ${icon} ${status}\n🆔 Order ID: ${orderId}`);
    await checkWalletLow(BASE,headers);

    return res.json({
      success:true,message:status,status,
      pado_order_id:orderId,
      reference:ref,pado:pj
    });
  }catch(e){
    console.log('Deliver error',e.message);
    return res.json({success:false,message:e.message,status:'PROCESSING'});
  }
}
