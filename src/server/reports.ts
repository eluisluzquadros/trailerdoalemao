import {ordersBetween} from './db';
import {dayBounds,meanMinutes} from './daily-report';
import {stockOverview} from './stock';
import {businessDate,type PeriodReport} from '../lib/types';
export async function periodReport(days:number,now=new Date()):Promise<PeriodReport>{
 const dates=Array.from({length:days},(_,i)=>businessDate(new Date(now.getTime()-(days-1-i)*86400000)));
 const [list,{costs}]=await Promise.all([ordersBetween(dayBounds(dates[0]).start,dayBounds(dates[days-1]).end),stockOverview(now)]);
 const valid=list.filter(o=>o.status!=='cancelled'),paid=valid.filter(o=>o.paymentStatus==='paid'),received=paid.reduce((s,o)=>s+o.quote.total,0);
 const hourOf=(iso:string)=>Number(new Intl.DateTimeFormat('en-US',{timeZone:'America/Sao_Paulo',hour:'2-digit',hourCycle:'h23'}).format(new Date(iso)));
 const products=new Map<string,PeriodReport['products'][number]>(),hours=new Map<number,number>();
 for(const o of valid)hours.set(hourOf(o.createdAt),(hours.get(hourOf(o.createdAt))||0)+1);
 for(const o of paid)for(const i of o.quote.items){const p=products.get(i.productId)||{productId:i.productId,name:i.name,quantity:0,total:0,margin:costs.find(c=>c.productId===i.productId)?.margin??null};p.quantity+=i.quantity;p.total+=i.total;products.set(i.productId,p);}
 return {days:dates.map(date=>{const own=valid.filter(o=>businessDate(new Date(o.createdAt))===date);return {date,count:own.length,received:own.filter(o=>o.paymentStatus==='paid').reduce((s,o)=>s+o.quote.total,0)};}),totals:{count:valid.length,received,average:paid.length?Math.round(received/paid.length):0,cancelled:list.length-valid.length,avgMinutes:meanMinutes(list)},products:[...products.values()].sort((a,b)=>b.quantity-a.quantity||b.total-a.total),hours:[...hours].map(([hour,count])=>({hour,count})).sort((a,b)=>a.hour-b.hour)};
}
