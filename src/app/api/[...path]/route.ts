import {NextResponse} from 'next/server';
import {z} from 'zod';
import {randomUUID,createHash} from 'node:crypto';
import {connectCloudflareDatabase,later} from '@/server/cloudflare';
import {categories,products,zones,settings,orders,toOrder,first,run,batch,stmt,type OrderRow} from '@/server/db';
import {AppError,quoteSchema,quote,shopStatus} from '@/server/rules';
import {requireAdmin,login,logout,checkOrigin,hash} from '@/server/auth';
import {checkout,paymentConfig,webhook} from '@/server/payments';
import {dailyReport,reportCsv} from '@/server/daily-report';
import {periodReport} from '@/server/reports';
import {activeOrders,advanceOrder,claimPix,confirmPayment,releaseQueue} from '@/server/orders';
import {courierAdvance,courierOrders,courierToken,requireCourier} from '@/server/courier';
import {notify,pushPublicKey,subscribe} from '@/server/push';
import {applyStarter,removeOffer,saveIngredient,saveMove,saveOffer,saveRecipe,stockOverview} from '@/server/stock';
import type {Settings} from '@/lib/types';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const string=z.string().trim();
const productSchema=z.object({id:string.optional(),categoryId:string.min(1),name:string.min(2).max(120),description:string.max(800).default(''),price:z.number().int().min(0).max(1000000),available:z.boolean(),archived:z.boolean().default(false),image:z.union([z.literal(''),z.string().regex(/^\/api\/images\/[a-f0-9]{24}$/),z.url().refine(v=>v.startsWith('https://'),'Use uma imagem HTTPS.')]).default(''),illustrative:z.boolean().default(true),sort:z.number().int().min(0).max(10000).default(0),isAddon:z.boolean().default(false),needsReview:z.boolean().default(false),addonIds:z.array(string).max(20).default([]),flavors:z.object({pick:z.number().int().min(1).max(10),options:z.array(string.min(1).max(40)).min(1).max(12)}).refine(f=>new Set(f.options).size===f.options.length,'Sabores repetidos.').refine(f=>f.pick<=f.options.length,'A quantidade de sabores não pode passar do número de opções.').nullable().default(null)});
// Fotos do painel: já reduzidas no navegador; aqui só conferimos tipo, tamanho e assinatura do arquivo.
const IMAGE_MAX=1_000_000;
const imageTypes:Record<string,(b:Uint8Array)=>boolean>={'image/webp':b=>String.fromCharCode(...b.slice(0,4))==='RIFF'&&String.fromCharCode(...b.slice(8,12))==='WEBP','image/jpeg':b=>b[0]===0xff&&b[1]===0xd8&&b[2]===0xff,'image/png':b=>b[0]===0x89&&b[1]===0x50&&b[2]===0x4e&&b[3]===0x47};
const zoneSchema=z.object({id:string.optional(),city:string.min(2).max(80),neighborhood:string.min(2).max(80),fee:z.number().int().min(0).max(100000),active:z.boolean()});
const hourSchema=z.object({day:z.number().int().min(0).max(6),opens:z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),closes:z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),closed:z.boolean()}).refine(h=>h.closed||h.opens<h.closes,'Fechamento deve ser após a abertura.');
const settingsSchema=z.object({address:string.min(5).max(200).optional(),mapsUrl:z.union([z.literal(''),z.url().refine(v=>/^https:\/\/(www\.)?(google\.[a-z.]+\/maps|maps\.google\.[a-z.]+|maps\.app\.goo\.gl|goo\.gl\/maps)/.test(v),'Use um link do Google Maps.')]).optional(),estimatedMinutes:z.number().int().min(10).max(240),temporarilyClosed:z.boolean(),autoStart:z.boolean().optional(),hours:z.array(hourSchema).length(7).refine(h=>new Set(h.map(x=>x.day)).size===7)});
async function handle(req:Request,{params}:{params:Promise<{path:string[]}>}){
 try{
 connectCloudflareDatabase();
 const path=(await params).path.join('/'),method=req.method;
 if(path==='stripe/webhook'&&method==='POST')return json(await webhook(await req.text(),req.headers.get('stripe-signature')||''));
 if(method!=='GET')checkOrigin(req);
 if(method==='GET'&&path==='catalog'){const [list,s,cats,zs]=await Promise.all([products(),settings(),categories(),zones()]);return json({categories:cats,products:list.filter(p=>!p.isAddon),addons:list.filter(p=>p.isAddon),zones:zs.filter(z=>z.active),settings:s,status:shopStatus(s),payments:paymentConfig()});}
 if(path==='quote'&&method==='POST')return json(quote(quoteSchema.parse(await body(req)),await products(),await zones()));
 if(path==='checkout'&&method==='POST')return json(await checkout(await body(req)));
 if(path.startsWith('images/')&&method==='GET'){const id=path.slice(7);if(!/^[a-f0-9]{24}$/.test(id))throw new AppError('Imagem não encontrada.',404);const row=await first<{mime:string;data:string}>('SELECT mime,data FROM images WHERE id=?',id);if(!row)throw new AppError('Imagem não encontrada.',404);return new Response(Buffer.from(row.data,'base64'),{headers:{'Content-Type':row.mime,'Cache-Control':'public, max-age=31536000, immutable','X-Content-Type-Options':'nosniff'}});}
 if(path==='push/key'&&method==='GET')return json({key:await pushPublicKey()});
 if(path.startsWith('order/')){
 const [,token,action]=path.split('/');if(!/^[a-f0-9]{64}$/.test(token))throw new AppError('Pedido não encontrado.',404);
 const find=async()=>{const row=await first<OrderRow>('SELECT * FROM orders WHERE token_hash=?',hash(token));if(!row)throw new AppError('Pedido não encontrado.',404);return toOrder(row);};
 let order=await find();
 if(!action&&method==='GET'){if(order.status==='queued'){const moved=await releaseQueue();if(moved.length){later(notify(moved));order=await find();}}return json(order);}
 if(action==='pix-paid'&&method==='POST'){await claimPix(order.id);return json({ok:true});}
 if(action==='push'&&method==='POST'){await subscribe(order.id,z.object({endpoint:z.string().max(1000)}).parse(await body(req)).endpoint);return json({ok:true});}
 }
 if(path.startsWith('courier/')){
 const [,token,action]=path.split('/');await requireCourier(token);
 if(!action&&method==='GET')return json({orders:await courierOrders(),address:(await settings()).address});
 if((action==='depart'||action==='deliver')&&method==='POST'){
 const {ids}=z.object({ids:z.array(z.string().min(1)).min(1).max(20)}).parse(await body(req)),moved=[];
 try{for(const id of ids)moved.push(await courierAdvance(id,action==='depart'?'out_for_delivery':'completed'));}finally{if(moved.length)later(notify(moved));}
 return json({ok:true});
 }
 }
 if(path==='auth/login'&&method==='POST'){const input=z.object({email:z.email(),password:z.string().min(1).max(200)}).parse(await body(req));const session=await login(input.email,input.password);const response=json({email:session.email});response.cookies.set('trailer_session',session.token,{httpOnly:true,sameSite:'strict',secure:new URL(req.url).protocol==='https:',path:'/',maxAge:28800});return response;}
 if(path==='auth/logout'&&method==='POST'){await logout(req);const response=json({ok:true});response.cookies.set('trailer_session','',{httpOnly:true,path:'/',maxAge:0});return response;}
 if(path==='auth/me')return json(await requireAdmin(req));
 if(path.startsWith('admin/')){
 await requireAdmin(req);
 if(path==='admin/live'&&method==='GET'){
 const moved=await releaseQueue();if(moved.length)later(notify(moved));
 const [active,s,stock]=await Promise.all([activeOrders(),settings(),stockOverview()]);
 return json({orders:active,shop:shopStatus(s),paused:s.temporarilyClosed,estimatedMinutes:s.estimatedMinutes,alerts:stock.ingredients.filter(i=>!i.archived&&(i.status==='low'||i.status==='out')).map(i=>({id:i.id,name:i.name,status:i.status}))});
 }
 if(path==='admin/pause'&&method==='POST'){const {paused}=z.object({paused:z.boolean()}).parse(await body(req));await run("UPDATE settings SET json=json_set(json,'$.temporarilyClosed',json(?)) WHERE id=1",String(paused));return json({ok:true});}
 if(path==='admin/courier'){if(method==='GET')return json({path:'/entrega/'+await courierToken()});if(method==='POST')return json({path:'/entrega/'+await courierToken(true)});}
 if(path==='admin/report'&&method==='GET')return json(await periodReport(new URL(req.url).searchParams.get('days')==='30'?30:7));
 if(path==='admin/stock'&&method==='GET')return json(await stockOverview());
 if(path==='admin/stock/ingredients'&&method==='POST')return json(await saveIngredient(await body(req)));
 if(path==='admin/stock/moves'&&method==='POST')return json(await saveMove(await body(req)));
 if(path==='admin/stock/prices'&&method==='POST')return json(await saveOffer(await body(req)));
 if(path.startsWith('admin/stock/prices/')&&method==='DELETE')return json(await removeOffer(path.slice('admin/stock/prices/'.length)));
 if(path.startsWith('admin/stock/recipes/')&&method==='POST')return json(await saveRecipe(path.slice('admin/stock/recipes/'.length),await body(req)));
 if(path==='admin/stock/starter'&&method==='POST')return json(await applyStarter());
 if(path==='admin/daily'&&method==='GET'){const report=await dailyReport(new URL(req.url).searchParams.get('date')||undefined);if(new URL(req.url).searchParams.get('format')==='csv')return new Response(reportCsv(report),{headers:{'Content-Type':'text/csv; charset=utf-8','Content-Disposition':'attachment; filename="pedidos-'+report.date+'.csv"','Cache-Control':'no-store'}});return json(report);}
 if(path==='admin/data'&&method==='GET'){const [cats,prods,zs,s]=await Promise.all([categories(),products(true),zones(),settings()]);return json({categories:cats,products:prods,zones:zs,settings:s,payments:paymentConfig()});}
 if(path==='admin/images'&&method==='POST'){
 const mime=(req.headers.get('content-type')||'').split(';')[0].trim();const check=imageTypes[mime];if(!check)throw new AppError('Envie uma foto em JPG, PNG ou WebP.');
 if(Number(req.headers.get('content-length')||0)>IMAGE_MAX)throw new AppError('Foto muito grande.',413);
 const bytes=new Uint8Array(await req.arrayBuffer());if(!bytes.length||bytes.length>IMAGE_MAX)throw new AppError(bytes.length?'Foto muito grande.':'Foto vazia.',bytes.length?413:400);if(!check(bytes))throw new AppError('O arquivo não parece ser uma foto válida.');
 const id=createHash('sha256').update(bytes).digest('hex').slice(0,24);
 await run('INSERT OR IGNORE INTO images(id,mime,data,size,created_at) VALUES(?,?,?,?,?)',id,mime,Buffer.from(bytes).toString('base64'),bytes.length,new Date().toISOString());return json({url:'/api/images/'+id});
 }
 if(path==='admin/products'&&method==='POST'){
 const p=productSchema.parse(await body(req)),id=p.id||randomUUID();
 if(!(await categories()).some(c=>c.id===p.categoryId))throw new AppError('Categoria não encontrada.');
 if(p.isAddon&&p.addonIds.length)throw new AppError('Adicionais não podem conter outros adicionais.');
 const all=await products(true);
 if(p.addonIds.some(a=>a===id||!all.some(x=>x.id===a&&x.isAddon&&!x.archived)))throw new AppError('Adicional inválido.');
 const old=all.find(x=>x.id===id);if(old&&old.isAddon!==p.isAddon)throw new AppError('Não é possível converter um produto existente em adicional.');
 if(p.isAddon&&p.flavors)throw new AppError('Adicionais não têm escolha de sabores.');
 await batch([stmt(`INSERT INTO products(id,category_id,name,description,price,available,archived,image,illustrative,sort,is_addon,needs_review,flavors_json) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET category_id=excluded.category_id,name=excluded.name,description=excluded.description,price=excluded.price,available=excluded.available,archived=excluded.archived,image=excluded.image,illustrative=excluded.illustrative,sort=excluded.sort,needs_review=excluded.needs_review,flavors_json=excluded.flavors_json`,id,p.categoryId,p.name,p.description,p.price,+p.available,+p.archived,p.image,+p.illustrative,p.sort,+p.isAddon,+p.needsReview,p.flavors?JSON.stringify(p.flavors):''),stmt('DELETE FROM product_addons WHERE product_id=?',id),...p.addonIds.map(a=>stmt('INSERT INTO product_addons VALUES(?,?)',id,a))]);return json({id});
 }
 if(path.startsWith('admin/products/')&&method==='DELETE'){
 const id=path.slice('admin/products/'.length);if(!(await products(true)).some(p=>p.id===id))throw new AppError('Produto não encontrado.',404);
 const referenced=(await orders()).some(o=>o.quote.items.some(i=>i.productId===id||i.addons.some(a=>a.id===id)));
 // All historical snapshots, including orders older than the dashboard window, protect deletion.
 const historical=await first('SELECT 1 FROM orders WHERE EXISTS (SELECT 1 FROM json_each(quote,\'$.items\') item WHERE json_extract(item.value,\'$.productId\')=? OR EXISTS (SELECT 1 FROM json_each(item.value,\'$.addons\') addon WHERE json_extract(addon.value,\'$.id\')=?)) LIMIT 1',id,id);
 if(referenced||historical)await run('UPDATE products SET archived=1,available=0 WHERE id=?',id);else await batch([stmt('DELETE FROM product_addons WHERE product_id=? OR addon_id=?',id,id),stmt('DELETE FROM recipes WHERE product_id=?',id),stmt('DELETE FROM products WHERE id=?',id)]);return json({archived:!!historical||referenced});
 }
 if(path==='admin/categories'&&method==='POST'){const c=z.object({id:string.optional(),name:string.min(2).max(60),sort:z.number().int().min(0).max(1000)}).parse(await body(req));const id=c.id||randomUUID();await run('INSERT INTO categories VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,sort=excluded.sort',id,c.name,c.sort);return json({id});}
 if(path.startsWith('admin/categories/')&&method==='DELETE'){const id=path.slice('admin/categories/'.length);if(await first('SELECT id FROM products WHERE category_id=? LIMIT 1',id))throw new AppError('Mova os produtos desta categoria antes de excluí-la.',409);await run('DELETE FROM categories WHERE id=?',id);return json({ok:true});}
 if(path==='admin/zones'&&method==='POST'){const v=zoneSchema.parse(await body(req)),id=v.id||randomUUID();await run('INSERT INTO zones VALUES(?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET city=excluded.city,neighborhood=excluded.neighborhood,fee=excluded.fee,active=excluded.active',id,v.city,v.neighborhood,v.fee,+v.active);return json({id});}
 if(path==='admin/settings'&&method==='POST'){const v=settingsSchema.parse(await body(req));await run('UPDATE settings SET json=? WHERE id=1',JSON.stringify({...(await settings()),...v} satisfies Settings));return json({ok:true});}
 if(path.startsWith('admin/payment/')&&method==='POST'){later(notify([await confirmPayment(path.slice('admin/payment/'.length))]));return json({ok:true});}
 if(path.startsWith('admin/orders/')&&method==='POST'){const v=z.object({status:string,collect:z.boolean().default(false)}).parse(await body(req));later(notify([await advanceOrder(path.slice('admin/orders/'.length),v.status,{collect:v.collect})]));return json({ok:true});}
 }
 throw new AppError('Página não encontrada.',404);
 }catch(error){if(error instanceof z.ZodError)return json({error:error.issues[0]?.message||'Revise os campos informados.'},400);if(error instanceof AppError)return json({error:error.message},error.status);console.error('[api]',error instanceof Error?error.name+': '+error.message:'unknown');return json({error:'Não foi possível concluir agora. Tente novamente.'},500);}
}
async function body(req:Request){const raw=await req.text();if(raw.length>100000)throw new AppError('Solicitação muito grande.',413);try{return JSON.parse(raw);}catch{throw new AppError('Dados inválidos.');}}
function json(value:unknown,status=200){return NextResponse.json(value,{status,headers:{'Cache-Control':'no-store'}});}
export {handle as GET,handle as POST,handle as DELETE};
