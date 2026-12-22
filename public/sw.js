// Avisos do pedido. O aviso chega vazio; aqui buscamos a etapa atual e mostramos a mensagem.
const STORE='alemao-pedidos',KEY='/__pedidos';
const read=async()=>{const hit=await (await caches.open(STORE)).match(KEY);return hit?hit.json():[];};
const write=async list=>(await caches.open(STORE)).put(KEY,new Response(JSON.stringify(list),{headers:{'Content-Type':'application/json'}}));
const text=o=>({preparing:['Seu pedido está em preparo','Já foi para a chapa.'],ready:o.fulfillment==='pickup'?['Seu pedido está pronto','Pode vir buscar no trailer.']:null,out_for_delivery:['Seu pedido saiu para entrega','O motoboy está a caminho.'],cancelled:['Seu pedido foi cancelado','Fale com a equipe se tiver dúvidas.']})[o.status]||null;
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('push',event=>event.waitUntil((async()=>{
 const list=await read(),keep=[];let shown=false;
 for(const item of list){
  try{
   const response=await fetch('/api/order/'+item.token,{cache:'no-store'});
   if(response.status===404)continue;
   if(!response.ok)throw new Error();
   const order=await response.json(),message=order.status!==item.status&&text(order);
   if(message){shown=true;await self.registration.showNotification(message[0],{body:`Pedido #${order.number}. ${message[1]}`,icon:'/images/app-192.png',tag:'pedido-'+order.number,renotify:true,data:{url:'/pedido/'+item.token}});}
   if(!['completed','cancelled'].includes(order.status))keep.push({...item,status:order.status});
  }catch{keep.push(item);}
 }
 await write(keep);
 // O navegador exige mostrar algo a cada aviso recebido.
 if(!shown)await self.registration.showNotification('Seu pedido foi atualizado',{body:'Toque para acompanhar.',icon:'/images/app-192.png',tag:'pedido',data:{url:list[0]?'/pedido/'+list[0].token:'/'}});
})()));
self.addEventListener('notificationclick',event=>{
 event.notification.close();const url=event.notification.data?.url||'/';
 event.waitUntil((async()=>{const open=await self.clients.matchAll({type:'window',includeUncontrolled:true});const same=open.find(c=>new URL(c.url).pathname===url);return same?same.focus():self.clients.openWindow(url);})());
});
