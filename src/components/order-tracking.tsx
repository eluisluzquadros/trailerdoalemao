'use client';
import Link from 'next/link';
import {useEffect,useRef,useState} from 'react';
import {Check,Clock3,ArrowUpRight,X} from 'lucide-react';
import {api,post,useStore} from './store';
import {OrderAlerts} from './order-alerts';
import {PixKey,PixQr} from './pix-key';
import {Notice} from './ui';
import {addressLine,money,orderStatusLabel,paymentDescription,type Order} from '@/lib/types';
export const statusLabels:Record<string,string>={queued:'Na fila de atendimento',received:'Pedido recebido',preparing:'Em preparo',ready:'Pronto para retirada / entrega',out_for_delivery:'Pedido a caminho',completed:'Entregue / retirado / servido',cancelled:'Pedido cancelado'};
export const paymentLabels:Record<string,string>={awaiting_collection:'A receber',pending:'Aguardando pagamento',paid:'Pagamento confirmado',failed:'Pagamento não aprovado',expired:'Pagamento expirado',refunded:'Pagamento estornado'};
const time=(iso:string|number)=>new Date(iso).toLocaleTimeString('pt-BR',{timeZone:'America/Sao_Paulo',hour:'2-digit',minute:'2-digit'});
function Steps({order}:{order:Order}){
 const steps=[{id:'received',label:'Recebido',at:order.acceptedAt},{id:'preparing',label:'Em preparo',at:null},{id:'ready',label:'Pronto',at:order.readyAt},...(order.fulfillment==='delivery'?[{id:'out_for_delivery',label:'A caminho',at:order.departedAt}]:[]),{id:'completed',label:order.fulfillment==='delivery'?'Entregue':'Retirado',at:order.completedAt}];
 const current=steps.findIndex(s=>s.id===order.status),active=order.paymentStatus==='paid'||!!order.payment;
 return <ol className="order-steps">{steps.map((s,i)=><li key={s.id} className={active&&i<=current?'done':''} aria-current={active&&i===current?'step':undefined}><span>{s.label}</span>{s.at&&i<=current&&<small>{time(s.at)}</small>}</li>)}</ol>;
}
function PixSection({order,pixKey,onClaim}:{order:Order;pixKey:string;onClaim:()=>Promise<void>}){
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 return <><PixQr total={order.quote.total} number={order.number}/>{order.pixClaimedAt?<Notice><strong>Obrigado por avisar.</strong> A equipe confere o recebimento e {order.status==='received'?'começa o preparo':'atualiza seu pedido aqui'}.</Notice>:<><button type="button" className="button primary wide" disabled={busy} onClick={async()=>{setBusy(true);setError('');try{await onClaim();}catch(e){setError((e as Error).message);}finally{setBusy(false);}}}>{busy?'Avisando…':'Já paguei'}</button><p className="small muted pix-hint">{order.status==='received'?'O preparo começa quando a equipe confirmar o Pix.':'A equipe confere o recebimento no banco.'}</p></>}{error&&<Notice error>{error}</Notice>}<details className="pix-other"><summary>Prefiro pagar pela chave</summary><PixKey value={pixKey}/></details></>;
}
export function OrderTracking({token}:{token:string}){
 const {catalog}=useStore();const [order,setOrder]=useState<Order|null>(null),[error,setError]=useState('');const load=useRef(async()=>{});
 useEffect(()=>{let live=true;const refresh=load.current=()=>api<Order>('order/'+token).then(o=>{if(live){setOrder(o);setError('');}}).catch(e=>{if(live)setError(e.message);});refresh();const id=setInterval(refresh,10000);const wake=()=>{if(!document.hidden)refresh();};document.addEventListener('visibilitychange',wake);return()=>{live=false;clearInterval(id);document.removeEventListener('visibilitychange',wake);};},[token]);
 const running=order&&!['queued','completed','cancelled'].includes(order.status);
 const eta=running&&order.acceptedAt?new Date(order.acceptedAt).getTime()+catalog.settings.estimatedMinutes*60000:null;
 const pixDue=order?.payment?.method==='pix'&&order.paymentStatus==='awaiting_collection'&&order.status!=='cancelled';
 return <main id="main" className="container checkout-page"><div className="order-panel">{error&&<Notice error>{error}</Notice>}{!order&&!error&&<p>Consultando seu pedido…</p>}{order&&<>
 <div className="order-status-icon">{order.status==='cancelled'?<X/>:['ready','completed'].includes(order.status)?<Check/>:<Clock3/>}</div>
 <span className="eyebrow rust">PEDIDO #{order.number}</span>
 <h1 className="page-title">{order.status==='cancelled'||order.payment?orderStatusLabel(order):order.paymentStatus==='paid'?statusLabels[order.status]:paymentLabels[order.paymentStatus]}</h1>
 <p className="page-intro">{pixDue&&order.status==='received'?'Falta só o Pix para começar o preparo.':order.status==='ready'&&order.fulfillment==='pickup'?'Pode vir buscar. Diga o número do pedido no balcão.':order.status==='completed'?'Bom apetite! Obrigado por pedir com a gente.':eta&&eta>Date.now()?<>Previsão: até <strong>{time(eta)}</strong>. Esta página atualiza sozinha.</>:'Esta página atualiza sozinha.'}</p>
 {order.status==='queued'&&<Notice><strong>Seu pedido entrou na fila.</strong><br/>Ele entra no atendimento assim que o trailer abrir, por ordem de chegada. {catalog.status.open?'':catalog.status.message+'.'}</Notice>}
 {order.reviewRequired&&<Notice>A equipe precisa revisar este pedido. Fale com a gente para acompanhar o atendimento e um eventual estorno.</Notice>}
 {order.status!=='cancelled'&&<Steps order={order}/>}
 <OrderAlerts token={token} status={order.status}/>
 <div className="checkout-panel"><div className="order-meta"><span>{new Date(order.createdAt).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'})}</span><span>{paymentLabels[order.paymentStatus]}</span></div><h2>{pixDue?'Pague com Pix':'Forma de pagamento'}</h2>{pixDue?<PixSection order={order} pixKey={catalog.settings.pixKey} onClaim={async()=>{await post(`order/${token}/pix-paid`,{});await load.current();}}/>:<p>{paymentDescription(order.payment,order.quote.total)}</p>}{order.payment?.method==='card'&&order.paymentStatus!=='paid'&&<Notice>{order.fulfillment==='delivery'?'O motoboy leva a maquininha até você.':'Pague na maquininha do trailer.'}</Notice>}
 <h2 className="order-items-title">O que vai no seu pedido</h2>{order.quote.items.map((i,n)=><div className="summary-item" key={n}><div><span>{i.quantity}× {i.name}</span><b>{money(i.total)}</b></div>{i.flavors&&i.flavors.length>0&&<p>Sabores: {i.flavors.join(', ')}</p>}{i.addons.length>0&&<p>{i.addons.map(a=>a.name).join(', ')}</p>}{i.note&&<p>Observação: {i.note}</p>}</div>)}<div className="totals"><div><span>Taxa de entrega</span><b>{order.fulfillment==='delivery'?money(order.quote.deliveryFee):'Sem taxa'}</b></div><div className="total-final"><span>Total</span><strong>{money(order.quote.total)}</strong></div></div><p className="small muted">{order.fulfillment==='delivery'?addressLine(order.customer,order.quote.zone?.neighborhood,order.quote.zone?.city):catalog.settings.address}</p></div>
 <a href={catalog.settings.whatsapp} className="button secondary" target="_blank" rel="noreferrer">Falar com a equipe <ArrowUpRight size={17}/></a><Link href="/#cardapio" className="text-button">Voltar ao cardápio</Link></>}</div></main>;
}
