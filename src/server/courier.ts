import {randomBytes,timingSafeEqual} from 'node:crypto';
import {first,orderById,run} from './db';
import {hash} from './auth';
import {AppError} from './rules';
import {activeOrders,advanceOrder} from './orders';
import type {CourierOrder} from '../lib/types';
// Um link secreto para os motoboys, sem senha. O painel pode trocar o link a qualquer momento.
export async function courierToken(renew=false):Promise<string>{
 const token=randomBytes(24).toString('hex');
 await run(renew?"INSERT INTO private_config VALUES('courier_token',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value":"INSERT OR IGNORE INTO private_config VALUES('courier_token',?)",token);
 return (await first<{value:string}>("SELECT value FROM private_config WHERE key='courier_token'"))!.value;
}
export async function requireCourier(token:string){
 const saved=(await first<{value:string}>("SELECT value FROM private_config WHERE key='courier_token'"))?.value;
 if(!saved||!timingSafeEqual(Buffer.from(hash(saved)),Buffer.from(hash(token))))throw new AppError('Este link de entregas não vale mais. Peça o novo à equipe.',404);
}
// Só o necessário para entregar, e só dos pedidos prontos ou a caminho.
export async function courierOrders():Promise<CourierOrder[]>{
 return (await activeOrders()).filter(o=>o.fulfillment==='delivery'&&['ready','out_for_delivery'].includes(o.status)).map(o=>({id:o.id,number:o.number,status:o.status,customer:o.customer,neighborhood:o.quote.zone?.neighborhood||'',city:o.quote.zone?.city||'',items:o.quote.items.map(i=>i.quantity+'× '+i.name),total:o.quote.total,payment:o.payment,paid:o.paymentStatus==='paid',trackUrl:o.trackUrl}));
}
export async function courierAdvance(id:string,status:'out_for_delivery'|'completed'){
 const order=await orderById(id);
 if(!order||order.fulfillment!=='delivery')throw new AppError('Entrega não encontrada.',404);
 if(status==='completed'&&order.payment?.method==='pix'&&order.paymentStatus!=='paid')throw new AppError('O Pix deste pedido ainda não foi confirmado. Fale com a equipe.',409);
 return advanceOrder(id,status,{collect:true});
}
