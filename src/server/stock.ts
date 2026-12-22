import {z} from 'zod';
import {all,batch,first,products,run,stmt} from './db';
import {AppError} from './rules';
import {businessDate,type Ingredient,type ProductCost,type Quote,type RecipeRow,type StockOverview,type SupplierPrice,type Unit} from '../lib/types';
import starter from '../../data/stock-starter.json';
const DAY=86400000,text=z.string().trim(),positive=z.number().int().positive().max(10_000_000);
export const ingredientSchema=z.object({id:text.optional(),name:text.min(2).max(80),unit:z.enum(['un','g','ml']),minStock:z.number().int().min(0).max(10_000_000),archived:z.boolean().default(false)});
export const priceSchema=z.object({ingredientId:text.min(1),supplier:text.min(2).max(80),packLabel:text.max(60).default(''),packQty:positive,price:positive,validUntil:z.string().regex(/^\d{4}-\d{2}-\d{2}$/,'Informe uma data válida.').nullable().default(null)});
export const moveSchema=z.discriminatedUnion('kind',[
 z.object({kind:z.literal('count'),ingredientId:text.min(1),quantity:z.number().int().min(0).max(10_000_000)}),
 z.object({kind:z.literal('loss'),ingredientId:text.min(1),quantity:positive,note:text.max(120).default('')}),
 z.object({kind:z.literal('purchase'),packs:z.number().int().min(1).max(1000),...priceSchema.omit({validUntil:true}).shape})
]);
export const recipeSchema=z.object({rows:z.array(z.object({ingredientId:text.min(1),flavor:text.max(40).default(''),quantity:positive})).max(60)});

export async function recipes():Promise<RecipeRow[]>{return (await all<RecipeRow>('SELECT product_id productId,ingredient_id ingredientId,flavor,quantity,estimated FROM recipes')).map(r=>({...r,estimated:!!r.estimated}));}
// Soma o que um pedido gasta: receita do produto, sabores escolhidos e adicionais.
export function consumption(quote:Quote,rows:RecipeRow[]):{ingredientId:string;quantity:number}[]{
 const used=new Map<string,number>();
 const add=(productId:string,times:number,flavors:string[]=[])=>{for(const r of rows)if(r.productId===productId&&(!r.flavor||flavors.includes(r.flavor)))used.set(r.ingredientId,(used.get(r.ingredientId)||0)+r.quantity*times);};
 for(const item of quote.items){add(item.productId,item.quantity,item.flavors);for(const addon of item.addons)add(addon.id,item.quantity);}
 return [...used].map(([ingredientId,quantity])=>({ingredientId,quantity}));
}
export const consumptionFor=async(quote:Quote)=>consumption(quote,await recipes());

const unitPrice=(p:Pick<SupplierPrice,'price'|'packQty'>)=>p.price/p.packQty;
export async function stockOverview(now=new Date()):Promise<StockOverview>{
 const since=new Date(now.getTime()-14*DAY).toISOString(),today=businessDate(now);
 const [items,sums,rows,prices,waiting,menu]=await Promise.all([
  all<{id:string;name:string;unit:Unit;min_stock:number;archived:number}>('SELECT * FROM ingredients ORDER BY name COLLATE NOCASE'),
  all<{id:string;stock:number;counted:number;used:number;firstSale:string|null}>("SELECT ingredient_id id,SUM(delta) stock,MAX(kind IN('count','purchase')) counted,COALESCE(-SUM(CASE WHEN kind='sale' AND created_at>=? THEN delta END),0) used,MIN(CASE WHEN kind='sale' THEN created_at END) firstSale FROM stock_moves GROUP BY ingredient_id",since),
  recipes(),
  all<SupplierPrice>('SELECT id,ingredient_id ingredientId,supplier,pack_label packLabel,pack_qty packQty,price,kind,valid_until validUntil,created_at createdAt FROM supplier_prices WHERE created_at>=? ORDER BY created_at DESC',new Date(now.getTime()-180*DAY).toISOString()),
  all<{quote:string}>("SELECT quote FROM orders WHERE status IN('queued','received')"),
  products()
 ]);
 const committed=new Map<string,number>();
 for(const row of waiting)for(const use of consumption(JSON.parse(row.quote),rows))committed.set(use.ingredientId,(committed.get(use.ingredientId)||0)+use.quantity);
 const ingredients:Ingredient[]=items.map(item=>{
  const sum=sums.find(s=>s.id===item.id),stock=sum?.stock||0,counted=!!sum?.counted,held=committed.get(item.id)||0,free=stock-held;
  // Média dos últimos 14 dias; antes disso, divide pelos dias desde a primeira venda.
  const days=sum?.firstSale?Math.min(14,Math.max(1,Math.ceil((now.getTime()-new Date(sum.firstSale).getTime())/DAY))):14;
  const dailyUse=(sum?.used||0)/days,coverDays=counted&&dailyUse>0?Math.max(0,free)/dailyUse:null;
  const own=prices.filter(p=>p.ingredientId===item.id);
  // Compra vale 60 dias como referência; oferta vale até a data informada ou por 15 dias.
  const current=own.filter(p=>p.kind==='offer'&&p.validUntil?p.validUntil>=today:now.getTime()-new Date(p.createdAt).getTime()<=(p.kind==='offer'?15:60)*DAY);
  const best=current.length?current.reduce((a,b)=>unitPrice(b)<unitPrice(a)?b:a):null;
  const others=best?own.filter(p=>p.id!==best.id&&now.getTime()-new Date(p.createdAt).getTime()<=90*DAY):[];
  const usual=others.length?others.reduce((s,p)=>s+unitPrice(p),0)/others.length:null;
  const saving=best&&usual?1-unitPrice(best)/usual:0;
  const status=!counted?'uncounted':free<=0?'out':free<=item.min_stock||coverDays!==null&&coverDays<2?'low':'ok';
  const missing=Math.ceil(Math.max(item.min_stock,dailyUse*7)-free);
  const packs=best?Math.ceil(missing/best.packQty):null;
  const lastPurchase=own.find(p=>p.kind==='purchase')||best;
  return {id:item.id,name:item.name,unit:item.unit,minStock:item.min_stock,archived:!!item.archived,counted,stock,committed:held,dailyUse,coverDays,status,unitCost:lastPurchase?unitPrice(lastPurchase):null,best,deal:saving>=.1?saving:null,buy:counted&&!item.archived&&(status==='low'||status==='out')&&missing>0?{quantity:packs&&best?packs*best.packQty:missing,packs,cost:packs&&best?packs*best.price:null}:null,prices:own.slice(0,20)};
 });
 const costs:ProductCost[]=menu.map(p=>{
  const own=rows.filter(r=>r.productId===p.id),missing=new Set<string>();let cost=0;
  for(const r of own){
   const ingredient=ingredients.find(i=>i.id===r.ingredientId);
   if(!ingredient||ingredient.unitCost===null){missing.add(ingredient?.name||'?');continue;}
   // Sabor escolhido pelo cliente: usa a média entre as opções.
   cost+=ingredient.unitCost*r.quantity*(r.flavor&&p.flavors?p.flavors.pick/p.flavors.options.length:1);
  }
  const known=own.length>0&&!missing.size;
  return {productId:p.id,cost:known?Math.round(cost):null,margin:known&&p.price>0?1-cost/p.price:null,missing:own.length?[...missing]:[]};
 });
 return {ingredients,recipes:rows,costs};
}
async function mustHave(id:string){if(!await first('SELECT id FROM ingredients WHERE id=? AND archived=0',id))throw new AppError('Ingrediente não encontrado.',404);}
const priceRow=(p:{ingredientId:string;supplier:string;packLabel:string;packQty:number;price:number},kind:'purchase'|'offer',validUntil:string|null,at:string)=>stmt('INSERT INTO supplier_prices VALUES(?,?,?,?,?,?,?,?,?)',crypto.randomUUID(),p.ingredientId,p.supplier,p.packLabel,p.packQty,p.price,kind,validUntil,at);
export async function saveIngredient(raw:unknown){
 const v=ingredientSchema.parse(raw),id=v.id||crypto.randomUUID();
 const old=await first<{unit:string}>('SELECT unit FROM ingredients WHERE id=?',id);
 if(old&&old.unit!==v.unit&&await first('SELECT 1 FROM stock_moves WHERE ingredient_id=? UNION SELECT 1 FROM recipes WHERE ingredient_id=? UNION SELECT 1 FROM supplier_prices WHERE ingredient_id=? LIMIT 1',id,id,id))throw new AppError('Este ingrediente já tem receitas, preços ou movimentos. Para mudar a unidade, crie outro.',409);
 await run('INSERT INTO ingredients VALUES(?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,unit=excluded.unit,min_stock=excluded.min_stock,archived=excluded.archived',id,v.name,v.unit,v.minStock,+v.archived);
 return {id};
}
export async function saveMove(raw:unknown,now=new Date()){
 const v=moveSchema.parse(raw),at=now.toISOString();await mustHave(v.ingredientId);
 const move='INSERT INTO stock_moves(id,ingredient_id,delta,kind,note,created_at) ';
 // A contagem grava a diferença calculada no próprio INSERT, para não perder vendas simultâneas.
 if(v.kind==='count')await run(move+"SELECT ?,?,?-COALESCE(SUM(delta),0),'count','Contagem',? FROM stock_moves WHERE ingredient_id=?",crypto.randomUUID(),v.ingredientId,v.quantity,at,v.ingredientId);
 else if(v.kind==='loss')await run(move+"VALUES(?,?,?,'loss',?,?)",crypto.randomUUID(),v.ingredientId,-v.quantity,v.note,at);
 else await batch([stmt(move+"VALUES(?,?,?,'purchase',?,?)",crypto.randomUUID(),v.ingredientId,v.packs*v.packQty,v.supplier,at),priceRow(v,'purchase',null,at)]);
 return {ok:true};
}
export async function saveOffer(raw:unknown,now=new Date()){const v=priceSchema.parse(raw);await mustHave(v.ingredientId);await batch([priceRow(v,'offer',v.validUntil,now.toISOString())]);return {ok:true};}
export async function removeOffer(id:string){await run("DELETE FROM supplier_prices WHERE id=? AND kind='offer'",id);return {ok:true};}
export async function saveRecipe(productId:string,raw:unknown){
 const {rows}=recipeSchema.parse(raw),product=(await products(true)).find(p=>p.id===productId);
 if(!product)throw new AppError('Produto não encontrado.',404);
 if(rows.some(r=>r.flavor&&!product.flavors?.options.includes(r.flavor)))throw new AppError('Um dos sabores não existe mais neste produto.');
 if(new Set(rows.map(r=>r.ingredientId+'|'+r.flavor)).size!==rows.length)throw new AppError('Há um ingrediente repetido na receita.');
 const known=new Set((await all<{id:string}>('SELECT id FROM ingredients')).map(i=>i.id));
 if(rows.some(r=>!known.has(r.ingredientId)))throw new AppError('Ingrediente não encontrado.',404);
 await batch([stmt('DELETE FROM recipes WHERE product_id=?',productId),...rows.map(r=>stmt('INSERT INTO recipes VALUES(?,?,?,?,0)',productId,r.ingredientId,r.flavor,r.quantity))]);
 return {ok:true};
}
// Ponto de partida: ingredientes citados no cardápio com quantidades ESTIMADAS, a conferir pela cozinha.
// Não mexe em receitas já cadastradas nem cria saldo.
export async function applyStarter(){
 const data=starter as unknown as {ingredients:[string,string,Unit][];categories:Record<string,Record<string,number>>;products:Record<string,Record<string,number>>;flavors:Record<string,Record<string,Record<string,number>>>;unitCategory:string};
 const menu=await products(),done=new Set((await recipes()).map(r=>r.productId)),items=[...data.ingredients],rows:[string,string,string,number][]=[];
 const add=(productId:string,list:Record<string,number>|undefined,flavor='')=>{for(const [id,quantity] of Object.entries(list||{}))rows.push([productId,id,flavor,quantity]);};
 let count=0;
 for(const p of menu.filter(p=>!done.has(p.id))){
  const before=rows.length;
  if(p.categoryId===data.unitCategory&&!p.isAddon){items.push(['bebida-'+p.id,p.name,'un']);add(p.id,{['bebida-'+p.id]:1});}
  else{if(!p.isAddon)add(p.id,data.categories[p.categoryId]);add(p.id,data.products[p.id]);for(const [flavor,list] of Object.entries(data.flavors[p.id]||{}))if(p.flavors?.options.includes(flavor))add(p.id,list,flavor);}
  if(rows.length>before)count++;
 }
 const cols=(n:number)=>Array.from({length:n},(_,i)=>`json_extract(value,'$[${i}]')`).join(',');
 await batch([stmt(`INSERT OR IGNORE INTO ingredients(id,name,unit) SELECT ${cols(3)} FROM json_each(?)`,JSON.stringify(items)),stmt(`INSERT OR IGNORE INTO recipes SELECT ${cols(4)},1 FROM json_each(?)`,JSON.stringify(rows))]);return {products:count};
}
