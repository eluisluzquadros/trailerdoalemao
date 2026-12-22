import {ordersBetween} from './db';
import {AppError} from './rules';
import {businessDate,orderStatusLabel,paymentDescription,minutesBetween,type DailyReport,type Order} from '../lib/types';

export function dayBounds(date:string){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date+'T00:00:00Z'))||new Date(date+'T00:00:00Z').toISOString().slice(0,10)!==date)throw new AppError('Informe uma data válida.');
 // Business days use Brasília time (UTC-3). The interval is half-open so
 // orders at midnight belong to exactly one day, with no 500-order cutoff.
 const start=new Date(date+'T00:00:00-03:00');
 return {start:start.toISOString(),end:new Date(start.getTime()+86400000).toISOString()};
}
export function summarizeDay(date:string,orders:Order[]):DailyReport{
 const valid=orders.filter(o=>o.status!=='cancelled');
 const paid=valid.filter(o=>o.paymentStatus==='paid');
 const sum=(list:Order[],field:'total'|'subtotal'|'deliveryFee'='total')=>list.reduce((n,o)=>n+o.quote[field],0);
 const cancelled=orders.filter(o=>o.status==='cancelled');
 const paymentGroups=new Map<string,{method:string;count:number;total:number}>();
 const productGroups=new Map<string,{name:string;quantity:number;total:number}>();
 for(const o of paid){const p=o.payment;const method=p?.method==='card'?({credit:'Crédito',debit:p.banrisul?'Débito Banrisul':'Débito',food:'Alimentação',meal:'Refeição'}[p.cardType]):p?.method==='pix'?'Pix':p?.method==='cash'?'Dinheiro':'Online anterior';const group=paymentGroups.get(method)||{method,count:0,total:0};group.count++;group.total+=o.quote.total;paymentGroups.set(method,group);
 for(const item of o.quote.items){const key=item.productId+'|'+item.name;const product=productGroups.get(key)||{name:item.name,quantity:0,total:0};product.quantity+=item.quantity;product.total+=item.total;productGroups.set(key,product);}}
 return {date,orders,totals:{count:orders.length,active:valid.filter(o=>!['queued','completed'].includes(o.status)).length,queued:valid.filter(o=>o.status==='queued').length,completed:valid.filter(o=>o.status==='completed').length,cancelled:cancelled.length,paidCount:paid.length,received:sum(paid),pending:sum(valid.filter(o=>['pending','awaiting_collection'].includes(o.paymentStatus))),cancelledAmount:sum(cancelled),cancelledPaid:sum(cancelled.filter(o=>o.paymentStatus==='paid')),subtotal:sum(paid,'subtotal'),deliveryFees:sum(paid,'deliveryFee')},byStatus:['queued','received','preparing','ready','out_for_delivery','completed','cancelled'].map(status=>({status,count:orders.filter(o=>o.status===status).length})),byPayment:[...paymentGroups.values()],products:[...productGroups.values()].sort((a,b)=>b.quantity-a.quantity||a.name.localeCompare(b.name))};
}
// Do aceite à entrega/retirada. Pedidos da fila contam a partir da abertura, não da hora em que chegaram.
export function meanMinutes(orders:Order[]):number|null{
 const done=orders.filter(o=>o.status==='completed'&&o.acceptedAt&&o.completedAt);
 return done.length?Math.round(done.reduce((s,o)=>s+minutesBetween(o.acceptedAt!,o.completedAt!),0)/done.length):null;
}
export async function dailyReport(date=businessDate(),now=new Date()){
 const bounds=dayBounds(date),yesterday=(iso:string)=>new Date(new Date(iso).getTime()-86400000).toISOString();
 // Hoje se compara com ontem até este mesmo horário; dias fechados, com o dia anterior inteiro.
 const today=date===businessDate(now),end=today?now.toISOString():bounds.end;
 const [list,before]=await Promise.all([ordersBetween(bounds.start,bounds.end),ordersBetween(yesterday(bounds.start),yesterday(end))]);
 const previous=summarizeDay(date,before);
 return {...summarizeDay(date,list),avgMinutes:meanMinutes(list),previous:{label:today?'ontem até este horário':'dia anterior',count:previous.totals.count,received:previous.totals.received,avgMinutes:meanMinutes(before)}};
}
export function reportCsv(report:DailyReport){
 // Quote all cells and neutralize spreadsheet formulas in customer-supplied text.
 const cell=(v:unknown)=>{let value=String(v??'');if(/^[\s]*[=+@-]/.test(value))value="'"+value;return '"'+value.replaceAll('"','""')+'"';};
 const amount=(n:number)=>(n/100).toFixed(2).replace('.',',');
 const rows:unknown[][]=[['Data','Pedido','Horário (Brasília)','Cliente','Modalidade','Atendimento','Forma de pagamento','Recebimento','Produtos (R$)','Entrega (R$)','Total (R$)']];
 for(const o of report.orders)rows.push([report.date,o.number,new Date(o.createdAt).toLocaleTimeString('pt-BR',{timeZone:'America/Sao_Paulo'}),o.customer.name,o.fulfillment==='delivery'?'Entrega':o.fulfillment==='pickup'?'Retirada':'No local',orderStatusLabel(o),paymentDescription(o.payment,o.quote.total),o.paymentStatus==='paid'?'Confirmado':o.paymentStatus==='awaiting_collection'?'A receber':o.paymentStatus,amount(o.quote.subtotal),amount(o.quote.deliveryFee),amount(o.quote.total)]);
 rows.push([],['Resumo do dia','Valor'],['Pedidos feitos',report.totals.count],['Recebido em pedidos não cancelados (R$)',amount(report.totals.received)],['Pendente em pedidos não cancelados (R$)',amount(report.totals.pending)],['Cancelados',report.totals.cancelled],['Pago em pedidos cancelados; revisar devolução (R$)',amount(report.totals.cancelledPaid)]);
 return '\uFEFF'+rows.map(row=>row.map(cell).join(';')).join('\r\n');
}
