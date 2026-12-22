import test,{before} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {dayBounds,summarizeDay,dailyReport,reportCsv} from '../src/server/daily-report';
import {businessDate,orderStatusLabel,type Order} from '../src/lib/types';
import {setDatabase,ready,orderById} from '../src/server/db';
import {createTestDatabase} from './sqlite-d1';
const {raw,database:testDatabase}=createTestDatabase('.local/daily-test-'+randomUUID()+'.sqlite');
before(async()=>{setDatabase(testDatabase);await ready();});
function fixture(overrides:Partial<Order>={}):Order{return {id:randomUUID(),number:1001,paymentStatus:'paid',status:'completed',fulfillment:'delivery',customer:{name:'Cliente',phone:'51999999999'},quote:{items:[{productId:'xis-salada',name:'Xis salada',quantity:2,unitPrice:2700,addons:[],note:'',total:5400}],subtotal:5400,deliveryFee:700,total:6100,zone:null},createdAt:'2026-10-13T22:00:00.000Z',acceptedAt:null,readyAt:null,departedAt:null,completedAt:null,pixClaimedAt:null,trackUrl:null,reviewRequired:false,payment:{method:'card',cardType:'credit',banrisul:false},...overrides};}
test('daily date boundaries use Brasília midnight and reject impossible dates',()=>{
 assert.equal(businessDate(new Date('2026-10-14T02:59:59Z')),'2026-10-13');
 assert.deepEqual(dayBounds('2026-10-13'),{start:'2026-10-13T03:00:00.000Z',end:'2026-10-14T03:00:00.000Z'});
 for(const date of ['2026-02-30','2026-13-01','bad','2026-1-1'])assert.throws(()=>dayBounds(date),/data válida/);
 assert.ok(dayBounds('2024-02-29'));
});
test('daily closing separates received, pending, refunded and paid cancellations',()=>{
 const paid=fixture();const cash=fixture({payment:{method:'cash',needsChange:false}});const pending=fixture({paymentStatus:'awaiting_collection',status:'preparing'});const cancelled=fixture({status:'cancelled'});const refunded=fixture({paymentStatus:'refunded',status:'cancelled'});const queued=fixture({status:'queued',paymentStatus:'awaiting_collection'});
 const report=summarizeDay('2026-10-13',[paid,cash,pending,cancelled,refunded,queued]);
 assert.equal(report.totals.count,6);assert.equal(report.totals.received,12200);assert.equal(report.totals.pending,12200);assert.equal(report.totals.cancelled,2);assert.equal(report.totals.cancelledPaid,6100);assert.equal(report.totals.completed,2);assert.equal(report.totals.active,1);assert.equal(report.totals.queued,1);assert.equal(report.totals.subtotal,10800);assert.equal(report.totals.deliveryFees,1400);assert.equal(report.products[0].quantity,4);assert.equal(report.products[0].total,10800);assert.equal(report.byPayment.reduce((n,p)=>n+p.total,0),12200);
});
test('status labels adapt to delivery, pickup and dine-in',()=>{
 assert.equal(orderStatusLabel(fixture({status:'ready',fulfillment:'pickup'})),'Pronto para busca');
 assert.equal(orderStatusLabel(fixture({status:'ready'})),'Pronto para entrega');
 assert.equal(orderStatusLabel(fixture({fulfillment:'pickup'})),'Retirado pelo cliente');
 assert.equal(orderStatusLabel(fixture({fulfillment:'dinein'})),'Servido / concluído');
});
test('CSV includes every order, correct decimal formatting and neutralizes formulas',()=>{
 const report=summarizeDay('2026-10-13',[fixture({customer:{name:'=HYPERLINK("bad")',phone:'51999999999'}})]);const csv=reportCsv(report);
 assert.ok(csv.startsWith('\uFEFF'));assert.ok(csv.includes('"61,00"'));assert.ok(csv.includes('"\'=HYPERLINK(""bad"")"'));assert.ok(csv.includes('Recebido em pedidos não cancelados'));
});
test('daily DB query returns more than 500 orders with exact midnight inclusion',async()=>{
 const database=raw;const insert=database.prepare('INSERT INTO orders(id,number,token_hash,request_id,request_hash,customer,fulfillment,quote,created_at,status,payment_status) VALUES(?,?,?,?,?,?,?,?,?,?,?)');
 const add=(number:number,time:string)=>{const o=fixture();insert.run(o.id,number,randomUUID(),randomUUID(),'hash',JSON.stringify(o.customer),'delivery',JSON.stringify(o.quote),time,'completed','paid');return o.id;};
 database.exec('BEGIN');let oldest='';try{for(let n=0;n<501;n++){const id=add(1001+n,'2026-10-13T03:00:00.000Z');if(n===0)oldest=id;}add(2000,'2026-10-13T02:59:59.999Z');add(2001,'2026-10-14T03:00:00.000Z');database.exec('COMMIT');}catch(e){database.exec('ROLLBACK');throw e;}
 const report=await dailyReport('2026-10-13');assert.equal(report.orders.length,501);assert.equal(report.totals.received,501*6100);assert.ok(await orderById(oldest));assert.equal((await dailyReport('2026-10-14')).orders.length,1);
});
