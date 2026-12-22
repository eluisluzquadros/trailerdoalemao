'use client';
import {useEffect} from 'react';
import {Bike,ChefHat,ShoppingBag} from 'lucide-react';
import {useLive,useNow} from './live';
import {clock} from './daily-orders';
import {minutesBetween,nextStep,stepLabel,type Order} from '@/lib/types';
// Tela da chapa: letras grandes, só o que preparar, um toque por pedido.
export function Kitchen(){
 const live=useLive(),now=useNow(10000);
 useEffect(()=>{let lock:WakeLockSentinel|null=null;const hold=async()=>{try{if(!document.hidden)lock=await navigator.wakeLock?.request('screen');}catch{}};hold();document.addEventListener('visibilitychange',hold);return()=>{document.removeEventListener('visibilitychange',hold);lock?.release().catch(()=>{});};},[]);
 if(!live.data)return <p>Carregando os pedidos…</p>;
 const {orders,estimatedMinutes}=live.data,of=(status:string)=>orders.filter(o=>o.status===status);
 const card=(o:Order)=>{const step=nextStep(o)!,waited=minutesBetween(o.acceptedAt||o.createdAt,now),cooking=o.status==='preparing';return <article className={'ticket'+(cooking&&waited>estimatedMinutes?' late':'')} key={o.id}><header><h3>#{o.number}</h3><span>{o.fulfillment==='delivery'?<Bike size={19}/>:<ShoppingBag size={19}/>}{o.fulfillment==='delivery'?'Entrega':'Retirada'}</span><strong>{waited} min</strong></header><ul>{o.quote.items.map((i,n)=><li key={n}><b>{i.quantity}×</b><div>{i.name}{i.flavors&&i.flavors.length>0&&<span>{i.flavors.join(', ')}</span>}{i.addons.length>0&&<span>+ {i.addons.map(a=>a.name).join(', ')}</span>}{i.note&&<em>{i.note}</em>}</div></li>)}</ul><p className="muted">{o.customer.name} · pediu às {clock(o.createdAt)}</p><button type="button" className={'button wide '+(o.status==='ready'?'':'primary')} disabled={!!live.busy} onClick={()=>live.act(o,step)}>{live.busy===o.id?'Salvando…':stepLabel(o,step)}</button></article>;};
 const columns=[{title:'Aguardando',list:of('received'),empty:'Nada aguardando Pix ou início.'},{title:'Na chapa',list:of('preparing'),empty:'Chapa livre.'},{title:'Prontos',list:of('ready'),empty:'Nada esperando para sair.'}];
 return <><p className="muted kitchen-hint"><ChefHat size={18}/>{of('queued').length?`${of('queued').length} na fila para a abertura. Eles entram sozinhos.`:'Pedidos novos entram sozinhos. A tela fica acesa enquanto esta página estiver aberta.'}</p><div className="kitchen">{columns.map(c=><section key={c.title}><h2>{c.title} <b>{c.list.length}</b></h2>{c.list.length?c.list.map(card):<p className="muted">{c.empty}</p>}</section>)}</div></>;
}
