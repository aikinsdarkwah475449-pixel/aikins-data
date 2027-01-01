import admin from 'firebase-admin';
import crypto from 'crypto';

async function notify(title,msg){
  try{
    await fetch('https://ntfy.sh/aikins-walet-7392',{
      method:'POST',
      headers:{'Title':title,'Priority':'high','Tags':'bell'},
      body:msg
    });
  }catch(e){}
}

function getDb(){
  if(!admin.apps.length){
    const raw=process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
    if(!raw)throw new Error('FIREBASE_SERVICE_ACCOUNT_JSON missing in Vercel');
    admin.initializeApp({
      credential:admin.credential.cert(JSON.parse(raw))
    });
  }
  return admin.firestore();
}

export const config={api:{bodyParser:false}};

async function readRaw(req){
  const chunks=[];
  for await(const chunk of req)chunks.push(chunk);
  return Buffer.concat(chunks).toString('utf8');
}

export default async function handler(req,res){
  if(req.method!=='POST')return res.json({success:true,message:'webhook alive'});
  try{
    const rawBody=await readRaw(req);
    const secret=process.env.PADO_WEBHOOK_SECRET;
    const signature=req.headers['x-pado-signature']||req.headers['x-signature']||'';
    if(secret&&signature){
      const parts={};
      String(signature).split(',').forEach(p=>{
        const i=p.indexOf('=');
        if(i>0)parts[p.slice(0,i).trim()]=p.slice(i+1).trim();
      });
      if(parts.t&&parts.v1){
        const expected=crypto.createHmac('sha256',secret).update(parts.t+'.'+rawBody).digest('hex');
        if(expected!==parts.v1)console.log('PADO webhook signature mismatch');
      }
    }
    const body=JSON.parse(rawBody||'{}');
    console.log('PADO webhook:',JSON.stringify(body));
    const d=body.data||body.order||body;
    const rawStatus=String(d.status||body.status||'').toLowerCase();
    const orderId=d.orderId||d.order_id||d.id||body.orderId||'';
    const reference=d.reference||body.reference||'';
    const phone=d.phone||body.phone||'';

    let status=null;
    if(rawStatus.includes('complete')||rawStatus.includes('deliver')||rawStatus.includes('success'))status='DELIVERED';
    else if(rawStatus.includes('reject'))status='REJECTED';
    else if(rawStatus.includes('fail'))status='FAILED';
    else if(rawStatus.includes('process')||rawStatus.includes('pending'))status='PROCESSING';
    if(!status)return res.json({success:true,message:'webhook alive',skipped:true});

    const db=getDb();
    const found=new Map();
    if(reference){
      const snap=await db.collectionGroup('orders').where('reference','==',reference).get();
      snap.forEach(doc=>found.set(doc.ref.path,doc));
    }
    if(orderId){
      const snap=await db.collectionGroup('orders').where('pado_order_id','==',orderId).get();
      snap.forEach(doc=>found.set(doc.ref.path,doc));
    }
    for(const doc of found.values()){
      await doc.ref.update({status:status,pado_order_id:orderId||doc.data().pado_order_id||null});
    }
    const icon=status==='DELIVERED'?'✅':status==='PROCESSING'?'⏳':'❌';
    const time=new Date().toLocaleTimeString('en-GB',{timeZone:'Africa/Accra',hour:'numeric',minute:'2-digit'});
    await notify('Order Status Update',`${phone}\nStatus: ${icon} ${status}\n${time}${reference?'\nRef: '+reference:''}`);
    return res.json({success:true,updated:found.size,status:status});
  }catch(e){
    console.log('PADO webhook error',e.message);
    return res.json({success:true,error:e.message});
  }
}
