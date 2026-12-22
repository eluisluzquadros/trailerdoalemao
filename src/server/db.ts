import type {Flavors,Category,Product,Zone,Settings,Order,Quote,OrderInput} from '../lib/types';
import seedData from '../../data/seed.json';
import menuUpdate from '../../data/menu-update-2026-12-06.json';
import priceCorrections from '../../data/menu-price-corrections-2026-12-06.json';
import drinksFix from '../../data/menu-drinks-fix-2026-12-06.json';
import clientFeedback from '../../data/client-feedback-2026-12-06.json';
import flavorsImport from '../../data/flavors-2026-12-06.json';

// Subset of the Cloudflare D1 API used by the app. Production injects env.DB;
// tests inject an adapter over node:sqlite (tests/sqlite-d1.ts).
export interface SqlStatement {bind(...values:unknown[]):SqlStatement;all<T=Record<string,unknown>>():Promise<{results:T[]}>;first<T=Record<string,unknown>>():Promise<T|null>;run():Promise<unknown>;}
export interface SqlDatabase {prepare(sql:string):SqlStatement;batch(statements:SqlStatement[]):Promise<unknown[]>;}

let instance:SqlDatabase|undefined;
let readyFor:SqlDatabase|undefined;
let readyPromise:Promise<void>|undefined;
export function setDatabase(database:SqlDatabase){instance=database;}
export function db():SqlDatabase{if(!instance)throw new Error('Banco de dados não configurado.');return instance;}
// Schema comes from migrations/*.sql (wrangler d1 migrations apply). Catalog imports run once per database.
export function ready():Promise<void>{const d=db();if(readyFor!==d||!readyPromise){readyFor=d;readyPromise=applyImports(d).catch(e=>{readyFor=undefined;throw e;});}return readyPromise;}

// D1 rejects undefined bindings; SQLite NULL is the equivalent.
const values=(params:unknown[])=>params.map(v=>v===undefined?null:v);
export function stmt(sql:string,...params:unknown[]){return db().prepare(sql).bind(...values(params));}
export async function all<T>(sql:string,...params:unknown[]):Promise<T[]>{await ready();return (await stmt(sql,...params).all<T>()).results;}
export async function first<T>(sql:string,...params:unknown[]):Promise<T|undefined>{await ready();return (await stmt(sql,...params).first<T>())??undefined;}
export async function run(sql:string,...params:unknown[]){await ready();return stmt(sql,...params).run();}
// A D1 batch runs as one SQL transaction: every statement commits or none does.
export async function batch(statements:SqlStatement[]){await ready();return db().batch(statements);}

// Re-runs the catalog imports; each one is recorded in `imports` and never re-applied.
export async function seed(){await applyImports(db());}

type ImportProduct=Product&{sourceName:string};
async function applyImports(d:SqlDatabase){
 const q=(sql:string,...params:unknown[])=>d.prepare(sql).bind(...values(params));
 const done=new Set((await q('SELECT id FROM imports').all<{id:string}>()).results.map(r=>r.id));
 const now=new Date().toISOString();
 if(!done.has('initial-catalog-v1')){
  const data=seedData as unknown as {categories:Category[];products:ImportProduct[];zones:Zone[];settings:Settings};
  await d.batch([
   ...data.categories.map(c=>q('INSERT OR IGNORE INTO categories VALUES(?,?,?)',c.id,c.name,c.sort)),
   ...data.products.map(p=>q('INSERT OR IGNORE INTO products(id,category_id,name,description,price,sort,is_addon,needs_review,source_name) VALUES(?,?,?,?,?,?,?,?,?)',p.id,p.categoryId,p.name,p.description,p.price,p.sort,+p.isAddon,+p.needsReview,p.sourceName)),
   ...data.zones.map(z=>q('INSERT OR IGNORE INTO zones VALUES(?,?,?,?,?)',z.id,z.city,z.neighborhood,z.fee,+z.active)),
   q('INSERT OR IGNORE INTO settings VALUES(1,?)',JSON.stringify(data.settings)),
   q('INSERT OR IGNORE INTO imports VALUES(?,?)','initial-catalog-v1',now)
  ]);
 }
 if(!done.has('menu-2026-12-06')){
  const data=menuUpdate as unknown as {category:Category;prices:Record<string,number>;archive:string[];products:ImportProduct[]};
  await d.batch([
   q('INSERT INTO categories(id,name,sort) VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,sort=excluded.sort',data.category.id,data.category.name,data.category.sort),
   q('UPDATE categories SET sort=8 WHERE id=?','adicionais'),
   ...Object.entries(data.prices).map(([productId,price])=>q('UPDATE products SET price=? WHERE id=?',price,productId)),
   ...data.archive.map(productId=>q('UPDATE products SET archived=1,available=0 WHERE id=?',productId)),
   ...data.products.map(p=>q('INSERT INTO products(id,category_id,name,description,price,sort,is_addon,needs_review,source_name) VALUES(?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET category_id=excluded.category_id,name=excluded.name,description=excluded.description,price=excluded.price,sort=excluded.sort,is_addon=excluded.is_addon,needs_review=excluded.needs_review,source_name=excluded.source_name',p.id,p.categoryId,p.name,p.description,p.price,p.sort,+p.isAddon,+p.needsReview,p.sourceName)),
   q('INSERT INTO imports VALUES(?,?)','menu-2026-12-06',now)
  ]);
 }
 if(!done.has('menu-price-corrections-2026-12-06')){
  const data=priceCorrections as unknown as {prices:Record<string,number>};
  await d.batch([
   ...Object.entries(data.prices).map(([productId,price])=>q('UPDATE products SET price=? WHERE id=?',price,productId)),
   q('INSERT INTO imports VALUES(?,?)','menu-price-corrections-2026-12-06',now)
  ]);
 }
 if(!done.has('menu-drinks-fix-2026-12-06')){
  const data=drinksFix as unknown as {products:ImportProduct[];sort:Record<string,number>};
  await d.batch([
   ...data.products.map(p=>q('INSERT INTO products(id,category_id,name,description,price,sort,is_addon,needs_review,source_name) VALUES(?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET category_id=excluded.category_id,name=excluded.name,description=excluded.description,price=excluded.price,sort=excluded.sort,is_addon=excluded.is_addon,needs_review=excluded.needs_review,source_name=excluded.source_name',p.id,p.categoryId,p.name,p.description,p.price,p.sort,+p.isAddon,+p.needsReview,p.sourceName)),
   ...Object.entries(data.sort).map(([productId,sort])=>q('UPDATE products SET sort=? WHERE id=?',sort,productId)),
   q('INSERT INTO imports VALUES(?,?)','menu-drinks-fix-2026-12-06',now)
  ]);
 }
 if(!done.has('client-feedback-2026-12-06')){
  const data=clientFeedback as unknown as {addons:Record<string,{name:string;price:number}>;addonCategories:string[];products:Record<string,{name:string;description:string}>;settings:{address:string}};
  const addonIds=Object.keys(data.addons),marks=(n:number)=>Array(n).fill('?').join(',');
  await d.batch([
   ...Object.entries(data.addons).map(([id,a])=>q('UPDATE products SET name=?,price=?,available=1,archived=0 WHERE id=? AND is_addon=1',a.name,a.price,id)),
   q(`INSERT OR IGNORE INTO product_addons(product_id,addon_id) SELECT p.id,a.id FROM products p JOIN products a ON a.id IN (${marks(addonIds.length)}) AND a.is_addon=1 WHERE p.is_addon=0 AND p.archived=0 AND p.category_id IN (${marks(data.addonCategories.length)})`,...addonIds,...data.addonCategories),
   ...Object.entries(data.products).map(([id,p])=>q('UPDATE products SET name=?,description=? WHERE id=?',p.name,p.description,id)),
   q("UPDATE settings SET json=json_set(json,'$.address',?) WHERE id=1",data.settings.address),
   q('INSERT INTO imports VALUES(?,?)','client-feedback-2026-12-06',now)
  ]);
 }
 if(!done.has('flavors-2026-12-06')){
  const data=flavorsImport as unknown as {products:Record<string,{description:string;flavors:Flavors}>;settings:{mapsUrl:string}};
  await d.batch([
   ...Object.entries(data.products).map(([id,p])=>q('UPDATE products SET description=?,flavors_json=? WHERE id=?',p.description,JSON.stringify(p.flavors),id)),
   q("UPDATE settings SET json=json_set(json,'$.mapsUrl',?) WHERE id=1",data.settings.mapsUrl),
   q('INSERT INTO imports VALUES(?,?)','flavors-2026-12-06',now)
  ]);
 }
}

export async function categories():Promise<Category[]>{return (await all<Category>('SELECT * FROM categories ORDER BY sort,name')).map(c=>({...c}));}
function parseFlavors(raw:string):Flavors|null{if(!raw)return null;try{const v=JSON.parse(raw);return Number.isInteger(v?.pick)&&Array.isArray(v?.options)?{pick:v.pick,options:v.options.map(String)}:null;}catch{return null;}}
export async function products(includeArchived=false):Promise<Product[]>{
 const links=await all<{product_id:string;addon_id:string}>('SELECT * FROM product_addons');
 return (await all<Product&{flavorsJson:string}>(`SELECT id,category_id as categoryId,name,description,price,available,archived,image,illustrative,sort,is_addon as isAddon,needs_review as needsReview,flavors_json as flavorsJson FROM products p ${includeArchived?'':'WHERE archived=0'} ORDER BY (SELECT c.sort FROM categories c WHERE c.id=p.category_id),p.sort,p.name`)).map(({flavorsJson,...p})=>({...p,flavors:parseFlavors(flavorsJson),available:!!p.available,archived:!!p.archived,illustrative:!!p.illustrative,isAddon:!!p.isAddon,needsReview:!!p.needsReview,addonIds:links.filter(l=>l.product_id===p.id).map(l=>l.addon_id)}));
}
export async function zones():Promise<Zone[]>{return (await all<Zone>('SELECT * FROM zones ORDER BY city,neighborhood')).map(z=>({...z,active:!!z.active}));}
export async function settings():Promise<Settings>{const row=await first<{json:string}>('SELECT json FROM settings WHERE id=1');if(!row)throw new Error('Configurações ausentes.');const {pixQrImage:_qr,pixCopyPaste:_copy,...business}=JSON.parse(row.json);return {...business,pixKey:'51981436791',autoStart:business.autoStart??true};}
export type OrderRow={id:string;number:number;payment_status:string;status:string;fulfillment:string;customer:string;quote:string;created_at:string;review_required:number;payment_json?:string|null;checkout_url?:string|null;accepted_at?:string|null;ready_at?:string|null;departed_at?:string|null;completed_at?:string|null;pix_claimed_at?:string|null};
export function toOrder(row:OrderRow):Order{return {id:row.id,number:row.number,paymentStatus:row.payment_status,status:row.status,fulfillment:row.fulfillment,customer:JSON.parse(row.customer) as OrderInput['customer'],quote:JSON.parse(row.quote) as Quote,createdAt:row.created_at,reviewRequired:!!row.review_required,payment:row.payment_json?JSON.parse(row.payment_json):null,acceptedAt:row.accepted_at??null,readyAt:row.ready_at??null,departedAt:row.departed_at??null,completedAt:row.completed_at??null,pixClaimedAt:row.pix_claimed_at??null,trackUrl:row.checkout_url?.startsWith('/pedido/')?row.checkout_url:null};}
export async function orders():Promise<Order[]>{return (await all<OrderRow>('SELECT * FROM orders ORDER BY number DESC LIMIT 500')).map(toOrder);}

export async function orderById(id:string):Promise<Order|undefined>{const row=await first<OrderRow>('SELECT * FROM orders WHERE id=?',id);return row?toOrder(row):undefined;}
export async function ordersBetween(start:string,end:string):Promise<Order[]>{return (await all<OrderRow>('SELECT * FROM orders WHERE created_at>=? AND created_at<? ORDER BY number DESC',start,end)).map(toOrder);}
