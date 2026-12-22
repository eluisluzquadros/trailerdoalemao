import test,{before} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import Stripe from 'stripe';
import {setDatabase,ready,products,zones,settings,seed} from '../src/server/db';
import {quote,quoteSchema,orderSchema,shopStatus} from '../src/server/rules';
import {createAdmin,login,requireAdmin,logout,hash,checkOrigin,passwordHash,passwordMatches} from '../src/server/auth';
import {applyPaymentEvent,paymentConfig,webhook,checkout} from '../src/server/payments';
import {createTestDatabase} from './sqlite-d1';
const databasePath='.local/test-'+randomUUID()+'.sqlite';
const {raw,database}=createTestDatabase(databasePath);
const db=()=>raw;
before(async()=>{setDatabase(database);await ready();});
const payload={items:[{productId:'xis-salada',quantity:2,addonIds:[] as string[],flavors:[] as string[],note:''}],fulfillment:'delivery' as const,zoneId:'guaiba-centro'};

test('seed preserves 61 products, 5 add-ons and 24 delivery zones',async()=>{const p=await products();assert.equal(p.filter(p=>!p.isAddon).length,61);assert.equal(p.filter(p=>p.isAddon).length,5);assert.equal((await zones()).length,24);assert.equal(db().prepare('SELECT COUNT(*) n FROM orders').get()!.n,0);});
test('server computes R$61 and ignores manipulated client price',async()=>{const q=quote(quoteSchema.parse({...payload,items:[{...payload.items[0],price:1,unitPrice:1}]}),await products(),await zones());assert.equal(q.subtotal,5400);assert.equal(q.deliveryFee,700);assert.equal(q.total,6100);});
test('delivery fees match city/bairro; pickup never charges delivery',async()=>{const p=await products(),z=await zones();assert.equal(quote({...payload,zoneId:'guaiba-ipe'},p,z).total,5700);assert.equal(quote({...payload,zoneId:'eldorado-do-sul-sans-souci'},p,z).total,6900);assert.equal(quote({...payload,fulfillment:'pickup'},p,z).total,5400);});
test('unknown/disabled delivery zone cannot become free delivery',async()=>{const p=await products(),z=await zones();assert.throws(()=>quote({...payload,zoneId:'unknown'},p,z),/bairro/);assert.throws(()=>quote(payload,p,z.map(z=>({...z,active:false}))),/bairro/);});
test('zero, negative, fractional, excessive quantities and empty cart are rejected',()=>{for(const quantity of [0,-1,.5,31])assert.throws(()=>quoteSchema.parse({...payload,items:[{...payload.items[0],quantity}]}));assert.throws(()=>quoteSchema.parse({...payload,items:[]}));});
test('unavailable items, unconfirmed recipes, duplicate or incompatible add-ons are rejected',async()=>{const p=await products(),z=await zones();assert.throws(()=>quote(payload,p.map(p=>({...p,available:false})),z),/disponível/);const pending=p.find(p=>p.needsReview)!;assert.throws(()=>quote({...payload,items:[{...payload.items[0],productId:pending.id}]},p,z),/revisão/);assert.throws(()=>quote({...payload,items:[{...payload.items[0],productId:'pastel-carne',addonIds:['cheddar']}]},p,z),/Adicional/);assert.throws(()=>quote({...payload,items:[{...payload.items[0],addonIds:['cheddar','cheddar']}]},p,z),/repetidos/);});
test('configured add-on charges each unit and preserves snapshot',async()=>{const menu=(await products()).map(p=>p.id==='xis-salada'?{...p,addonIds:['cheddar']}:p);const q=quote({...payload,items:[{...payload.items[0],addonIds:['cheddar']}]},menu,await zones());assert.equal(q.total,6300);assert.equal(q.items[0].addons[0].price,100);});
test('store hours respect São Paulo and exact opening/closing boundaries',async()=>{const s=await settings();for(const [date,open] of [['2026-09-28T22:00:00-03:00',false],['2026-09-29T18:29:00-03:00',false],['2026-09-29T18:30:00-03:00',true],['2026-09-29T22:59:00-03:00',true],['2026-09-29T23:00:00-03:00',false],['2026-10-04T22:29:00-03:00',true],['2026-10-04T22:30:00-03:00',false]] as const)assert.equal(shopStatus(s,new Date(date)).open,open,date);assert.equal(shopStatus({...s,temporarilyClosed:true},new Date('2026-09-29T20:00:00-03:00')).open,false);});
test('guest order input validates phone and uses no account credential',()=>{const input=orderSchema.parse({...payload,customer:{name:'Teste local',phone:'(51) 99999-9999'},payment:{method:'cash',needsChange:false},expectedTotal:6100,requestId:randomUUID()});assert.equal(input.customer.phone,'51999999999');assert.throws(()=>orderSchema.parse({...input,customer:{name:'T',phone:'123'}}));});
test('seed is idempotent and never overwrites admin edits or restores deletions',async()=>{db().prepare('UPDATE products SET price=2600 WHERE id=?').run('xis-salada');await seed();assert.equal((await products()).find(p=>p.id==='xis-salada')!.price,2600);db().prepare('DELETE FROM products WHERE id=?').run('pastel-chocolate');await seed();assert.equal((await products()).find(p=>p.id==='pastel-chocolate'),undefined);db().prepare('UPDATE products SET price=2700 WHERE id=?').run('xis-salada');});
test('database survives a separate connection',()=>{const second=new DatabaseSync(databasePath);assert.equal(second.prepare("SELECT price FROM products WHERE id='xis-salada'").get()!.price,2700);second.close();});
test('drinks fix adds Fruki lata 350 and renames the 200 ml drink',async()=>{const list=await products();assert.equal(list.find(p=>p.id==='fruki-lata-350')!.price,700);assert.equal(list.find(p=>p.id==='fruki-200')!.name,'Refrigerante 200 ml');});
test('client feedback links the 5 add-ons to every sandwich and updates the address',async()=>{const list=await products();const xis=list.find(p=>p.id==='xis-salada')!;assert.deepEqual([...xis.addonIds].sort(),['catupiry','cebola','cheddar','ovo','queijo-mussarela-fatia']);assert.equal(list.find(p=>p.id==='dog-1-salsicha')!.addonIds.length,5);assert.equal(list.find(p=>p.id==='pastel-carne')!.addonIds.length,0);const queijo=list.find(p=>p.id==='queijo-mussarela-fatia')!;assert.equal(queijo.name,'Queijo');assert.equal(queijo.price,400);assert.equal(list.find(p=>p.id==='xis-4-sabores-frango-bacon-coracao-calabresa')!.name,'Xis 4 sabores');assert.match((await settings()).address,/Rua 3, casa 75/);});
test('flavor choice: exact count from the menu options, stored in menu order',async()=>{const p=await products(),z=await zones();const item=(flavors:string[])=>({...payload,items:[{...payload.items[0],productId:'xis-4-sabores-frango-bacon-coracao-calabresa',quantity:1,flavors}]});const q=quote(item(['Bife','Frango','Bacon','Calabresa']),p,z);assert.deepEqual(q.items[0].flavors,['Frango','Bacon','Calabresa','Bife']);assert.equal(q.items[0].unitPrice,4500);assert.throws(()=>quote(item(['Frango','Bacon','Calabresa']),p,z),/escolha 4 sabores/);assert.throws(()=>quote(item(['Frango','Bacon','Calabresa','Pizza']),p,z),/sabor não disponível/);assert.throws(()=>quote(item(['Frango','Frango','Bacon','Bife']),p,z),/repetidos/);assert.throws(()=>quote({...payload,items:[{...payload.items[0],flavors:['Frango']}]},p,z),/não tem escolha/);const combo=quote({...payload,items:[{...payload.items[0],productId:'combo-hamburguer-somente-carne',flavors:['Frango']}]},p,z);assert.deepEqual(combo.items[0].flavors,['Frango']);assert.equal((await settings()).mapsUrl,'https://maps.google.com/?cid=3710365113464943772');});
test('passwords are salted and sessions require an unexpired server record',async()=>{const p=passwordHash('a-strong-test-password');assert.ok(passwordMatches('a-strong-test-password',p));assert.ok(!passwordMatches('wrong',p));assert.notEqual(p,passwordHash('a-strong-test-password'));await createAdmin('test@example.com','a-strong-test-password');await assert.rejects(()=>login('test@example.com','wrong'),/incorretos/);const result=await login('test@example.com','a-strong-test-password');const req=new Request('http://localhost/api/admin/data',{headers:{cookie:'trailer_session='+result.token}});assert.equal((await requireAdmin(req)).email,'test@example.com');await assert.rejects(()=>requireAdmin(new Request('http://localhost')),/Entre/);db().prepare('UPDATE sessions SET expires=0').run();await assert.rejects(()=>requireAdmin(req),/Entre/);const next=await login('test@example.com','a-strong-test-password');const req2=new Request('http://localhost',{headers:{cookie:'trailer_session='+next.token}});await logout(req2);await assert.rejects(()=>requireAdmin(req2),/Entre/);});
test('mutations reject missing or foreign Origin',()=>{assert.throws(()=>checkOrigin(new Request('http://localhost/api')),/Origem/);assert.throws(()=>checkOrigin(new Request('http://localhost/api',{headers:{origin:'https://example.com'}})),/Origem/);checkOrigin(new Request('http://localhost/api',{headers:{origin:'http://127.0.0.1:3010'}}));});
test('APP_URL accepts a comma-separated list of production origins',()=>{const previous=process.env.APP_URL;process.env.APP_URL='https://trailerdoalemao.com.br, https://www.trailerdoalemao.com.br';try{checkOrigin(new Request('https://trailerdoalemao.com.br/api',{headers:{origin:'https://trailerdoalemao.com.br'}}));checkOrigin(new Request('https://www.trailerdoalemao.com.br/api',{headers:{origin:'https://www.trailerdoalemao.com.br'}}));assert.throws(()=>checkOrigin(new Request('https://trailerdoalemao.com.br/api',{headers:{origin:'http://127.0.0.1:3010'}})),/Origem/);}finally{if(previous===undefined)delete process.env.APP_URL;else process.env.APP_URL=previous;}});
async function order(status='received'){const id=randomUUID(),token=randomUUID();const number=Number((db().prepare('SELECT COALESCE(MAX(number),1000)+1 n FROM orders').get() as {n:number}).n);db().prepare('INSERT INTO orders(id,number,token_hash,request_id,request_hash,customer,fulfillment,quote,created_at,status) VALUES(?,?,?,?,?,?,?,?,?,?)').run(id,number,hash(token),randomUUID(),'hash',JSON.stringify({name:'Fixture',phone:'51999999999'}),'delivery',JSON.stringify(quote(payload,await products(),await zones())),new Date().toISOString(),status);return id;}
function event(id:string,type:string,paymentStatus='paid',total=6100):Stripe.Event{return {id:'evt_'+randomUUID(),type,data:{object:{id:'cs_'+id,metadata:{orderId:id},amount_total:total,currency:'brl',payment_status:paymentStatus,payment_intent:'pi_'+id}}} as unknown as Stripe.Event;}
test('paid webhook is idempotent; old failure/expiry cannot regress payment',async()=>{const id=await order(),e=event(id,'checkout.session.completed');await applyPaymentEvent(e);assert.deepEqual(await applyPaymentEvent(e),{duplicate:true});await applyPaymentEvent(event(id,'checkout.session.expired','unpaid'));await applyPaymentEvent(event(id,'checkout.session.async_payment_failed','unpaid'));assert.equal(db().prepare('SELECT payment_status FROM orders WHERE id=?').get(id)!.payment_status,'paid');assert.equal(db().prepare('SELECT COUNT(*) n FROM payment_events WHERE id=?').get(e.id)!.n,1);});
test('unpaid completed session never marks order paid, delayed success does',async()=>{const id=await order();await applyPaymentEvent(event(id,'checkout.session.completed','unpaid'));assert.equal(db().prepare('SELECT payment_status FROM orders WHERE id=?').get(id)!.payment_status,'pending');await applyPaymentEvent(event(id,'checkout.session.async_payment_succeeded'));assert.equal(db().prepare('SELECT payment_status FROM orders WHERE id=?').get(id)!.payment_status,'paid');});
test('wrong payment amount fails atomically and is not recorded as processed',async()=>{const id=await order(),e=event(id,'checkout.session.completed','paid',1);await assert.rejects(()=>applyPaymentEvent(e),/Valor/);assert.equal(db().prepare('SELECT id FROM payment_events WHERE id=?').get(e.id),undefined);assert.equal(db().prepare('SELECT payment_status FROM orders WHERE id=?').get(id)!.payment_status,'pending');});
test('late payment never reopens a cancelled order',async()=>{const id=await order('cancelled');await applyPaymentEvent(event(id,'checkout.session.async_payment_succeeded'));const r=db().prepare('SELECT status,review_required FROM orders WHERE id=?').get(id)!;assert.equal(r.status,'cancelled');assert.equal(r.review_required,1);});
test('webhook signature is required and verified using a local test fixture',async()=>{process.env.STRIPE_WEBHOOK_SECRET='whsec_local_fixture_only';const id=await order();const body=JSON.stringify(event(id,'checkout.session.completed'));await assert.rejects(()=>webhook(body,'bad'),/Assinatura/);const signature=Stripe.webhooks.generateTestHeaderString({payload:body,secret:process.env.STRIPE_WEBHOOK_SECRET});assert.ok(await webhook(body,signature));delete process.env.STRIPE_WEBHOOK_SECRET;});
test('manual payments need no Stripe secrets; checkout rejects missing payment choice',async()=>{delete process.env.STRIPE_SECRET_KEY;delete process.env.STRIPE_WEBHOOK_SECRET;assert.equal(paymentConfig().enabled,true);const count=db().prepare('SELECT COUNT(*) n FROM orders').get()!.n;await assert.rejects(()=>checkout({...payload,customer:{name:'Teste',phone:'51999999999',street:'Rua',number:'1'},expectedTotal:6100,requestId:randomUUID()}));assert.equal(db().prepare('SELECT COUNT(*) n FROM orders').get()!.n,count);});

const openTime=new Date('2026-10-13T19:00:00-03:00');
const manualInput=()=>({...payload,customer:{name:'Cliente de teste',phone:'51999999999',street:'Rua',number:'1'},expectedTotal:6100,requestId:randomUUID()});
test('manual card checkout works without provider, persists choice and retries once',async()=>{
 const input={...manualInput(),payment:{method:'card',cardType:'meal',banrisul:false}};
 const first=await checkout(input,openTime),second=await checkout(input,openTime);
 assert.equal(first.url,second.url);assert.match(first.url,/^\/pedido\/[a-f0-9]{64}$/);
 const row=db().prepare('SELECT payment_status,payment_json,token_hash FROM orders WHERE request_id=?').get(input.requestId)!;
 assert.equal(row.payment_status,'awaiting_collection');assert.equal(JSON.parse(String(row.payment_json)).cardType,'meal');assert.equal(row.token_hash,hash(first.url.slice(8)));
 await assert.rejects(()=>checkout({...input,payment:{method:'card',cardType:'credit',banrisul:false}},openTime),/alterado/);
});
test('concurrent identical submissions create exactly one order with sequential numbers',async()=>{
 const input={...manualInput(),payment:{method:'pix'}};
 const before=db().prepare('SELECT COALESCE(MAX(number),1000) n FROM orders').get()!.n as number;
 const results=await Promise.all([checkout(input,openTime),checkout(input,openTime),checkout(input,openTime)]);
 assert.equal(new Set(results.map(r=>r.url)).size,1);
 assert.equal(db().prepare('SELECT COUNT(*) n FROM orders WHERE request_id=?').get(input.requestId)!.n,1);
 assert.equal(db().prepare('SELECT number FROM orders WHERE request_id=?').get(input.requestId)!.number,before+1);
});
test('Banrisul accepts debit only and payment choice is mandatory',()=>{
 for(const cardType of ['credit','food','meal'])assert.throws(()=>orderSchema.parse({...manualInput(),payment:{method:'card',cardType,banrisul:true}}),/Banrisul/);
 assert.ok(orderSchema.parse({...manualInput(),payment:{method:'card',cardType:'debit',banrisul:true}}));
 assert.throws(()=>orderSchema.parse(manualInput()));
});
test('cash validates exact-change choice, missing amount and amount below total',async()=>{
 const base=manualInput();
 await assert.rejects(()=>checkout({...base,payment:{method:'cash',needsChange:true,changeFor:6000}},openTime),/troco/);
 assert.throws(()=>orderSchema.parse({...base,payment:{method:'cash',needsChange:true}}));
 assert.throws(()=>orderSchema.parse({...base,payment:{method:'cash',needsChange:false,changeFor:10000}}));
 const result=await checkout({...base,payment:{method:'cash',needsChange:true,changeFor:10000}},openTime);
 assert.ok(result.url);assert.equal(JSON.parse(String(db().prepare('SELECT payment_json FROM orders WHERE request_id=?').get(base.requestId)!.payment_json)).changeFor,10000);
 const exact=await checkout({...manualInput(),payment:{method:'cash',needsChange:false}},openTime);assert.ok(exact.url);
});
test('Pix is saved unpaid and uses the fixed key, without QR Code',async()=>{
 const input={...manualInput(),payment:{method:'pix'}};
 assert.ok((await checkout(input,openTime)).url);
 assert.equal(db().prepare('SELECT payment_status FROM orders WHERE request_id=?').get(input.requestId)!.payment_status,'awaiting_collection');
 const s=await settings();db().prepare('UPDATE settings SET json=? WHERE id=1').run(JSON.stringify({...s,pixKey:'outra-chave',pixQrImage:'qr',pixCopyPaste:'copia'}));
 try{const saved=await settings();assert.equal(saved.pixKey,'51981436791');assert.ok(!('pixQrImage' in saved)&&!('pixCopyPaste' in saved));assert.ok((await checkout({...manualInput(),payment:{method:'pix'}},openTime)).url);}finally{db().prepare('UPDATE settings SET json=? WHERE id=1').run(JSON.stringify(s));}
});
test('manual checkout rejects stale totals and closed shop',async()=>{
 const input={...manualInput(),payment:{method:'cash',needsChange:false}};
 await assert.rejects(()=>checkout({...input,expectedTotal:1},openTime),/valor/);
 await assert.rejects(()=>checkout(input,new Date('2026-10-13T12:00:00-03:00')),/fechados/);
});

test('closed checkout requires explicit queue consent, persists queue and deduplicates',async()=>{
 const closedTime=new Date('2026-10-13T12:00:00-03:00');
 const input={...manualInput(),payment:{method:'cash',needsChange:false},queueWhenClosed:true};
 const first=await checkout(input,closedTime);assert.equal((await checkout(input,closedTime)).url,first.url);
 const row=db().prepare('SELECT status,payment_status FROM orders WHERE request_id=?').get(input.requestId)!;
 assert.equal(row.status,'queued');assert.equal(row.payment_status,'awaiting_collection');
 await assert.rejects(()=>checkout({...manualInput(),payment:input.payment,queueWhenClosed:false},closedTime),/fila/);
 assert.throws(()=>orderSchema.parse({...input,queueWhenClosed:'true'}));
});
test('queue consent during open hours skips the queue and starts right away',async()=>{
 const input={...manualInput(),payment:{method:'card',cardType:'credit',banrisul:false},queueWhenClosed:true};
 await checkout(input,openTime);assert.equal(db().prepare('SELECT status FROM orders WHERE request_id=?').get(input.requestId)!.status,'preparing');
});
