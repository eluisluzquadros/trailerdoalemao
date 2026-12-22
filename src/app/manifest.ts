import type {MetadataRoute} from 'next';
// Instalar na tela de início é o que libera as notificações no iPhone.
export default function manifest():MetadataRoute.Manifest{return {name:'Trailer do Alemão',short_name:'Trailer do Alemão',description:'Xis e lanches em Guaíba. Peça e acompanhe seu pedido.',start_url:'/',display:'standalone',background_color:'#161616',theme_color:'#161616',lang:'pt-BR',icons:[{src:'/images/app-192.png',sizes:'192x192',type:'image/png'},{src:'/images/app-512.png',sizes:'512x512',type:'image/png'}]};}
