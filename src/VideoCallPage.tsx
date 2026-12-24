import { useEffect, useState } from 'react';

const API=(import.meta as any).env.VITE_API_BASE_URL||'https://fx-socials-api.onrender.com';
const token=()=>localStorage.getItem('fxs-session')||'';
const money=(n:any)=>'₦'+Number(n||0).toLocaleString('en-NG');
async function api(path:string,method='GET',body?:any){
  const r=await fetch(API+path,{method,headers:{'Content-Type':'application/json',...(token()?{Authorization:'Bearer '+token()}:{})},body:body===undefined?undefined:JSON.stringify(body)});
  const d=await r.json().catch(()=>({}));
  if(!r.ok)throw new Error(d.error||'Request failed');
  return d;
}

export default function VideoCallPage(){
  const [selected,setSelected]=useState('phone');
  const [orders,setOrders]=useState<any[]>([]);
  const [wallet,setWallet]=useState(0);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [showOrders,setShowOrders]=useState(true);
  const prices:any={phone:45000,system:150000};
  const load=async()=>{
    if(!token())return;
    try{
      const [w,o]=await Promise.all([api('/api/me/wallet','POST',{sessionToken:token()}),api('/api/video-calls/orders')]);
      setWallet(Number(w.wallet?.balance||0));setOrders(o.orders||[]);
    }catch(e:any){setError(e.message||'Could not load your account.');}
  };
  useEffect(()=>{if(!token()){location.hash='#/account';return;}void load();},[]);
  const purchase=async()=>{
    if(!token()){location.hash='#/account';return;}
    setBusy(true);setError('');
    try{
      const d=await api('/api/video-calls/orders','POST',{packageType:selected});
      setWallet(Number(d.wallet?.balance??(wallet-prices[selected])));
      setOrders(old=>[d.order,...old]);
      // The Studio opens only after the backend confirms the wallet debit and commits the paid order.
      location.hash=d.studioUrl||('#/liveface?order='+encodeURIComponent(d.order.id));
    }catch(e:any){setError(e.message||'Purchase could not be completed. Your wallet has not been charged.');await load();}
    finally{setBusy(false);}
  };
  return <main style={{maxWidth:920,margin:'0 auto',padding:'22px 16px 70px',color:'#18345F'}}>
    <button onClick={()=>location.hash='#/dashboard'} style={{border:0,background:'transparent',color:'#3979E8',fontWeight:800,padding:0}}>← Dashboard</button>
    <section style={{marginTop:14,padding:24,borderRadius:22,background:'linear-gradient(135deg,#142B55,#245FE5 65%,#65BCEB)',color:'#fff',position:'relative',overflow:'hidden'}}>
      <div style={{fontSize:11,fontWeight:900,letterSpacing:'.14em',opacity:.85}}>FX SOCIALS · LIVEFACE STUDIO</div>
      <h1 style={{fontSize:32,lineHeight:1.1,margin:'10px 0 8px',color:'#fff'}}>Video Call Studio</h1>
      <p style={{fontSize:14,lineHeight:1.6,maxWidth:520,margin:0,color:'#EAF3FF'}}>Choose your device package. Pay securely from your FSocial balance and open your personal LiveFace Studio immediately.</p>
      <div style={{marginTop:20,padding:'12px 14px',borderRadius:14,background:'#FFFFFF20',display:'inline-flex',gap:9,alignItems:'center'}}><span>💳</span><span style={{fontSize:12}}>FSocial balance</span><b style={{fontSize:17}}>{money(wallet)}</b></div>
      <div style={{position:'absolute',right:18,bottom:0,fontSize:82,opacity:.2}}>🎥</div>
    </section>
    <section style={{marginTop:20}}>
      <h2 style={{fontSize:20,margin:'0 0 5px'}}>Choose your package</h2>
      <p style={{fontSize:13,color:'#8290A5',margin:'0 0 13px'}}>One-time purchase. Your studio access is linked to your FX Socials account.</p>
      <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(230px,1fr))',gap:12}}>
        {[{id:'phone',icon:'📱',name:'Phone',desc:'For supported mobile browsers',price:45000},{id:'system',icon:'💻',name:'System',desc:'For laptop and desktop browsers',price:150000}].map(p=><button key={p.id} onClick={()=>setSelected(p.id)} style={{textAlign:'left',padding:19,borderRadius:18,border:selected===p.id?'2px solid #3979E8':'1px solid #DCE6F5',background:selected===p.id?'#EFF6FF':'#fff',color:'#18345F',boxShadow:selected===p.id?'0 8px 24px #3979E81A':'none'}}>
          <div style={{display:'flex',justifyContent:'space-between',alignItems:'center'}}><span style={{fontSize:32}}>{p.icon}</span><span style={{fontSize:10,fontWeight:900,color:selected===p.id?'#3979E8':'#8290A5'}}>{selected===p.id?'SELECTED':'SELECT'}</span></div>
          <h3 style={{fontSize:19,margin:'12px 0 4px'}}>{p.name}</h3><p style={{fontSize:12,color:'#8290A5',margin:'0 0 14px'}}>{p.desc}</p>
          <strong style={{fontSize:25}}>{money(p.price)}</strong>
        </button>)}
      </div>
    </section>
    <section style={{marginTop:14,padding:19,borderRadius:18,border:'1px solid #DCE6F5',background:'#fff'}}>
      <div style={{display:'flex',justifyContent:'space-between',gap:10,alignItems:'center',flexWrap:'wrap'}}><div><small style={{color:'#8290A5',fontWeight:800}}>YOU ARE BUYING</small><h3 style={{margin:'4px 0',fontSize:18}}>{selected==='phone'?'LiveFace Studio — Phone':'LiveFace Studio — System'}</h3></div><strong style={{fontSize:24,color:'#245FE5'}}>{money(prices[selected])}</strong></div>
      <p style={{fontSize:12,color:'#8290A5',lineHeight:1.55}}>The amount is deducted from your FSocial balance only after the server confirms sufficient funds. If your balance is too low, no order will be created and nothing will be deducted.</p>
      {error&&<p role="alert" style={{padding:12,borderRadius:10,background:'#FFF1F1',color:'#B42318',fontSize:13}}>{error}</p>}
      <button disabled={busy} onClick={purchase} style={{width:'100%',border:0,borderRadius:13,padding:15,background:busy?'#9DB8EA':'#245FE5',color:'#fff',fontWeight:900,fontSize:14}}>{busy?'Checking balance and purchasing…':'Pay '+money(prices[selected])+' and open LiveFace Studio →'}</button>
      <button onClick={()=>location.hash='#/wallet'} style={{width:'100%',marginTop:9,border:'1px solid #DCE6F5',borderRadius:12,padding:12,background:'#F7FAFF',color:'#3979E8',fontWeight:800}}>＋ Fund my FSocial balance</button>
    </section>
    <section style={{marginTop:18,padding:19,borderRadius:18,border:'1px solid #DCE6F5',background:'#fff'}}>
      <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:10}}><div><h2 style={{fontSize:19,margin:0}}>My LiveFace purchases</h2><p style={{fontSize:12,color:'#8290A5',margin:'5px 0 0'}}>Reopen any studio you have purchased.</p></div><button onClick={()=>{setShowOrders(!showOrders);void load();}} style={{border:'1px solid #DCE6F5',borderRadius:10,padding:'9px 12px',background:'#F6F9FF',color:'#3979E8',fontWeight:800}}>{showOrders?'Hide':'Show'} ({orders.length})</button></div>
      {showOrders&&<div style={{marginTop:12}}>{orders.length?orders.map(o=><div key={o.id} style={{padding:'13px 0',borderTop:'1px solid #EEF2F7',display:'flex',justifyContent:'space-between',alignItems:'center',gap:12,flexWrap:'wrap'}}>
        <div style={{display:'grid',gap:4}}><b>{o.product_name||'LiveFace Studio — '+o.package_type}</b><span style={{fontSize:11,color:'#8290A5'}}>Order {o.order_number} · {new Date(o.created_at).toLocaleDateString()}</span><span style={{fontSize:12,color:'#0F9D72',fontWeight:900}}>PAID · STUDIO ACCESS</span></div>
        <div style={{display:'grid',gap:7,justifyItems:'end'}}><b>{money(o.amount)}</b><button onClick={()=>location.hash=o.studioUrl||('#/liveface?order='+encodeURIComponent(o.id))} style={{border:0,borderRadius:10,padding:'10px 13px',background:'#245FE5',color:'#fff',fontWeight:900}}>Open Studio →</button></div>
      </div>):<p style={{fontSize:13,color:'#8290A5',marginTop:15}}>Your paid LiveFace purchases will appear here.</p>}</div>}
    </section>
  </main>;
}
