import { Component, StrictMode, type ErrorInfo, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import AppFixed from './AppFixed';
import './index.css';
import './services-auth-fix';
import './wallet-fix';
import './api-retry-fix';
import './admin-refund-controls';
import './payment-fix';
import './admin-access';
import './dashboard-polish';
import './customer-ui';

class AppErrorBoundary extends Component<{children:ReactNode},{error:string}> {
  state={error:''};
  static getDerivedStateFromError(error:Error){return {error:error?.message||'An unexpected application error occurred.'};}
  componentDidCatch(error:Error,info:ErrorInfo){console.error('[FX Socials] React render error:',error,info);}
  render(){if(this.state.error)return <main style={{minHeight:'100vh',padding:24,display:'grid',placeContent:'center',background:'#F7FAFF',color:'#334155',fontFamily:'system-ui,sans-serif'}}><section style={{maxWidth:520,padding:24,border:'1px solid #E6EAF2',borderRadius:18,background:'#fff'}}><h1>FX Socials could not load this screen</h1><p style={{lineHeight:1.6}}>A page error stopped the app from rendering. Refresh the page. If it continues, send support this error:</p><pre style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere',padding:12,borderRadius:10,background:'#F1F5F9'}}>{this.state.error}</pre><button onClick={()=>location.reload()} style={{padding:'12px 16px',border:0,borderRadius:10,background:'#3979E8',color:'#fff',fontWeight:800}}>Refresh FX Socials</button></section></main>;return this.props.children;}
}

const root = createRoot(document.getElementById('root')!);
root.render(<StrictMode><AppErrorBoundary><AppFixed /></AppErrorBoundary></StrictMode>);
