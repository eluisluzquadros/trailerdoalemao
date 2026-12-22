import Stripe from 'stripe';
import {randomBytes,randomUUID} from 'node:crypto';
import {products,zones,settings,first,run,batch,stmt,type SqlStatement} from './db';
import {hash,rateLimit} from './auth';
import {AppError,orderSchema,quote,shopStatus} from './rules';
import {autoStart} from './orders';
// No payment provider is called: staff collect payment and confirm it manually.
export function paymentConfig(){return {enabled:true,pix:true,testMode:false};}
export async function checkout(raw:unknown,now=new Date()){
 const input=orderSchema.parse(raw);
 // Reprice on the server before creating the order; never trust cart prices.
 const calculated=quote(input,await products(),await zones());
 if(input.expectedTotal!==calculated.total)throw new AppError('O valor do pedido mudou. Revise o total antes de continuar.',409);
 if(input.fulfillment==='delivery'&&(!input.customer.street||!input.customer.number))throw new AppError('Preencha a rua e o número para entrega.');
 if(input.payment.method==='cash'&&input.payment.needsChange&&(input.payment.changeFor??0)<calculated.total)throw new AppError('O valor para troco deve ser igual ou maior que o total.');
 if(input.payment.method==='pix'&&!paymentConfig().pix)throw new AppError('Pix indisponível no momento. Escolha cartão ou dinheiro.',409);
 const requestHash=hash(JSON.stringify(input));
 const existing=async()=>{
  const old=await first<{request_hash:string;checkout_url:string|null}>('SELECT request_hash,checkout_url FROM orders WHERE request_id=?',input.requestId);
  if(!old)return undefined;
  if(old.request_hash!==requestHash)throw new AppError('O pedido foi alterado. Revise e tente novamente.',409);
  if(!old.checkout_url?.startsWith('/pedido/'))throw new AppError('Este pedido pertence ao fluxo anterior.',409);
  return {url:old.checkout_url};
 };
 const repeated=await existing();if(repeated)return repeated;
 const closed=!shopStatus(await settings(),now).open;
 if(closed&&!input.queueWhenClosed)throw new AppError('Estamos fechados. Confirme que deseja entrar na fila para a próxima abertura.',409);
 await rateLimit('checkout',100,60000);
 const id=randomUUID(),token=randomBytes(32).toString('hex'),url='/pedido/'+token;
 // D1 has no interactive transactions: the order number is computed inside the INSERT itself,
 // and UNIQUE(request_id)/UNIQUE(number) settle concurrent submissions.
 for(let attempt=0;attempt<3;attempt++){
  try{
   await run("INSERT INTO orders(id,number,token_hash,request_id,request_hash,customer,fulfillment,quote,payment_status,checkout_url,created_at,payment_json,status,accepted_at) SELECT ?,COALESCE(MAX(number),1000)+1,?,?,?,?,?,?,?,?,?,?,?,? FROM orders",id,hash(token),input.requestId,requestHash,JSON.stringify(input.customer),input.fulfillment,JSON.stringify(calculated),'awaiting_collection',url,new Date().toISOString(),JSON.stringify(input.payment),closed?'queued':'received',closed?null:now.toISOString());
   if(!closed)await autoStart(id,now).catch(error=>console.error('[autoStart]',String(error)));
   return {url};
  }catch(error){
   if(!/UNIQUE/i.test(String(error)))throw error;
   const concurrent=await existing();if(concurrent)return concurrent;
  }
 }
 throw new AppError('Não foi possível registrar o pedido agora. Tente novamente.',409);
}
export async function applyPaymentEvent(event:Stripe.Event){
 if(await first('SELECT id FROM payment_events WHERE id=?',event.id))return {duplicate:true};
 const writes:SqlStatement[]=[];
 const object=event.data.object;
 if(event.type.startsWith('checkout.session.')){
 const session=object as Stripe.Checkout.Session;
 const row=await first<{id:string;quote:string;session_id:string|null;payment_status:string;status:string;payment_json:string|null}>('SELECT * FROM orders WHERE id=?',session.metadata?.orderId||'');
 if(!row)throw new AppError('Pedido do evento não encontrado.',400);
 if(row.payment_json)throw new AppError('Este pedido usa confirmação manual de recebimento.',400);
 if(row.session_id&&row.session_id!==session.id)throw new AppError('Sessão de pagamento divergente.',400);
 const expected=JSON.parse(row.quote).total;
 if(session.amount_total!==expected||session.currency!=='brl')throw new AppError('Valor de pagamento divergente.',400);
 const succeeded=['checkout.session.completed','checkout.session.async_payment_succeeded'].includes(event.type)&&session.payment_status==='paid';
 const failed=event.type==='checkout.session.async_payment_failed',expired=event.type==='checkout.session.expired';
 if(succeeded&&row.payment_status!=='refunded')writes.push(stmt("UPDATE orders SET payment_status='paid',payment_intent=?,session_id=?,review_required=? WHERE id=?",typeof session.payment_intent==='string'?session.payment_intent:null,session.id,+(row.status==='cancelled'),row.id));
 else if((failed||expired)&&row.payment_status==='pending')writes.push(stmt('UPDATE orders SET payment_status=? WHERE id=?',failed?'failed':'expired',row.id));
 }else if(event.type==='charge.refunded'){
 const charge=object as Stripe.Charge;
 const intent=typeof charge.payment_intent==='string'?charge.payment_intent:'';
 if(charge.refunded)writes.push(stmt("UPDATE orders SET payment_status='refunded',review_required=1 WHERE payment_intent=?",intent));
 else writes.push(stmt('UPDATE orders SET review_required=1 WHERE payment_intent=?',intent));
 }
 // The event id insert shares the batch (one transaction): a concurrent duplicate fails the whole batch.
 writes.push(stmt('INSERT INTO payment_events VALUES(?,?,?)',event.id,event.type,new Date().toISOString()));
 await batch(writes);return {received:true};
}
export async function webhook(body:string,signature:string){const secret=process.env.STRIPE_WEBHOOK_SECRET;if(!secret)throw new AppError('Webhook não configurado.',503);let event:Stripe.Event;try{event=await new Stripe(process.env.STRIPE_SECRET_KEY||'sk_test_not_configured').webhooks.constructEventAsync(body,signature,secret);}catch{throw new AppError('Assinatura inválida.',400);}return applyPaymentEvent(event);}
