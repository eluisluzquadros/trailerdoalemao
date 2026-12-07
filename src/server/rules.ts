import { z } from 'zod';
import type {Product,Zone,Settings,Quote} from '../lib/types';
export class AppError extends Error {constructor(message:string,public status=400){super(message);}}
export const itemSchema=z.object({productId:z.string().min(1),quantity:z.number().int().min(1).max(30),addonIds:z.array(z.string()).max(10).default([]),flavors:z.array(z.string().max(40)).max(12).default([]),note:z.string().trim().max(300).default('')});
export const quoteSchema=z.object({items:z.array(itemSchema).min(1).max(50),fulfillment:z.enum(['delivery','pickup']),zoneId:z.string().optional()});
export const paymentSchema=z.discriminatedUnion('method',[
 z.object({method:z.literal('card'),cardType:z.enum(['credit','debit','food','meal']),banrisul:z.boolean()}).refine(p=>!p.banrisul||p.cardType==='debit','Cartão Banrisul é aceito somente no débito.'),
 z.object({method:z.literal('pix')}),
 z.object({method:z.literal('cash'),needsChange:z.boolean(),changeFor:z.number().int().positive().max(10000000).optional()}).refine(p=>p.needsChange?p.changeFor!==undefined:p.changeFor===undefined,'Informe o valor para troco ou selecione sem troco.')
]);
export const orderSchema=quoteSchema.extend({customer:z.object({name:z.string().trim().min(2).max(100),phone:z.string().transform(v=>v.replace(/\D/g,'')).pipe(z.string().regex(/^\d{10,13}$/,'Informe um telefone válido.')),street:z.string().trim().max(150).optional(),number:z.string().trim().max(20).optional(),complement:z.string().trim().max(150).optional()}),queueWhenClosed:z.boolean().default(false),payment:paymentSchema,expectedTotal:z.number().int().nonnegative(),requestId:z.uuid()});
export function quote(input:z.infer<typeof quoteSchema>,catalog:Product[],zones:Zone[]):Quote {
 const items=input.items.map(i=>{
 const p=catalog.find(p=>p.id===i.productId&&!p.isAddon&&!p.archived);
 if(!p||!p.available)throw new AppError('Um item do pedido não está mais disponível. Revise o carrinho.',409);
 if(p.needsReview)throw new AppError(`${p.name}: opções em revisão. Consulte pelo WhatsApp.`,409);
 if(new Set(i.addonIds).size!==i.addonIds.length)throw new AppError('Adicionais repetidos.');
 const addons=i.addonIds.map(id=>{const a=catalog.find(a=>a.id===id&&a.isAddon&&a.available&&!a.archived);if(!a||!p.addonIds.includes(id))throw new AppError('Adicional não permitido para este produto.');return {id:a.id,name:a.name,price:a.price};});
 const flavors=checkFlavors(p,i.flavors);
 const unitPrice=p.price+addons.reduce((s,a)=>s+a.price,0);
 return {productId:p.id,name:p.name,quantity:i.quantity,unitPrice,addons,...(flavors.length?{flavors}:{}),note:i.note,total:unitPrice*i.quantity};
 });
 const zone=input.fulfillment==='delivery'?zones.find(z=>z.id===input.zoneId&&z.active):null;
 if(input.fulfillment==='delivery'&&!zone)throw new AppError('Selecione um bairro atendido para calcular a entrega.');
 const subtotal=items.reduce((s,i)=>s+i.total,0), deliveryFee=zone?.fee||0;
 return {items,subtotal,deliveryFee,total:subtotal+deliveryFee,zone:zone||null};
}
// Sabores vêm na ordem do cardápio, sem repetição e na quantidade exata pedida pelo produto.
export function checkFlavors(p:Product,chosen:string[]):string[]{
 if(!p.flavors){if(chosen.length)throw new AppError(`${p.name} não tem escolha de sabores.`);return [];}
 if(new Set(chosen).size!==chosen.length)throw new AppError('Sabores repetidos.');
 if(chosen.some(f=>!p.flavors!.options.includes(f)))throw new AppError(`${p.name}: sabor não disponível. Revise o carrinho.`,409);
 if(chosen.length!==p.flavors.pick)throw new AppError(`${p.name}: escolha ${p.flavors.pick} ${p.flavors.pick===1?'opção':'sabores'}.`);
 return p.flavors.options.filter(f=>chosen.includes(f));
}
export function shopStatus(s:Settings,now=new Date()){
 if(s.temporarilyClosed)return {open:false,message:'Pedidos pausados por enquanto'};
 const parts=new Intl.DateTimeFormat('en-US',{timeZone:'America/Sao_Paulo',weekday:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(now);
 const get=(key:string)=>parts.find(p=>p.type===key)?.value||'';
 const day=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].indexOf(get('weekday'));
 const time=`${get('hour')}:${get('minute')}`,today=s.hours.find(h=>h.day===day);
 if(today&&!today.closed&&time>=today.opens&&time<today.closes)return {open:true,message:`Aberto até ${today.closes.replace(':','h')}`};
 if(today&&!today.closed&&time<today.opens)return {open:false,message:`Abre hoje às ${today.opens.replace(':','h')}`};
 for(let delta=1;delta<=7;delta++){const next=s.hours.find(h=>h.day===(day+delta)%7&&!h.closed);if(next)return {open:false,message:`Abre ${delta===1?'amanhã':['domingo','segunda','terça','quarta','quinta','sexta','sábado'][next.day]} às ${next.opens.replace(':','h')}`};}
 return {open:false,message:'Fechado por enquanto'};
}
export const transitions:Record<string,string[]>={queued:['received','cancelled'],received:['preparing','cancelled'],preparing:['ready','cancelled'],ready:['out_for_delivery','completed','cancelled'],out_for_delivery:['completed','cancelled'],completed:[],cancelled:[]};
