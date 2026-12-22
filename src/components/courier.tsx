'use client';
import {useCallback,useEffect,useState} from 'react';
import {Bike,MapPin,MessageCircle,Phone,Route} from 'lucide-react';
import {api,post} from './store';
import {ThemeToggle} from './theme-toggle';
import {Brand,Notice} from './ui';
import {addressLine,money,paymentDescription,statusMessage,whatsappLink,type CourierOrder} from '@/lib/types';
const place=(o:CourierOrder)=>`${o.customer.street||''}, ${o.customer.number||''} - ${o.neighborhood}, ${o.city} - RS`;
const mapTo=(stops:string[],origin?:string)=>'https://www.google.com/maps/dir/?api=1'+(origin?'&origin='+encodeURIComponent(origin):'')+'&destination='+encodeURIComponent(stops[stops.length-1])+(stops.length>1?'&waypoints='+encodeURIComponent(stops.slice(0,-1).join('|')):'');
export function Courier({token}:{token:string}){
 const [data,setData]=useState<{orders:CourierOrder[];address:string}|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState('');
 const load=useCallback(()=>api<{orders:CourierOrder[];address:string}>('courier/'+token).then(d=>{setData(d);setError('');}).catch(e=>setError(e.message)),[token]);
 useEffect(()=>{load();const id=setInterval(load,15000);const wake=()=>{if(!document.hidden)load();};document.addEventListener('visibilitychange',wake);return()=>{clearInterval(id);document.removeEventListener('visibilitychange',wake);};},[load]);
 async function act(action:'depart'|'deliver',ids:string[]){setBusy(ids[0]);try{await post(`courier/${token}/${action}`,{ids});await load();}catch(e){await load();setError((e as Error).message);}finally{setBusy('');}}
 const ready=data?.orders.filter(o=>o.status==='ready')||[],out=data?.orders.filter(o=>o.status==='out_for_delivery')||[];
 const card=(o:CourierOrder)=>{const pixDue=o.payment?.method==='pix'&&!o.paid;return <article className="run-card" key={o.id}>
  <header><h3>#{o.number} · {o.customer.name}</h3><strong>{o.paid?'Já pago':pixDue?'Pix em conferência':'Receber '+money(o.total)}</strong></header>
  <p className="run-address">{addressLine(o.customer,o.neighborhood,o.city)}{o.customer.complement&&<><br/>{o.customer.complement}</>}</p>
  <p className="muted">{o.items.join(', ')}</p>{!o.paid&&<p>{paymentDescription(o.payment,o.total)}{o.payment?.method==='card'&&'. Leve a maquininha.'}</p>}
  <nav aria-label={`Contato e rota do pedido ${o.number}`}><a href={mapTo([place(o)])} target="_blank" rel="noreferrer"><MapPin size={18}/>Mapa</a><a href={'tel:+55'+o.customer.phone.replace(/^55(?=\d{10,11}$)/,'')}><Phone size={18}/>Ligar</a><a href={whatsappLink(o.customer.phone,statusMessage({...o,fulfillment:'delivery'},o.trackUrl?location.origin+o.trackUrl:''))} target="_blank" rel="noreferrer"><MessageCircle size={18}/>WhatsApp</a></nav>
  {o.status==='ready'?<button className="button primary wide" disabled={!!busy} onClick={()=>act('depart',[o.id])}>Saí com este pedido</button>:pixDue?<Notice>Aguarde a equipe confirmar o Pix para concluir.</Notice>:<button className="button primary wide" disabled={!!busy} onClick={()=>act('deliver',[o.id])}>{o.paid?'Entreguei':'Entreguei e recebi '+money(o.total)}</button>}
 </article>;};
 return <main id="main" className="run-page"><header className="run-top"><Brand small/><ThemeToggle/></header><h1>Entregas</h1>{error&&<Notice error>{error}</Notice>}{!data&&!error&&<p>Carregando as entregas…</p>}
 {data&&!data.orders.length&&<div className="empty-state"><Bike size={44} strokeWidth={1.4}/><h2>Nenhuma entrega agora.</h2><p>Os pedidos aparecem aqui assim que ficarem prontos.</p></div>}
 {ready.length>0&&<section><div className="run-heading"><h2>Prontas para sair · {ready.length}</h2></div>{ready.length>1&&<button className="button secondary wide" disabled={!!busy} onClick={()=>act('depart',ready.map(o=>o.id))}>Saí com as {ready.length}</button>}{ready.map(card)}</section>}
 {out.length>0&&<section><div className="run-heading"><h2>Na rua · {out.length}</h2>{out.length>1&&<a className="text-link" href={mapTo(out.map(place),data?.address.replace(/·/g,','))} target="_blank" rel="noreferrer"><Route size={17}/>Rota com todas</a>}</div>{out.map(card)}</section>}</main>;
}
