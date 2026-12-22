import {all,first,orderById,run} from './db';
import {AppError} from './rules';
import type {Moved} from './orders';
// Web Push sem conteúdo: o aviso só acorda o navegador, e public/sw.js busca a etapa do pedido.
// Assim nenhum dado do cliente passa pelos servidores de notificação.
type Keys={publicKey:string;privateJwk:JsonWebKey};
const b64=(data:ArrayBuffer|Uint8Array|string)=>Buffer.from(data as Uint8Array).toString('base64url');
async function vapid():Promise<Keys>{
 const read=async()=>(await first<{value:string}>("SELECT value FROM private_config WHERE key='vapid'"))?.value;
 let saved=await read();
 if(!saved){
  const pair=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']) as CryptoKeyPair;
  const keys:Keys={publicKey:b64(await crypto.subtle.exportKey('raw',pair.publicKey) as ArrayBuffer),privateJwk:await crypto.subtle.exportKey('jwk',pair.privateKey) as JsonWebKey};
  await run("INSERT OR IGNORE INTO private_config VALUES('vapid',?)",JSON.stringify(keys));saved=(await read())!;
 }
 return JSON.parse(saved);
}
export const pushPublicKey=async()=>(await vapid()).publicKey;
export async function vapidHeader(endpoint:string,now=Date.now()){
 const keys=await vapid();
 const unsigned=b64(JSON.stringify({typ:'JWT',alg:'ES256'}))+'.'+b64(JSON.stringify({aud:new URL(endpoint).origin,exp:Math.floor(now/1000)+12*3600,sub:'https://trailerdoalemao.com.br'}));
 const key=await crypto.subtle.importKey('jwk',keys.privateJwk,{name:'ECDSA',namedCurve:'P-256'},false,['sign']);
 return `vapid t=${unsigned}.${b64(await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},key,new TextEncoder().encode(unsigned)))}, k=${keys.publicKey}`;
}
// Aceita só os serviços de notificação dos navegadores, para o servidor não chamar endereços arbitrários.
const services=/^(fcm\.googleapis\.com|(.+\.)?push\.services\.mozilla\.com|(.+\.)?notify\.windows\.com|(.+\.)?push\.apple\.com)$/;
export async function subscribe(orderId:string,endpoint:string){
 let url:URL;try{url=new URL(endpoint);}catch{throw new AppError('Notificação inválida.');}
 if(url.protocol!=='https:'||url.port||!services.test(url.hostname)||endpoint.length>1000)throw new AppError('Este navegador não é compatível com os avisos.');
 const {n}=(await first<{n:number}>('SELECT COUNT(*) n FROM push_subs WHERE order_id=?',orderId))!;
 if(n>=5)throw new AppError('Os avisos deste pedido já estão ligados em outros aparelhos.',409);
 await run('INSERT OR IGNORE INTO push_subs VALUES(?,?,?)',orderId,endpoint,new Date().toISOString());
}
const worthTelling=(status:string,fulfillment:string)=>['preparing','out_for_delivery','cancelled'].includes(status)||status==='ready'&&fulfillment==='pickup';
export async function notify(moves:(Moved|undefined)[],send:typeof fetch=fetch){
 for(const move of moves){
  if(!move)continue;
  const order=await orderById(move.id);if(!order||!worthTelling(move.status,order.fulfillment))continue;
  const subs=await all<{endpoint:string}>('SELECT endpoint FROM push_subs WHERE order_id=?',move.id);
  await Promise.allSettled(subs.map(async({endpoint})=>{
   const response=await send(endpoint,{method:'POST',headers:{Authorization:await vapidHeader(endpoint),TTL:'3600',Urgency:'high','Content-Length':'0'},signal:AbortSignal.timeout(8000)});
   if(response.status===404||response.status===410)await run('DELETE FROM push_subs WHERE endpoint=?',endpoint);
   else if(!response.ok)console.error('[push]',new URL(endpoint).hostname,response.status);
  }));
 }
}
