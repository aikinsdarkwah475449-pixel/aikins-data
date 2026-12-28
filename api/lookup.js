async function notify(msg){
  try{
    await fetch('https://ntfy.sh/aikins-walet-7392',{
      method:'POST',
      headers:{'Title':'Aikins Data Wallet','Priority':'high','Tags':'warning'},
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
export default async function handler(req,res){
  try{
    const PADO_KEY=process.env.PADODATA_KEY||process.env.PADO_API_KEY||'';
    if(!PADO_KEY)return res.json({success:false,message:'PADODATA_KEY missing'});
    const BASE='https://api.padodatagh.online/api/v1';
    const headers={'Content-Type':'application/json',Authorization:`Bearer ${PADO_KEY}`};

    if(req.query.test){
      await notify('✅ Test alert: ntfy don connect to Aikins Data!');
      return res.json({success:true,message:'Test alert sent'});
    }

    if(req.query.wallet){
      for(const path of ['/wallet/balance','/wallet','/balance','/account/balance']){
        const r=await fetch(BASE+path,{headers});
        const j=await r.json().catch(()=>({}));
        if(r.ok&&j.success!==false){
          const bal=findBalance(j);
          if(bal!==null&&bal<20)await notify(`⚠️ Pado wallet low: GH₵${bal}. Top up now!`);
          return res.json({success:true,balance:bal,wallet:j});
        }
      }
      return res.json({success:false,message:'Wallet endpoint not found'});
    }

    const phone=req.body?.phone||req.query.phone;
    let network=String(req.body?.network||req.query.network||'mtn').toLowerCase();
    if(network.includes('telecel'))network='telecel';
    else if(network.includes('at')||network.includes('airtel'))network='at';
    else network='mtn';
    if(!phone)return res.json({success:false,message:'Missing phone'});

    const r=await fetch(`${BASE}/name-lookup`,{method:'POST',headers,body:JSON.stringify({phone,network})});
    const j=await r.json().catch(()=>({}));
    const d=j.data||j;
    const name=d.account_name||d.name||d.recipient_name||'';
    return res.json({success:!!name,name,verified:name?true:null,raw:j});
  }catch(e){
    return res.json({success:false,message:e.message});
  }
}
