export type Category = {id:string; name:string; sort:number};
export type Product = {id:string; categoryId:string; name:string; description:string; price:number; available:boolean; archived:boolean; image:string; illustrative:boolean; sort:number; isAddon:boolean; needsReview:boolean; addonIds:string[]; flavors:Flavors|null};
// Escolha de sabores: o cliente marca exatamente `pick` opções de `options`.
export type Flavors = {pick:number; options:string[]};
export type Zone = {id:string; city:string; neighborhood:string; fee:number; active:boolean};
export type Hours = {day:number; opens:string; closes:string; closed:boolean};
export type Settings = {name:string; phone:string; address:string; mapsUrl?:string; whatsapp:string; instagram:string; estimatedMinutes:number; temporarilyClosed:boolean; hours:Hours[]; pixKey:string};
export type Catalog = {categories:Category[]; products:Product[]; addons:Product[]; zones:Zone[]; settings:Settings; status:{open:boolean; message:string}; payments:{enabled:boolean; pix:boolean; testMode:boolean}};
export type CartItem = {key:string; productId:string; quantity:number; addonIds:string[]; flavors:string[]; note:string; name:string; unitPrice:number};
export type PaymentChoice = {method:'card';cardType:'credit'|'debit'|'food'|'meal';banrisul:boolean}|{method:'pix'}|{method:'cash';needsChange:boolean;changeFor?:number};
export type OrderInput = {items:Pick<CartItem,'productId'|'quantity'|'addonIds'|'flavors'|'note'>[]; fulfillment:'delivery'|'pickup'; zoneId?:string; customer:{name:string; phone:string; street?:string; number?:string; complement?:string}; queueWhenClosed?:boolean; payment:PaymentChoice; expectedTotal:number; requestId:string};
export type Quote = {items:{productId:string; name:string; quantity:number; unitPrice:number; addons:{id:string;name:string;price:number}[]; flavors?:string[]; note:string; total:number}[]; subtotal:number; deliveryFee:number; total:number; zone:Zone|null};
export type Order = {id:string; number:number; paymentStatus:string; status:string; fulfillment:string; customer:OrderInput['customer']; quote:Quote; createdAt:string; reviewRequired:boolean; payment:PaymentChoice|null};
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
export type DailyReport={date:string;orders:Order[];totals:{count:number;active:number;queued:number;completed:number;cancelled:number;paidCount:number;received:number;pending:number;cancelledAmount:number;cancelledPaid:number;subtotal:number;deliveryFees:number};byStatus:{status:string;count:number}[];byPayment:{method:string;count:number;total:number}[];products:{name:string;quantity:number;total:number}[]};
