export type Category = {id:string; name:string; sort:number};
export type Product = {id:string; categoryId:string; name:string; description:string; price:number; available:boolean; archived:boolean; image:string; illustrative:boolean; sort:number; isAddon:boolean; needsReview:boolean; addonIds:string[]; flavors:Flavors|null};
// Escolha de sabores: o cliente marca exatamente `pick` opções de `options`.
export type Flavors = {pick:number; options:string[]};
export type Zone = {id:string; city:string; neighborhood:string; fee:number; active:boolean};
export type Hours = {day:number; opens:string; closes:string; closed:boolean};
export type Settings = {name:string; phone:string; address:string; mapsUrl?:string; whatsapp:string; instagram:string; estimatedMinutes:number; temporarilyClosed:boolean; hours:Hours[]; pixKey:string; autoStart:boolean};
export type Catalog = {categories:Category[]; products:Product[]; addons:Product[]; zones:Zone[]; settings:Settings; status:{open:boolean; message:string}; payments:{enabled:boolean; pix:boolean; testMode:boolean}};
export type CartItem = {key:string; productId:string; quantity:number; addonIds:string[]; flavors:string[]; note:string; name:string; unitPrice:number};
export type PaymentChoice = {method:'card';cardType:'credit'|'debit'|'food'|'meal';banrisul:boolean}|{method:'pix'}|{method:'cash';needsChange:boolean;changeFor?:number};
export type OrderInput = {items:Pick<CartItem,'productId'|'quantity'|'addonIds'|'flavors'|'note'>[]; fulfillment:'delivery'|'pickup'; zoneId?:string; customer:{name:string; phone:string; street?:string; number?:string; complement?:string}; queueWhenClosed?:boolean; payment:PaymentChoice; expectedTotal:number; requestId:string};
export type Quote = {items:{productId:string; name:string; quantity:number; unitPrice:number; addons:{id:string;name:string;price:number}[]; flavors?:string[]; note:string; total:number}[]; subtotal:number; deliveryFee:number; total:number; zone:Zone|null};
export type Order = {id:string; number:number; paymentStatus:string; status:string; fulfillment:string; customer:OrderInput['customer']; quote:Quote; createdAt:string; reviewRequired:boolean; payment:PaymentChoice|null; acceptedAt:string|null; readyAt:string|null; departedAt:string|null; completedAt:string|null; pixClaimedAt:string|null; trackUrl:string|null};
export type CourierOrder = {id:string; number:number; status:string; customer:OrderInput['customer']; neighborhood:string; city:string; items:string[]; total:number; payment:PaymentChoice|null; paid:boolean; trackUrl:string|null};
// Link "Como chegar": o do painel (ficha do Google Maps) ou uma busca pelo endereço.
export const mapsUrl=(s:Pick<Settings,'address'|'mapsUrl'>)=>s.mapsUrl||'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(s.address.replace(/·/g,','));
export const money=(value:number)=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(value/100);
export const normalize=(value:string)=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();

export function paymentDescription(p:PaymentChoice|null|undefined,total:number){
 if(!p)return 'Pagamento online anterior';
 if(p.method==='pix')return 'Pix · chave telefone 51981436791';
 if(p.method==='card')return ({credit:'Cartão de crédito',debit:'Cartão de débito',food:'Cartão alimentação',meal:'Cartão refeição'}[p.cardType])+(p.banrisul?' · Banrisul (somente débito)':'');
 return p.needsChange?'Dinheiro · pagar com '+money(p.changeFor!)+' · troco '+money(p.changeFor!-total):'Dinheiro · sem troco';
}

export function businessDate(now=new Date()){
 const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now);
 const value=(type:string)=>parts.find(p=>p.type===type)!.value;return value('year')+'-'+value('month')+'-'+value('day');
}
export function orderStatusLabel(order:Pick<Order,'status'|'fulfillment'>){
 if(order.status==='ready')return order.fulfillment==='pickup'?'Pronto para busca':order.fulfillment==='delivery'?'Pronto para entrega':'Pronto para servir';
 if(order.status==='completed')return order.fulfillment==='delivery'?'Entregue / recebido pelo cliente':order.fulfillment==='pickup'?'Retirado pelo cliente':'Servido / concluído';
 return ({queued:'Na fila para abertura',received:'Pedido recebido',preparing:'Em preparo',out_for_delivery:'Pedido a caminho',cancelled:'Cancelado'} as Record<string,string>)[order.status]||order.status;
}
export type DailyReport={date:string;orders:Order[];totals:{count:number;active:number;queued:number;completed:number;cancelled:number;paidCount:number;received:number;pending:number;cancelledAmount:number;cancelledPaid:number;subtotal:number;deliveryFees:number};byStatus:{status:string;count:number}[];byPayment:{method:string;count:number;total:number}[];products:{name:string;quantity:number;total:number}[];avgMinutes?:number|null;previous?:{label:string;count:number;received:number;avgMinutes:number|null}};
// Mensagem pronta no WhatsApp do cliente; quem envia é a equipe, com um toque.
export function whatsappLink(phone:string,text:string){const digits=phone.replace(/\D/g,'');return 'https://wa.me/'+(digits.length<=11?'55'+digits:digits)+'?text='+encodeURIComponent(text);}
export function statusMessage(o:{number:number;status:string;fulfillment:string;customer:{name:string}},link:string){
 const hi=`Oi, ${o.customer.name.split(' ')[0]}! Aqui é do Trailer do Alemão. `;
 const text=o.status==='out_for_delivery'?`Seu pedido #${o.number} saiu para entrega.`:o.status==='ready'?(o.fulfillment==='pickup'?`Seu pedido #${o.number} está pronto. Pode vir buscar!`:`Seu pedido #${o.number} está pronto e já vai sair para entrega.`):o.status==='preparing'?`Seu pedido #${o.number} já está em preparo.`:`Sobre o seu pedido #${o.number}:`;
 return hi+text+(link?' Acompanhe aqui: '+link:'');
}
export const addressLine=(c:OrderInput['customer'],neighborhood='',city='')=>[[c.street,c.number].filter(Boolean).join(', '),neighborhood,city].filter(Boolean).join(' · ');
// Estoque: quantidades inteiras na unidade base (un, g, ml); valores em centavos.
export type Unit='un'|'g'|'ml';
export type SupplierPrice={id:string;ingredientId:string;supplier:string;packLabel:string;packQty:number;price:number;kind:'purchase'|'offer';validUntil:string|null;createdAt:string};
export type Ingredient={id:string;name:string;unit:Unit;minStock:number;archived:boolean;counted:boolean;stock:number;committed:number;dailyUse:number;coverDays:number|null;status:'uncounted'|'out'|'low'|'ok';unitCost:number|null;best:SupplierPrice|null;deal:number|null;buy:{quantity:number;packs:number|null;cost:number|null}|null;prices:SupplierPrice[]};
export type RecipeRow={productId:string;ingredientId:string;flavor:string;quantity:number;estimated:boolean};
export type ProductCost={productId:string;cost:number|null;margin:number|null;missing:string[]};
export type StockOverview={ingredients:Ingredient[];recipes:RecipeRow[];costs:ProductCost[]};
export type PeriodReport={days:{date:string;count:number;received:number}[];totals:{count:number;received:number;average:number;cancelled:number;avgMinutes:number|null};products:{productId:string;name:string;quantity:number;total:number;margin:number|null}[];hours:{hour:number;count:number}[]};
export const amount=(value:number,unit:Unit)=>{const n=(v:number,d:number)=>v.toLocaleString('pt-BR',{maximumFractionDigits:d});return unit==='un'?n(value,0)+' un':Math.abs(value)>=1000?n(value/1000,2)+(unit==='g'?' kg':' L'):n(value,0)+' '+unit;};
export const minutesBetween=(from:string,to:string|number)=>Math.max(0,Math.round((new Date(to).getTime()-new Date(from).getTime())/60000));
// Próximo toque da equipe em cada pedido: sempre um só botão principal.
export type Step={kind:'pay'}|{kind:'move';status:string;collect?:boolean};
export function nextStep(o:Pick<Order,'status'|'fulfillment'|'payment'|'paymentStatus'>):Step|null{
 const paid=o.paymentStatus==='paid',pixDue=!paid&&o.payment?.method==='pix',leaving=o.fulfillment==='delivery';
 if(o.status==='queued')return {kind:'move',status:'received'};
 if(o.status==='received')return pixDue?{kind:'pay'}:{kind:'move',status:'preparing'};
 if(o.status==='preparing')return {kind:'move',status:'ready'};
 if(o.status==='ready'&&leaving)return {kind:'move',status:'out_for_delivery'};
 if(o.status==='ready'||o.status==='out_for_delivery')return pixDue?{kind:'pay'}:{kind:'move',status:'completed',collect:!paid};
 return null;
}
export function stepLabel(o:Pick<Order,'status'|'fulfillment'|'quote'>,step:Step){
 const total=money(o.quote.total);
 if(step.kind==='pay')return 'Recebi o Pix de '+total;
 if(step.status==='completed')return step.collect?`Entregue, recebi ${total}`:o.fulfillment==='pickup'?'Cliente retirou':'Entregue';
 return ({received:'Aceitar da fila',preparing:'Iniciar preparo',ready:'Pronto',out_for_delivery:'Saiu para entrega'} as Record<string,string>)[step.status];
}
// "2,5 kg", "500 g", "1 L" ou só o número na unidade base. Devolve null quando não dá para entender.
export function parseAmount(text:string,unit:Unit):number|null{
 const match=text.trim().toLowerCase().match(/^(\d+(?:[.,]\d+)?)\s*(kg|g|l|ml|un)?$/);if(!match)return null;
 const suffix=match[2]||unit,scale=({kg:['g',1000],g:['g',1],l:['ml',1000],ml:['ml',1],un:['un',1]} as Record<string,[Unit,number]>)[suffix];
 if(scale[0]!==unit)return null;
 const value=Number(match[1].replace(',','.'))*scale[1];return Math.abs(value-Math.round(value))<1e-6?Math.round(value):null;
}
export const parseMoney=(text:string)=>{const clean=text.trim().replace(/^R\$\s*/,'');const v=/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(clean)?clean.replaceAll('.',''):clean;return /^\d+([.,]\d{1,2})?$/.test(v)?Math.round(Number(v.replace(',','.'))*100):null;};
// Preço comparável entre embalagens: por kg, por litro ou por unidade.
export const perUnit=(unitCost:number,unit:Unit)=>unit==='un'?money(unitCost)+'/un':money(unitCost*1000)+(unit==='g'?'/kg':'/L');
