import {all,batch,first,orderById,run,settings,stmt,toOrder,type OrderRow} from './db';
import {AppError,shopStatus,transitions} from './rules';
import {consumptionFor} from './stock';
import type {Order} from '../lib/types';
// Todo avanço de etapa passa por aqui: painel, cozinha, entregador e automações seguem as mesmas regras.
export type Moved={id:string;status:string};
const stamps:Record<string,string>={received:'accepted_at',ready:'ready_at',out_for_delivery:'departed_at',completed:'completed_at'};
async function mustFind(id:string){const order=await orderById(id);if(!order)throw new AppError('Pedido não encontrado.',404);return order;}
// `collect`: conclui e registra o recebimento no mesmo toque (dinheiro ou maquininha).
export async function advanceOrder(id:string,status:string,{collect=false,now=new Date()}:{collect?:boolean;now?:Date}={}):Promise<Moved>{
 const order=await mustFind(id);
 if(!transitions[order.status]?.includes(status))throw new AppError('Este pedido já mudou de etapa. Atualize a tela.',409);
 const collecting=collect&&status==='completed'&&!!order.payment&&order.paymentStatus==='awaiting_collection';
 const paid=order.paymentStatus==='paid'||collecting;
 if(status!=='cancelled'&&!paid&&!(order.payment&&order.paymentStatus==='awaiting_collection'&&status!=='completed'))throw new AppError('O pagamento ainda não foi confirmado.');
 if(order.status==='queued'&&status==='received'&&!shopStatus(await settings(),now).open)throw new AppError('Abra o atendimento antes de confirmar pedidos da fila.',409);
 if(status==='completed'&&order.fulfillment==='delivery'&&order.status!=='out_for_delivery')throw new AppError('Marque o pedido como a caminho antes de confirmar a entrega.');
 if(status==='out_for_delivery'&&order.fulfillment!=='delivery')throw new AppError('Este pedido não é para entrega.');
 const at=now.toISOString(),stamp=stamps[status];
 const writes=[stmt(`UPDATE orders SET status=?,review_required=?${stamp?`,${stamp}=?`:''}${collecting?",payment_status='paid'":''} WHERE id=? AND status=?`,status,+(status==='cancelled'&&order.paymentStatus==='paid'),...(stamp?[at]:[]),id,order.status)];
 // Os ingredientes saem do estoque quando o preparo começa. O índice único impede baixa repetida.
 if(status==='preparing')writes.push(stmt("INSERT OR IGNORE INTO stock_moves(id,ingredient_id,delta,kind,order_id,note,created_at) SELECT lower(hex(randomblob(16))),json_extract(value,'$.ingredientId'),-json_extract(value,'$.quantity'),'sale',?,?,? FROM json_each(?) WHERE (SELECT status FROM orders WHERE id=?)='preparing'",id,'Pedido #'+order.number,at,JSON.stringify(await consumptionFor(order.quote)),id));
 await batch(writes);
 return {id,status};
}
// Com o início automático ligado, o pedido entra direto em preparo. Pix só entra depois de confirmado.
export async function autoStart(id:string,now=new Date()):Promise<Moved|undefined>{
 const order=await mustFind(id);
 if(order.status!=='received'||!(await settings()).autoStart)return undefined;
 if(order.payment?.method==='pix'&&order.paymentStatus!=='paid')return undefined;
 return advanceOrder(id,'preparing',{now});
}
export async function confirmPayment(id:string,now=new Date()):Promise<Moved|undefined>{
 const order=await mustFind(id);
 if(!order.payment||order.status==='cancelled')throw new AppError('Não é possível confirmar este recebimento.');
 if(!['awaiting_collection','paid'].includes(order.paymentStatus))throw new AppError('Estado de pagamento inválido.');
 await run("UPDATE orders SET payment_status='paid' WHERE id=?",id);
 return autoStart(id,now);
}
// O cliente avisa que pagou; isso só destaca o pedido no painel. Quem confirma é a equipe.
export async function claimPix(id:string,now=new Date()){
 await run("UPDATE orders SET pix_claimed_at=COALESCE(pix_claimed_at,?) WHERE id=? AND payment_status='awaiting_collection' AND status!='cancelled' AND json_extract(payment_json,'$.method')='pix'",now.toISOString(),id);
}
// Na abertura, a fila entra sozinha por ordem de chegada, 10 por consulta do painel. Pedidos com mais de 3 dias ficam para a equipe decidir.
export async function releaseQueue(now=new Date()):Promise<Moved[]>{
 if(!await first("SELECT id FROM orders WHERE status='queued' LIMIT 1")||!shopStatus(await settings(),now).open)return [];
 const waiting=await all<{id:string}>("SELECT id FROM orders WHERE status='queued' AND created_at>=? ORDER BY number LIMIT 10",new Date(now.getTime()-72*3600000).toISOString());
 const moved:Moved[]=[];
 for(const {id} of waiting)try{const received=await advanceOrder(id,'received',{now});moved.push(await autoStart(id,now)||received);}catch(error){if(!(error instanceof AppError))throw error;}
 return moved;
}
export async function activeOrders():Promise<Order[]>{return (await all<OrderRow>("SELECT * FROM orders WHERE status IN('queued','received','preparing','ready','out_for_delivery') ORDER BY number LIMIT 200")).map(toOrder);}
