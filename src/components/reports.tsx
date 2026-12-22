'use client';
import {useEffect,useState} from 'react';
import {api} from './store';
import {Notice} from './ui';
import {money,type PeriodReport} from '@/lib/types';
const dayName=(date:string,long=false)=>new Date(date+'T12:00:00-03:00').toLocaleDateString('pt-BR',long?{weekday:'long',day:'2-digit',month:'2-digit',timeZone:'America/Sao_Paulo'}:{day:'2-digit',month:'2-digit',timeZone:'America/Sao_Paulo'});
function Columns({items,label}:{items:{key:string;tick:string;value:number;text:string}[];label:string}){
 const [hover,setHover]=useState<number|null>(null),max=Math.max(...items.map(i=>i.value),1),peak=items.findIndex(i=>i.value===max),every=Math.ceil(items.length/8),shown=hover??(items[peak]?.value?peak:null);
 return <figure className="columns"><figcaption>{label}<output>{shown===null?'':items[shown].text}</output></figcaption><div className="plot" onPointerLeave={()=>setHover(null)}>{items.map((i,n)=><button type="button" key={i.key} aria-label={i.text} className={shown===n?'on':''} onPointerEnter={()=>setHover(n)} onFocus={()=>setHover(n)} onBlur={()=>setHover(null)}><i style={{height:i.value/max*100+'%'}}/><span>{n%every===0?i.tick:''}</span></button>)}</div></figure>;
}
export function Reports(){
 const [days,setDays]=useState<7|30>(7),[report,setReport]=useState<PeriodReport|null>(null),[error,setError]=useState('');
 useEffect(()=>{let live=true;setReport(null);api<PeriodReport>('admin/report?days='+days).then(r=>{if(live){setReport(r);setError('');}}).catch(e=>{if(live)setError(e.message);});return()=>{live=false;};},[days]);
 const t=report?.totals;
 return <section aria-label="Relatórios"><div className="stage-tabs" role="group" aria-label="Período">{([7,30] as const).map(d=><button type="button" key={d} aria-pressed={days===d} onClick={()=>setDays(d)}>Últimos {d} dias</button>)}</div>{error&&<Notice error>{error}</Notice>}{!report||!t?!error&&<p>Somando os pedidos…</p>:<>
 <div className="kpis"><div><span>Recebido</span><strong>{money(t.received)}</strong><small>Só pagamentos confirmados</small></div><div><span>Pedidos</span><strong>{t.count}</strong><small>{t.cancelled} cancelados à parte</small></div><div><span>Valor médio por pedido</span><strong>{money(t.average)}</strong><small>Com a taxa de entrega</small></div><div><span>Tempo médio</span><strong>{t.avgMinutes===null?'—':t.avgMinutes+' min'}</strong><small>Do aceite à entrega ou retirada</small></div></div>
 {!t.count?<div className="admin-empty"><h2>Ainda não há pedidos neste período</h2><p>Os gráficos aparecem com as primeiras vendas.</p></div>:<><div className="report-grid"><div className="side-card"><Columns label="Recebido por dia" items={report.days.map(d=>({key:d.date,tick:dayName(d.date),value:d.received,text:`${dayName(d.date,true)}: ${money(d.received)}, ${d.count} pedidos`}))}/></div><div className="side-card"><Columns label="Pedidos por horário" items={report.hours.map(h=>({key:String(h.hour),tick:h.hour+'h',value:h.count,text:`${h.hour}h: ${h.count} pedidos`}))}/></div></div>
 <h2 className="daily-heading">Produtos vendidos</h2><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Produto</th><th>Quantidade</th><th>Total com adicionais</th><th>Margem estimada</th></tr></thead><tbody>{report.products.map(p=><tr key={p.productId}><td>{p.name}</td><td>{p.quantity}</td><td>{money(p.total)}</td><td>{p.margin===null?<span className="muted">Falta receita ou preço</span>:Math.round(p.margin*100)+'%'}</td></tr>)}</tbody></table></div><p className="small muted">A margem considera só os ingredientes da receita, pelo preço da última compra. Não inclui gás, embalagem, entrega nem equipe.</p></>}</>}</section>;
}
