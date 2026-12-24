import { useCallback, useEffect, useRef, useState } from 'react';

const API=(import.meta as any).env.VITE_API_BASE_URL||'https://fx-socials-api.onrender.com';
const token=()=>localStorage.getItem('fxs-session')||'';
const money=(n:any)=>'₦'+Number(n||0).toLocaleString('en-NG');
async function request(path:string,body?:any){
  const r=await fetch(API+path,{method:body===undefined?'GET':'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token()},body:body===undefined?undefined:JSON.stringify(body)});
  const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||'Could not load studio');return d;
}

export default function LiveFaceStudioPage(){
  const params=new URLSearchParams(location.hash.split('?')[1]||'');
  const orderId=params.get('order')||'';
  const videoRef=useRef<HTMLVideoElement>(null),canvasRef=useRef<HTMLCanvasElement>(null),streamRef=useRef<MediaStream|null>(null),rafRef=useRef<number>(0),wsRef=useRef<WebSocket|null>(null),recordRef=useRef<MediaRecorder|null>(null),sendBusy=useRef(false),lastFrame=useRef(0);
  const [order,setOrder]=useState<any>(null),[worker,setWorker]=useState<any>(null),[devices,setDevices]=useState<MediaDeviceInfo[]>([]),[deviceId,setDeviceId]=useState(''),[running,setRunning]=useState(false),[drawer,setDrawer]=useState(true),[toolbar,setToolbar]=useState(true),[mirror,setMirror]=useState(true),[pip,setPip]=useState(true),[consent,setConsent]=useState(false),[cameraState,setCameraState]=useState('Permission pending'),[error,setError]=useState(''),[notice,setNotice]=useState('Local camera preview is ready. Connect a licensed inference worker for face reenactment.'),[target,setTarget]=useState<File|null>(null),[motion,setMotion]=useState<File|null>(null),[uploaded,setUploaded]=useState(false),[recording,setRecording]=useState(false),[fps,setFps]=useState(0),[inference,setInference]=useState(0),[rtt,setRtt]=useState(0),[dropped,setDropped]=useState(0),[resolution,setResolution]=useState('1280x720'),[frameRate,setFrameRate]=useState(30),[blend,setBlend]=useState(75),[expression,setExpression]=useState(70),[alignment,setAlignment]=useState(60),[bridge,setBridge]=useState(false);
  const [mode,setMode]=useState('Local preview');
  const [targetPreview,setTargetPreview]=useState('');

  useEffect(()=>{if(!token()){location.hash='#/account';return;}if(!orderId){setError('This studio link is missing its purchase ID. Open it from My Orders.');return;}request('/api/video-calls/orders/'+encodeURIComponent(orderId)+'/session').then(d=>{setOrder(d.order);setWorker(d);}).catch(e=>setError(e.message));},[orderId]);

  useEffect(()=>{if(!target){setTargetPreview('');return;}const url=URL.createObjectURL(target);setTargetPreview(url);return()=>URL.revokeObjectURL(url);},[target]);
  useEffect(()=>{if(!running){setToolbar(true);return;}let timer:any;const reveal=()=>{setToolbar(true);clearTimeout(timer);timer=setTimeout(()=>setToolbar(false),3000);};window.addEventListener('pointermove',reveal);timer=setTimeout(()=>setToolbar(false),3000);return()=>{clearTimeout(timer);window.removeEventListener('pointermove',reveal);};},[running]);
  useEffect(()=>{if(inference>80&&resolution==='1280x720'){setResolution('854x480');setNotice('Inference is taking longer than 80ms. Resolution stepped down to 480p to reduce latency.');}},[inference,resolution]);

  const enumerate=useCallback(async()=>{try{const d=await navigator.mediaDevices.enumerateDevices();const cams=d.filter(x=>x.kind==='videoinput');setDevices(cams);if(!deviceId&&cams[0])setDeviceId(cams[0].deviceId);}catch{}},[deviceId]);
  useEffect(()=>{void enumerate();navigator.mediaDevices?.addEventListener?.('devicechange',enumerate);return()=>navigator.mediaDevices?.removeEventListener?.('devicechange',enumerate);},[enumerate]);

  const draw=useCallback(()=>{
    const video=videoRef.current,canvas=canvasRef.current;if(!video||!canvas)return;
    const ctx=canvas.getContext('2d');if(!ctx)return;
    if(video.readyState>=2){
      if(canvas.width!==video.videoWidth||canvas.height!==video.videoHeight){canvas.width=video.videoWidth||1280;canvas.height=video.videoHeight||720;}
      ctx.save();ctx.clearRect(0,0,canvas.width,canvas.height);if(mirror){ctx.translate(canvas.width,0);ctx.scale(-1,1);}ctx.drawImage(video,0,0,canvas.width,canvas.height);ctx.restore();
    }
    rafRef.current=requestAnimationFrame(draw);
  },[mirror]);

  const stopCamera=useCallback(()=>{
    cancelAnimationFrame(rafRef.current);streamRef.current?.getTracks().forEach(t=>t.stop());streamRef.current=null;
    if(videoRef.current)videoRef.current.srcObject=null;setRunning(false);setCameraState('Camera stopped');
    if(wsRef.current){wsRef.current.close();wsRef.current=null;}setMode('Local preview');
  },[]);

  const startCamera=useCallback(async()=>{
    setError('');setCameraState('Permission pending');
    try{
      const [w,h]=resolution.split('x').map(Number);
      const stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{deviceId:deviceId?{exact:deviceId}:undefined,width:{ideal:w},height:{ideal:h},frameRate:{ideal:frameRate,max:frameRate}}});
      streamRef.current=stream;if(videoRef.current){videoRef.current.srcObject=stream;await videoRef.current.play();}
      setRunning(true);setCameraState('Connected');setNotice('Camera connected. Local preview is active; face processing is not enabled until a compatible worker is connected.');
      await enumerate();rafRef.current=requestAnimationFrame(draw);
    }catch(e:any){setCameraState(e.name==='NotAllowedError'?'Camera denied':'Error');setError(e.name==='NotAllowedError'?'Camera permission was denied. Allow camera access in your browser settings and try again.':e.message||'Could not start camera.');}
  },[deviceId,resolution,frameRate,draw,enumerate]);

  useEffect(()=>()=>{stopCamera();if(recordRef.current?.state==='recording')recordRef.current.stop();},[stopCamera]);

  const beginWorker=async()=>{
    if(!consent){setError('Please confirm that you own the target media or have the person’s explicit permission.');return;}
    if(!worker?.apiUrl||!worker?.websocketUrl){setError('GPU worker is not connected yet. You can use local camera preview while the worker is being deployed.');return;}
    try{
      const res=await fetch(worker.apiUrl+'/api/session/create',{method:'POST',headers:{Authorization:'Bearer '+worker.sessionToken,'Content-Type':'application/json'},body:JSON.stringify({order_id:orderId,consent:true})});
      const d=await res.json();if(!res.ok)throw new Error(d.detail||'Could not create worker session');
      setUploaded(Boolean(d.target_uploaded));
      if(d.target_uploaded)setNotice('Your previously uploaded target media is still attached to this order. Reopen the studio and continue without uploading it again.');
      const wsUrl=worker.websocketUrl.replace(/\/$/,'')+'/ws/session/'+encodeURIComponent(d.session_id)+'?token='+encodeURIComponent(worker.sessionToken);
      const ws=new WebSocket(wsUrl);ws.binaryType='blob';wsRef.current=ws;
      ws.onopen=()=>{setMode('WebSocket test');setCameraState('Connected');setNotice('Connected to the worker test stream. A licensed inference adapter is still required for actual face reenactment.');};
      ws.onmessage=async ev=>{if(typeof ev.data==='string'){try{const m=JSON.parse(ev.data);if(m.type==='telemetry'){setFps(Number(m.fps||0));setInference(Number(m.inference_ms||0));setRtt(Number(m.rtt_ms||0));setDropped(Number(m.dropped_frames||0));}}catch{}return;}if(ev.data instanceof Blob&&canvasRef.current){const start=performance.now();const bmp=await createImageBitmap(ev.data);const ctx=canvasRef.current.getContext('2d');if(ctx){ctx.drawImage(bmp,0,0,canvasRef.current.width,canvasRef.current.height);bmp.close();setInference(Math.round(performance.now()-start));}}};
      ws.onclose=()=>{setMode('Local preview');setCameraState(running?'Reconnecting':'Camera stopped');};ws.onerror=()=>setError('Worker connection failed. Local preview remains available.');
    }catch(e:any){setError(e.message||'Could not connect to the worker.');}
  };

  useEffect(()=>{
    if(mode!=='WebSocket test'||!running||!wsRef.current)return;
    let active=true;let timer:any;
    const send=async()=>{
      const canvas=canvasRef.current,ws=wsRef.current;if(!active||!canvas||!ws||ws.readyState!==WebSocket.OPEN)return;
      if(sendBusy.current){setDropped(x=>x+1);return;}
      sendBusy.current=true;const start=performance.now();
      try{const blob:Blob|null=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',0.75));if(blob&&ws.readyState===WebSocket.OPEN)ws.send(blob);setRtt(Math.round(performance.now()-start));setFps(x=>Math.min(30,x+1));}
      finally{sendBusy.current=false;}
    };
    timer=setInterval(()=>{void send();},100);
    return()=>{active=false;clearInterval(timer);};
  },[mode,running]);

  const upload=async(file:File,kind:'target'|'motion')=>{
    if(!consent){setError('Confirm permission for the target identity first.');return;}
    const max=kind==='target'?10*1024*1024:30*1024*1024;
    const allowed=kind==='target'?['image/jpeg','image/png','image/webp']:['video/mp4','video/webm'];
    if(!allowed.includes(file.type)||file.size>max){setError(kind==='target'?'Choose JPG, PNG or WEBP under 10MB.':'Choose MP4 or WEBM under 30MB.');return;}
    if(!worker?.apiUrl||!worker?.sessionToken){setError('The upload service is not connected yet. The selected file stays in this browser only.');return;}
    try{const form=new FormData();form.append('file',file);const r=await fetch(worker.apiUrl+'/api/target/upload?order_id='+encodeURIComponent(orderId),{method:'POST',headers:{Authorization:'Bearer '+worker.sessionToken},body:form});const d=await r.json();if(!r.ok)throw new Error(d.detail||'Upload failed');setUploaded(true);setNotice(d.message||'Target media accepted in temporary memory.');}
    catch(e:any){setError(e.message||'Target upload failed.');}
  };

  const record=()=>{
    const canvas=canvasRef.current;if(!canvas)return;
    if(recording){recordRef.current?.stop();return;}
    const stream=canvas.captureStream(frameRate);const recorder=new MediaRecorder(stream,{mimeType:MediaRecorder.isTypeSupported('video/webm;codecs=vp9')?'video/webm;codecs=vp9':'video/webm'});const chunks:BlobPart[]=[];
    recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
    recorder.onstop=()=>{const blob=new Blob(chunks,{type:'video/webm'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='liveface-studio-recording.webm';a.click();URL.revokeObjectURL(url);setRecording(false);};
    recorder.start();recordRef.current=recorder;setRecording(true);
  };
  const snapshot=()=>{const c=canvasRef.current;if(!c)return;const a=document.createElement('a');a.href=c.toDataURL('image/png');a.download='liveface-studio-snapshot.png';a.click();};
  const fullscreen=()=>{if(!document.fullscreenElement)void document.documentElement.requestFullscreen?.();else void document.exitFullscreen?.();};

  const drawerStyle:any={position:'absolute',zIndex:10,top:18,left:18,bottom:18,width:'min(370px,calc(100vw - 36px))',overflowY:'auto',background:'#111827F2',backdropFilter:'blur(18px)',border:'1px solid #FFFFFF1C',borderRadius:20,padding:18,color:'#E5E7EB',boxShadow:'0 20px 70px #0008'};
  const btn:any={border:'1px solid #FFFFFF26',borderRadius:11,padding:'9px 12px',background:'#FFFFFF12',color:'#F8FAFC',fontWeight:800,cursor:'pointer'};
  const field:any={width:'100%',marginTop:7,background:'#0B1220',border:'1px solid #334155',borderRadius:9,padding:10,color:'#E5E7EB'};
  const closeWorker=async()=>{stopCamera();location.hash='#/video-call';};

  return <main data-liveface-studio="true" style={{position:'fixed',inset:0,width:'100vw',height:'100dvh',overflow:'hidden',background:'#050914',color:'#F8FAFC',fontFamily:'Inter,system-ui,sans-serif'}}><style>{`main[data-liveface-studio]{background:#050914!important;color:#F8FAFC!important}main[data-liveface-studio] section{background:#111827!important;color:#F8FAFC!important;border-color:#334155!important}main[data-liveface-studio] h1,main[data-liveface-studio] h2,main[data-liveface-studio] h3,main[data-liveface-studio] p,main[data-liveface-studio] label{color:inherit}main[data-liveface-studio] aside{background:#111827F2!important;color:#E5E7EB!important}main[data-liveface-studio] aside p,main[data-liveface-studio] aside label{color:#CBD5E1!important}main[data-liveface-studio] aside h2,main[data-liveface-studio] aside h3{color:#F8FAFC!important}main[data-liveface-studio] aside input,main[data-liveface-studio] aside select{background:#0B1220!important;color:#E5E7EB!important;border-color:#334155!important}main[data-liveface-studio] button{color:#F8FAFC!important}`}</style>
    <video ref={videoRef} muted playsInline style={{position:'absolute',right:pip&&running?18:-500,bottom:pip&&running?18:-500,width:150,aspectRatio:'4/3',objectFit:'cover',zIndex:4,borderRadius:14,border:'1px solid #FFFFFF66',boxShadow:'0 8px 30px #0008',opacity:pip&&running?1:0,pointerEvents:'none'}}/>
    <canvas ref={canvasRef} style={{position:'absolute',inset:0,width:'100%',height:'100%',objectFit:'contain',background:'radial-gradient(ellipse at center,#17243B,#050914 75%)'}}/>
    {!running&&<div style={{position:'absolute',inset:0,display:'grid',placeContent:'center',textAlign:'center',padding:24,pointerEvents:'none'}}><div style={{fontSize:56}}>◉</div><h1 style={{fontSize:26,margin:'8px 0'}}>LiveFace Studio</h1><p style={{maxWidth:460,color:'#94A3B8',fontSize:13,lineHeight:1.6}}>Your purchase: {order?.product_name||'Loading purchase…'} · {money(order?.amount_kobo?Number(order.amount_kobo)/100:order?.package_type==='phone'?45000:150000)}<br/>Quick setup: confirm permission, upload your target media, connect the studio, then start your camera.</p></div>}
    {pip&&running&&<div style={{position:'absolute',right:18,bottom:18,zIndex:5,pointerEvents:'none',fontSize:10,background:'#0009',padding:'4px 7px',borderRadius:7}}>RAW CAMERA</div>}
    {drawer&&<aside style={drawerStyle}>
      <div style={{display:'flex',justifyContent:'space-between',alignItems:'center'}}><div><small style={{color:'#60A5FA',fontWeight:900,letterSpacing:'.12em'}}>FX SOCIALS</small><h2 style={{fontSize:20,margin:'4px 0'}}>LiveFace Studio</h2></div><button style={btn} onClick={()=>setDrawer(false)}>✕</button></div>
      <p style={{fontSize:11,color:'#94A3B8'}}>Order {order?.order_number||'Verifying purchase…'} · {order?.product_name||'LiveFace'}</p>
      <div style={{padding:11,borderRadius:12,background:'#0B1220',border:'1px solid #26364F',fontSize:11,lineHeight:1.5}}><b style={{color:'#86EFAC'}}>● {cameraState}</b><br/>{notice}</div>
      <h3 style={{fontSize:13,margin:'18px 0 8px'}}>Target identity</h3>
      <label style={{display:'flex',gap:8,alignItems:'flex-start',fontSize:11,color:'#CBD5E1',lineHeight:1.5}}><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/> I own this target media or have explicit permission from the person shown. I will not use this tool to impersonate someone or mislead others.</label>
      <label style={{display:'block',marginTop:12,fontSize:11}}>Identity photo (JPG / PNG / WEBP · max 10MB)<input style={field} type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>{const f=e.target.files?.[0];if(f){setTarget(f);void upload(f,'target');}}}/></label>
      {target&&<><p style={{fontSize:11,color:'#93C5FD'}}>{target.name} {uploaded?'· temporarily uploaded':'· selected locally'}</p>{targetPreview&&target.type.startsWith('image/')&&<img src={targetPreview} alt="Target identity preview" style={{width:'100%',maxHeight:150,objectFit:'contain',borderRadius:10,background:'#020617',marginTop:6}}/>}</>}
      <label style={{display:'block',marginTop:10,fontSize:11}}>Reference motion video (MP4 / WEBM · max 30MB)<input style={field} type="file" accept="video/mp4,video/webm" onChange={e=>{const f=e.target.files?.[0];if(f){setMotion(f);void upload(f,'motion');}}}/></label>
      {motion&&<p style={{fontSize:11,color:'#93C5FD'}}>{motion.name}</p>}
      <button style={{...btn,marginTop:9}} onClick={()=>{setTarget(null);setMotion(null);setUploaded(false);}}>Clear selected media</button>
      <h3 style={{fontSize:13,margin:'20px 0 8px'}}>Camera controls</h3>
      <label style={{fontSize:11}}>Camera device<select style={field} value={deviceId} onChange={e=>setDeviceId(e.target.value)}>{devices.map(d=><option key={d.deviceId} value={d.deviceId}>{d.label||'Camera'}</option>)}</select></label>
      <div style={{display:'flex',gap:8,marginTop:10}}><button style={btn} onClick={running?stopCamera:startCamera}>{running?'Stop camera':'Start camera'}</button><button style={btn} onClick={()=>setMirror(!mirror)}>Mirror: {mirror?'On':'Off'}</button></div>
      <label style={{display:'block',fontSize:11,marginTop:12}}>Resolution<select style={field} value={resolution} onChange={e=>setResolution(e.target.value)}><option>1280x720</option><option>854x480</option><option>1920x1080</option></select></label>
      <label style={{display:'block',fontSize:11,marginTop:10}}>Frame rate<select style={field} value={frameRate} onChange={e=>setFrameRate(Number(e.target.value))}><option value={24}>24 FPS</option><option value={30}>30 FPS</option></select></label>
      {[['Blend strength',blend,setBlend],['Expression transfer',expression,setExpression],['Jaw / eye alignment',alignment,setAlignment]].map(([name,value,setter]:any)=><label key={name} style={{display:'block',fontSize:11,marginTop:12}}>{name}: {value}%<input type="range" min="0" max="100" value={value} onChange={e=>setter(Number(e.target.value))} style={{width:'100%'}}/></label>)}
      <h3 style={{fontSize:13,margin:'20px 0 8px'}}>Session tools</h3>
      <div style={{display:'flex',gap:8,flexWrap:'wrap'}}><button style={btn} onClick={record}>{recording?'Stop recording':'● Record'}</button><button style={btn} onClick={snapshot}>Snapshot</button><button style={btn} onClick={fullscreen}>Fullscreen</button><button style={btn} onClick={()=>setPip(!pip)}>Raw preview: {pip?'On':'Off'}</button></div>
      <button style={{...btn,marginTop:12,width:'100%',background:'#1746A2'}} onClick={beginWorker}>Resume / connect studio</button>
      <button style={{...btn,marginTop:8,width:'100%'}} onClick={()=>setBridge(true)}>Virtual camera / App Bridge info</button>
      <button style={{...btn,marginTop:8,width:'100%',borderColor:'#7F1D1D',color:'#FCA5A5'}} onClick={closeWorker}>Return to Video Calls (keep my setup)</button>
    </aside>}
    {!drawer&&<button style={{...btn,position:'absolute',top:18,left:18}} onClick={()=>setDrawer(true)}>☰ Studio controls</button>}
    <div style={{position:'absolute',top:18,right:18,display:'flex',gap:8,alignItems:'center'}}><span style={{background:'#111827CC',border:'1px solid #FFFFFF22',borderRadius:10,padding:'8px 10px',fontSize:10,color:'#A7F3D0'}}>FPS {fps} · INF {inference}ms · RTT {rtt}ms · DROP {dropped}</span><button style={btn} onClick={()=>setToolbar(!toolbar)}>{toolbar?'Hide':'Show'} controls</button></div>
    {toolbar&&<div style={{position:'absolute',bottom:18,left:'50%',transform:'translateX(-50%)',display:'flex',gap:8,padding:9,borderRadius:16,background:'#111827CC',backdropFilter:'blur(16px)',border:'1px solid #FFFFFF22'}}><button style={btn} onClick={running?stopCamera:startCamera}>{running?'Stop':'Start camera'}</button><button style={btn} onClick={()=>setDrawer(!drawer)}>Settings</button><button style={btn} onClick={fullscreen}>⛶</button></div>}
    {error&&<div style={{position:'absolute',left:'50%',bottom:85,transform:'translateX(-50%)',maxWidth:'min(560px,90vw)',padding:12,borderRadius:12,background:'#7F1D1D',color:'#FEE2E2',fontSize:12}}>{error}<button onClick={()=>setError('')} style={{marginLeft:12,...btn}}>Dismiss</button></div>}
    {bridge&&<div style={{position:'absolute',inset:0,zIndex:30,background:'#020617CC',display:'grid',placeItems:'center',padding:18}}><section style={{maxWidth:520,padding:24,borderRadius:18,background:'#111827',border:'1px solid #334155'}}><h2 style={{marginTop:0}}>Virtual Camera / App Bridge</h2><p style={{fontSize:13,lineHeight:1.7,color:'#CBD5E1'}}>Web browsers cannot directly inject video into or take control of native WhatsApp, Telegram, Instagram or Facebook apps. LiveFace Studio supports browser-based WebRTC room links. For native apps, use a legitimate OS-level virtual camera or supported desktop camera-routing tool where available. This studio never creates fake app permission prompts or bypasses app security.</p><button style={btn} onClick={()=>setBridge(false)}>I understand</button></section></div>}
  </main>;
}
