'use client';
import {useEffect,useState} from 'react';
import {BellRing} from 'lucide-react';
import {api,post} from './store';
// O pedido fica guardado no navegador para o service worker (public/sw.js) saber qual consultar.
async function remember(token:string,status:string){
 const cache=await caches.open('alemao-pedidos'),hit=await cache.match('/__pedidos');const list=(hit?await hit.json():[]) as {token:string;status:string}[];
 await cache.put('/__pedidos',new Response(JSON.stringify([...list.filter(i=>i.token!==token),{token,status}].slice(-5)),{headers:{'Content-Type':'application/json'}}));
}
const toBytes=(key:string)=>Uint8Array.from(atob(key.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
export function OrderAlerts({token,status}:{token:string;status:string}){
 const [state,setState]=useState<'checking'|'off'|'on'|'blocked'|'ios'|'none'>('checking'),[busy,setBusy]=useState(false),[error,setError]=useState('');
 useEffect(()=>{
  const supported='serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window;
  if(!supported){setState(/iphone|ipad/i.test(navigator.userAgent)?'ios':'none');return;}
  if(Notification.permission==='denied'){setState('blocked');return;}
  setState(localStorage.getItem('alemao-avisos')===token&&Notification.permission==='granted'?'on':'off');
 },[token]);
 async function enable(){
  setBusy(true);setError('');
  try{
   if(await Notification.requestPermission()!=='granted'){setState(Notification.permission==='denied'?'blocked':'off');return;}
   await navigator.serviceWorker.register('/sw.js');const ready=await navigator.serviceWorker.ready;
   const {key}=await api<{key:string}>('push/key');
   const subscription=await ready.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:toBytes(key)});
   await remember(token,status);await post(`order/${token}/push`,{endpoint:subscription.endpoint});
   localStorage.setItem('alemao-avisos',token);setState('on');
  }catch{setError('Não deu para ligar os avisos neste navegador. Esta página continua atualizando sozinha.');}finally{setBusy(false);}
 }
 if(state==='checking'||state==='none'||['completed','cancelled'].includes(status))return null;
 return <div className="order-alerts"><BellRing size={22}/><div>{state==='on'?<p><strong>Avisos ligados.</strong> Você recebe uma notificação quando o pedido mudar de etapa, mesmo com a tela apagada.</p>:state==='blocked'?<p><strong>As notificações estão bloqueadas.</strong> Libere nas configurações do navegador ou acompanhe por esta página.</p>:state==='ios'?<p><strong>No iPhone,</strong> toque em Compartilhar e em “Adicionar à Tela de Início”. Abra o pedido por lá para ligar os avisos.</p>:<><p><strong>Quer que a gente avise?</strong> Você recebe uma notificação quando o pedido {status==='out_for_delivery'?'mudar de etapa':'ficar pronto ou sair para entrega'}.</p><button type="button" className="button primary" disabled={busy} onClick={enable}>{busy?'Ligando…':'Ligar avisos'}</button></>}{error&&<p role="alert">{error}</p>}</div></div>;
}
