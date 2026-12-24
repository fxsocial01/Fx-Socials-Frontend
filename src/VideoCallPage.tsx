import { useEffect, useState } from 'react';

const API=(import.meta as any).env.VITE_API_BASE_URL||'https://fx-socials-api.onrender.com';
const token=()=>localStorage.getItem('fxs-session')||'';
const money=(n:any)=>`₦${Number(n||0).toLocaleString('en-NG')}`;
const statusLabel=(s:string)=>({pending:'Awaiting admin',processing:'Being processed',completed:'Completed',cancelled:'Cancelled'} as any)[s]||s;
const statusColor=(s:string)=>s==='completed'?'#0F9D72':s==='cancelled'?'#C24141':s==='processing'?'#3979E8':'#B7791F';

async function api(path:string,method='GET',body?:any){
  const r=await fetch(API+path,{method,headers:{'Content-Type':'application/json',...(token()?{Authorization:`Bearer ${token()}`}:{})},body:body===undefined?undefined:JSON.stringify(body)});
  const d=await r.json().catch(()=>({}));
  if(!r.ok)throw new Error(d.error||'Request failed');
  return d;
}

export default function VideoCallPage(){
  const [selected,setSelected]=useState('phone');
  const [orders,setOrders]=useState<any[]>([]);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  const [error,setError]=useState('');
  const [showOrders,setShowOrders]=useState(false);
  const prices:any={phone:45000,system:150000};
  const load=async()=>{if(!token())return;try{const d=await api('/api/video-calls/orders');setOrders(d.orders||[]);}catch(e:any){setError(e.message||'Could not load orders.');}};
  useEffect(()=>{if(!token()){location.hash='#/account';return;}void load();},[]);
  const submit=async()=>{
    if(!token()){location.hash='#/account';return;}
    setBusy(true);setError('');setMessage('');
    try{const d=await api('/api/video-calls/orders','POST',{packageType:selected});setMessage(d.message||'Your request has been sent to the admin.');setOrders((old)=>[d.order,...old]);setShowOrders(true);}
    catch(e:any){setError(e.message||'Could not submit your request.');}
    finally{setBusy(false);}
  };
  return <main style={{maxWidth:900,margin:'0 auto',padding:'22px 16px 70px',color:'#18345F'}}>
    <button onClick={()=>location.hash='#/dashboard'} style={{border:0,background:'transparent',color:'#3979E8',fontWeight:800,padding:0}}>← Dashboard</button>
    <section style={{marginTop:14,padding:22,borderRadius:22,background:'linear-gradient(135deg,#173B83,#3979E8 62%,#63B6E8)',color:'#fff',position:'relative',overflow:'hidden'}}>
      <div style={{fontSize:12,fontWeight:900,letterSpacing:'.13em',opacity:.85}}>FX SOCIALS · PREMIUM SERVICE</div>
      <h1 style={{fontSize:30,lineHeight:1.1,margin:'10px 0 8px',color:'#fff'}}>Video Call</h1>
      <p style={{fontSize:14,lineHeight:1.6,maxWidth:510,margin:0,color:'#EAF3FF'}}>Choose the package you need. Your request goes straight to our admin team, who will review it and arrange your service.</p>
      <div style={{position:'absolute',right:20,bottom:4,fontSize:72,opacity:.25}}>📹</div>
    </section>
    <section style={{marginTop:18}}>
      <h2 style={{fontSize:20,margin:'0 0 5px'}}>Choose your package</h2>
      <p style={{fontSize:13,color:'#8290A5',margin:'0 0 13px'}}>Select one option to see its price and submit your request.</p>
      <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(220px,1fr))',gap:12}}>
        {[{id:'phone',icon:'📱',name:'Phone',desc:'Video Call service for phone',price:45000},{id:'system',icon:'💻',name:'System',desc:'Video Call service for computer / system',price:150000}].map(p=><button key={p.id} onClick={()=>setSelected(p.id)} style={{textAlign:'left',padding:18,borderRadius:18,border:selected===p.id?'2px solid #3979E8':'1px solid #DCE6F5',background:selected===p.id?'#EFF6FF':'#fff',color:'#18345F',boxShadow:selected===p.id?'0 8px 24px #3979E81A':'none'}}>
          <div style={{display:'flex',justifyContent:'space-between',alignItems:'center'}}><span style={{fontSize:32}}>{p.icon}</span><span style={{fontSize:11,fontWeight:900,color:selected===p.id?'#3979E8':'#8290A5'}}>{selected===p.id?'SELECTED':'SELECT'}</span></div>
          <h3 style={{fontSize:19,margin:'12px 0 4px'}}>{p.name}</h3><p style={{fontSize:12,color:'#8290A5',margin:'0 0 14px'}}>{p.desc}</p>
          <strong style={{fontSize:24}}>{money(p.price)}</strong>
        </button>)}
      </div>
    </section>
    <section style={{marginTop:14,padding:18,borderRadius:18,border:'1px solid #DCE6F5',background:'#fff'}}>
      <div style={{display:'flex',justifyContent:'space-between',gap:10,alignItems:'center',flexWrap:'wrap'}}><div><small style={{color:'#8290A5',fontWeight:800}}>YOUR SELECTION</small><h3 style={{margin:'4px 0',fontSize:18}}>{selected==='phone'?'Video Call — Phone':'Video Call — System'}</h3></div><strong style={{fontSize:23,color:'#245FE5'}}>{money(prices[selected])}</strong></div>
      <p style={{fontSize:12,color:'#8290A5',lineHeight:1.55}}>Submitting creates an order request for admin review. It does not automatically charge your wallet. The admin will update your order when processing or fulfilment begins.</p>
      {error&&<p style={{padding:11,borderRadius:10,background:'#FFF1F1',color:'#B42318',fontSize:13}}>{error}</p>}
      {message&&<p style={{padding:11,borderRadius:10,background:'#ECFDF5',color:'#087A55',fontSize:13}}>{message}</p>}
      <button disabled={busy} onClick={submit} style={{width:'100%',border:0,borderRadius:13,padding:14,background:busy?'#9DB8EA':'#245FE5',color:'#fff',fontWeight:900,fontSize:14}}>{busy?'Submitting request…':'Request this Video Call package →'}</button>
    </section>
    <section style={{marginTop:18,padding:18,borderRadius:18,border:'1px solid #DCE6F5',background:'#fff'}}>
      <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:10}}><div><h2 style={{fontSize:19,margin:0}}>My Video Call orders</h2><p style={{fontSize:12,color:'#8290A5',margin:'5px 0 0'}}>Your requests and fulfilment updates.</p></div><button onClick={()=>{setShowOrders(!showOrders);void load();}} style={{border:'1px solid #DCE6F5',borderRadius:10,padding:'9px 12px',background:'#F6F9FF',color:'#3979E8',fontWeight:800}}>{showOrders?'Hide':'View orders'} ({orders.length})</button></div>
      {showOrders&&<div style={{marginTop:12}}>{orders.length?orders.map(o=><div key={o.id} style={{padding:'13px 0',borderTop:'1px solid #EEF2F7',display:'grid',gap:5}}>
        <div style={{display:'flex',justifyContent:'space-between',gap:8,flexWrap:'wrap'}}><b>{o.product_name|| (o.package_type==='phone'?'Video Call — Phone':'Video Call — System')}</b><b>{money(o.amount)}</b></div>
        <span style={{fontSize:11,color:'#8290A5'}}>Order {o.order_number} · {new Date(o.created_at).toLocaleString()}</span>
        <span style={{fontSize:12,fontWeight:900,color:statusColor(o.status)}}>{statusLabel(o.status)}</span>
        {o.fulfillment&&<p style={{fontSize:12,color:'#52647D',margin:'3px 0 0'}}>Admin update: {o.fulfillment}</p>}
      </div>):<p style={{fontSize:13,color:'#8290A5',marginTop:15}}>You haven't submitted a Video Call request yet.</p>}</div>}
    </section>
  </main>;
}
