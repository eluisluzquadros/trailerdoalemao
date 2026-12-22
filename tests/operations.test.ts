import test,{before} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {setDatabase,ready,settings,orderById,run} from '../src/server/db';
import {createTestDatabase} from './sqlite-d1';
import {checkout} from '../src/server/payments';
import {advanceOrder,autoStart,claimPix,confirmPayment,releaseQueue,activeOrders} from '../src/server/orders';
import {applyStarter,recipes,saveIngredient,saveMove,saveOffer,saveRecipe,stockOverview} from '../src/server/stock';
import {courierAdvance,courierOrders,courierToken,requireCourier} from '../src/server/courier';
import {notify,pushPublicKey,subscribe,vapidHeader} from '../src/server/push';
import {periodReport} from '../src/server/reports';
import {dailyReport} from '../src/server/daily-report';
import {crc16,pixPayload} from '../src/lib/pix';
import {nextStep,parseAmount,parseMoney,statusMessage,whatsappLink,type PaymentChoice} from '../src/lib/types';
const {raw,database}=createTestDatabase('.local/operations-test-'+randomUUID()+'.sqlite');
before(async()=>{setDatabase(database);await ready();});
const open=new Date('2026-10-13T19:00:00-03:00'),closed=new Date('2026-10-13T12:00:00-03:00'),later=(minutes:number)=>new Date(open.getTime()+minutes*60000);
const byRequest=async(id:string)=>(await orderById(String(raw.prepare('SELECT id FROM orders WHERE request_id=?').get(id)!.id)))!;
async function place(payment:PaymentChoice,{pickup=false,now=open,productId='xis-salada',quantity=2,flavors=[] as string[],total=0}={}){
 const requestId=randomUUID(),items=[{productId,quantity,addonIds:[] as string[],flavors,note:''}];
 const expectedTotal=total||(pickup?5400:6100);
 await checkout({items,fulfillment:pickup?'pickup':'delivery',...(pickup?{}:{zoneId:'guaiba-centro'}),customer:{name:'Cliente Teste',phone:'51999999999',street:'Rua',number:'1'},payment,expectedTotal,requestId,queueWhenClosed:true},now);
 return byRequest(requestId);
}
const cash:PaymentChoice={method:'cash',needsChange:false},card:PaymentChoice={method:'card',cardType:'debit',banrisul:false},pix:PaymentChoice={method:'pix'};
const setSetting=(key:string,value:unknown)=>raw.prepare(`UPDATE settings SET json=json_set(json,'$.${key}',json(?)) WHERE id=1`).run(JSON.stringify(value));
const stockOf=async(id:string,now=open)=>(await stockOverview(now)).ingredients.find(i=>i.id===id)!;

test('Pix payload matches the format of the QR Code supplied by the client',()=>{
 const original='00020126580014br.gov.bcb.pix01362b8d721b-0da8-41fb-8182-cee9bda40d6127600016BR.COM.PAGSEGURO013627DD7E47-9067-4D4D-942D-A7A068FC99F55204179953039865802BR5922KARINE SILVA GONCALVES6006Guaiba62290525PAGS0000000002610131735246304AE44';
 assert.equal(crc16(original.slice(0,-4)),'AE44');
 const code=pixPayload(6150,1042),read=(text:string)=>{const out:Record<string,string>={};for(let i=0;i<text.length;){const n=Number(text.slice(i+2,i+4));out[text.slice(i,i+2)]=text.slice(i+4,i+4+n);i+=4+n;}return out;};
 const fields=read(code);assert.equal(fields['54'],'61.50');assert.equal(read(fields['26'])['01'],read(read(original)['26'])['01']);assert.equal(read(fields['62'])['05'],'PEDIDO1042');assert.equal(fields['63'],crc16(code.slice(0,-4)));
});
test('card and cash start on their own; Pix waits for the team and then starts',async()=>{
 assert.equal((await place(card)).status,'preparing');assert.equal((await place(cash,{pickup:true})).status,'preparing');
 const order=await place(pix);assert.equal(order.status,'received');
 await claimPix(order.id,open);const claimed=(await orderById(order.id))!;assert.equal(claimed.pixClaimedAt,open.toISOString());assert.equal(claimed.paymentStatus,'awaiting_collection','o aviso do cliente nunca confirma o pagamento');
 await confirmPayment(order.id,open);assert.equal((await orderById(order.id))!.status,'preparing');
 const other=await place(card);await claimPix(other.id,open);assert.equal((await orderById(other.id))!.pixClaimedAt,null);
});
test('automatic start can be turned off in the panel',async()=>{setSetting('autoStart',false);try{assert.equal((await place(card)).status,'received');}finally{setSetting('autoStart',true);}assert.equal((await settings()).autoStart,true);});
test('one tap delivers and records the payment; Pix is never collected by the courier',async()=>{
 const order=await place(cash);await advanceOrder(order.id,'ready',{now:later(20)});
 assert.equal((await courierOrders()).some(o=>o.id===order.id),true);
 await courierAdvance(order.id,'out_for_delivery');
 await assert.rejects(()=>advanceOrder(order.id,'completed'),/pagamento/);
 await courierAdvance(order.id,'completed');
 const done=(await orderById(order.id))!;assert.equal(done.status,'completed');assert.equal(done.paymentStatus,'paid');assert.ok(done.readyAt&&done.departedAt&&done.completedAt);
 await assert.rejects(()=>courierAdvance(order.id,'completed'),/mudou de etapa/);
 const unpaid=await place(pix);await advanceOrder(unpaid.id,'preparing');await advanceOrder(unpaid.id,'ready');await courierAdvance(unpaid.id,'out_for_delivery');
 await assert.rejects(()=>courierAdvance(unpaid.id,'completed'),/Pix/);
 const pickup=await place(cash,{pickup:true});await advanceOrder(pickup.id,'ready');await assert.rejects(()=>courierAdvance(pickup.id,'completed'),/não encontrada/);
});
test('courier link is secret and stops working when renewed',async()=>{
 const first=await courierToken();assert.equal(await courierToken(),first);await requireCourier(first);
 const second=await courierToken(true);assert.notEqual(second,first);await assert.rejects(()=>requireCourier(first),/não vale mais/);await requireCourier(second);
 assert.ok(!JSON.stringify(await settings()).includes(second),'o link não pode vazar nas configurações públicas');
});
test('the queue enters by itself at opening, in order, and skips old orders',async()=>{
 const a=await place(card,{now:closed}),b=await place(pix,{now:closed}),old=await place(card,{now:closed});
 assert.equal(a.status,'queued');raw.prepare('UPDATE orders SET created_at=? WHERE id IN(?,?)').run(closed.toISOString(),a.id,b.id);raw.prepare("UPDATE orders SET created_at='2026-10-01T12:00:00.000Z' WHERE id=?").run(old.id);
 assert.deepEqual(await releaseQueue(closed),[]);
 const moved=await releaseQueue(open);assert.deepEqual(moved.map(m=>m.id),[a.id,b.id]);
 assert.equal((await orderById(a.id))!.status,'preparing');assert.equal((await orderById(b.id))!.status,'received');assert.equal((await orderById(old.id))!.status,'queued');
 assert.equal((await orderById(a.id))!.acceptedAt,open.toISOString());assert.ok((await activeOrders()).some(o=>o.id===old.id));
});
test('starter recipes are marked as estimates and never overwrite the kitchen',async()=>{
 await saveIngredient({id:'pao-xis',name:'Pão do Alemão',unit:'un',minStock:10});await saveRecipe('xis-salada',{rows:[{ingredientId:'pao-xis',flavor:'',quantity:1}]});
 const {products}=await applyStarter();assert.ok(products>50);
 const rows=await recipes();assert.deepEqual(rows.filter(r=>r.productId==='xis-salada').map(r=>[r.ingredientId,r.quantity,r.estimated]),[['pao-xis',1,false]]);
 assert.ok(rows.filter(r=>r.productId!=='xis-salada').every(r=>r.estimated));assert.equal((await stockOf('pao-xis')).name,'Pão do Alemão');
 assert.ok((await stockOverview(open)).ingredients.every(i=>i.status==='uncounted'||i.counted),'sem contagem não há alerta falso');
 assert.equal((await applyStarter()).products,0);
});
test('stock drops once when preparation starts, including chosen flavors',async()=>{
 await saveMove({kind:'count',ingredientId:'pao-xis',quantity:20},open);await saveMove({kind:'count',ingredientId:'bacon',quantity:1000},open);await saveMove({kind:'count',ingredientId:'coracao',quantity:1000},open);
 const order=await place(card,{productId:'xis-2-sabores',quantity:2,flavors:['Frango','Bacon'],total:9100});assert.equal(order.status,'preparing');
 assert.equal((await stockOf('pao-xis')).stock,18);assert.equal((await stockOf('bacon')).stock,900);assert.equal((await stockOf('coracao')).stock,1000);
 await assert.rejects(()=>advanceOrder(order.id,'preparing'));assert.equal((await stockOf('pao-xis')).stock,18);
 const waiting=await place(pix);assert.equal((await stockOf('pao-xis')).committed>=2,true);assert.equal((await stockOf('pao-xis')).stock,18);
 await advanceOrder(waiting.id,'cancelled');assert.equal((await stockOf('pao-xis')).stock,18,'cancelado antes do preparo não gasta nada');
 await saveMove({kind:'loss',ingredientId:'pao-xis',quantity:3,note:'mofou'},open);assert.equal((await stockOf('pao-xis')).stock,15);
 await saveMove({kind:'count',ingredientId:'pao-xis',quantity:8},open);const low=await stockOf('pao-xis');assert.equal(low.stock,8);assert.equal(low.committed,6,'pedidos na fila e aguardando Pix já reservam ingredientes');assert.equal(low.status,'low');assert.ok(low.buy!.quantity>=6);
});
test('purchases feed stock and cost; offers below the usual price stand out',async()=>{
 const before=(await stockOf('pao-xis')).stock;
 await saveMove({kind:'purchase',ingredientId:'pao-xis',packs:2,packQty:10,price:1500,supplier:'Padaria A',packLabel:'Pacote 10'},open);
 const bought=await stockOf('pao-xis');assert.equal(bought.stock,before+20);assert.equal(bought.unitCost,150);assert.equal(bought.deal,null);
 await saveOffer({ingredientId:'pao-xis',supplier:'Atacado B',packLabel:'Caixa 50',packQty:50,price:5000,validUntil:'2026-10-20'},open);
 const offer=await stockOf('pao-xis');assert.equal(offer.best!.supplier,'Atacado B');assert.ok(Math.abs(offer.deal!-1/3)<.001);assert.equal(offer.unitCost,150,'custo segue a última compra, não a oferta');
 assert.equal((await stockOf('pao-xis',new Date('2026-10-25T19:00:00-03:00'))).best!.supplier,'Padaria A','oferta vencida sai');
 const cost=(await stockOverview(open)).costs.find(c=>c.productId==='xis-salada')!;assert.equal(cost.cost,150);assert.ok(Math.abs(cost.margin!-(1-150/2700))<.001);
 assert.equal((await stockOverview(open)).costs.find(c=>c.productId==='xis-bacon')!.cost,null,'custo incompleto não vira margem inventada');
});
test('stock rejects invalid recipes, units and quantities',async()=>{
 await assert.rejects(()=>saveRecipe('xis-salada',{rows:[{ingredientId:'nao-existe',flavor:'',quantity:1}]}),/não encontrado/);
 await assert.rejects(()=>saveRecipe('xis-salada',{rows:[{ingredientId:'pao-xis',flavor:'Frango',quantity:1}]}),/sabores/);
 await assert.rejects(()=>saveIngredient({id:'pao-xis',name:'Pão',unit:'g',minStock:0}),/unidade/);
 await assert.rejects(()=>saveMove({kind:'loss',ingredientId:'pao-xis',quantity:-5}));await assert.rejects(()=>saveMove({kind:'count',ingredientId:'x',quantity:1}),/não encontrado/);
});
test('push notifies only useful stages, signs requests and forgets dead devices',async()=>{
 const order=await place(card),endpoint='https://fcm.googleapis.com/fcm/send/teste';
 await assert.rejects(()=>subscribe(order.id,'https://exemplo.com/x'),/compatível/);await assert.rejects(()=>subscribe(order.id,'http://fcm.googleapis.com/x'),/compatível/);await assert.rejects(()=>subscribe(order.id,'https://fcm.googleapis.com.evil.com/x'),/compatível/);
 await subscribe(order.id,endpoint);
 const calls:{url:string;init:RequestInit}[]=[];const send=(status:number)=>(async(url:string,init:RequestInit)=>{calls.push({url,init});return new Response(null,{status});}) as unknown as typeof fetch;
 await notify([{id:order.id,status:'ready'},undefined],send(201));assert.equal(calls.length,0,'entrega pronta ainda não interessa ao cliente');
 await notify([{id:order.id,status:'out_for_delivery'}],send(201));assert.equal(calls.length,1);assert.equal(calls[0].init.body,undefined,'nenhum dado do cliente sai no aviso');
 const header=await vapidHeader(endpoint),[token,key]=[header.match(/t=([^,]+)/)![1],header.match(/k=(.+)$/)![1]];assert.equal(key,await pushPublicKey());
 const [head,claims,signature]=token.split('.');const publicKey=await crypto.subtle.importKey('raw',Buffer.from(key,'base64url'),{name:'ECDSA',namedCurve:'P-256'},false,['verify']);
 assert.ok(await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},publicKey,Buffer.from(signature,'base64url'),new TextEncoder().encode(head+'.'+claims)));assert.equal(JSON.parse(Buffer.from(claims,'base64url').toString()).aud,'https://fcm.googleapis.com');
 await notify([{id:order.id,status:'cancelled'}],send(410));assert.equal(raw.prepare('SELECT COUNT(*) n FROM push_subs').get()!.n,0);
});
test('reports measure real time from acceptance and compare with the day before',async()=>{
 await run('DELETE FROM push_subs');const order=await place(card);await advanceOrder(order.id,'ready',{now:later(15)});await advanceOrder(order.id,'out_for_delivery',{now:later(20)});await advanceOrder(order.id,'completed',{now:later(40),collect:true});
 raw.prepare('UPDATE orders SET created_at=? WHERE id=?').run('2025-03-02T22:00:00.000Z',order.id);
 const report=await dailyReport('2025-03-02');assert.equal(report.avgMinutes,40);assert.equal(report.previous.count,0);
 assert.equal((await dailyReport('2025-03-03')).previous.received,6100);
 const period=await periodReport(7,new Date('2025-03-04T12:00:00-03:00'));assert.equal(period.days.length,7);assert.equal(period.totals.received,6100);assert.deepEqual(period.hours,[{hour:19,count:1}]);assert.equal(period.products[0].name,'Xis salada');
});
test('WhatsApp message goes to the customer with country code and tracking link',()=>{
 const link=whatsappLink('(51) 99999-9999',statusMessage({number:7,status:'out_for_delivery',fulfillment:'delivery',customer:{name:'Ana Souza'}},'https://x/pedido/1'));
 assert.ok(link.startsWith('https://wa.me/5551999999999?text='));assert.match(decodeURIComponent(link),/Oi, Ana!.*#7 saiu para entrega.*https:\/\/x\/pedido\/1/);
});
test('amounts and prices typed by hand become base units, and doubts are refused',()=>{
 assert.equal(parseAmount('2,5 kg','g'),2500);assert.equal(parseAmount('800','g'),800);assert.equal(parseAmount('1.5 L','ml'),1500);assert.equal(parseAmount('24','un'),24);
 for(const [text,unit] of [['2 kg','un'],['1,5','un'],['dois','g'],['','g'],['-3','un'],['1 L','g']] as const)assert.equal(parseAmount(text,unit),null,text);
 assert.equal(parseMoney('32,90'),3290);assert.equal(parseMoney('R$ 1.250,00'),125000);assert.equal(parseMoney('12.5'),1250);assert.equal(parseMoney('abc'),null);
});
test('each stage offers exactly one next step to the team',()=>{
 const o=(status:string,fulfillment:string,payment:PaymentChoice,paymentStatus='awaiting_collection')=>nextStep({status,fulfillment,payment,paymentStatus});
 assert.deepEqual(o('received','delivery',pix),{kind:'pay'});assert.deepEqual(o('received','delivery',card),{kind:'move',status:'preparing'});
 assert.deepEqual(o('ready','pickup',cash),{kind:'move',status:'completed',collect:true});assert.deepEqual(o('ready','pickup',pix),{kind:'pay'});assert.deepEqual(o('ready','delivery',pix),{kind:'move',status:'out_for_delivery'});
 assert.deepEqual(o('out_for_delivery','delivery',pix,'paid'),{kind:'move',status:'completed',collect:false});assert.equal(o('completed','delivery',card),null);
});
