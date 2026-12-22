// QR Code Pix (BR Code estático) com o valor e o número do pedido. A chave, o nome e a cidade vêm do
// QR enviado pelo cliente em docs/pix; todo Pix já mostra esses dados a quem paga.
const RECEIVER={key:'2b8d721b-0da8-41fb-8182-cee9bda40d61',name:'KARINE SILVA GONCALVES',city:'Guaiba'};
const field=(id:string,value:string)=>id+String(value.length).padStart(2,'0')+value;
export function crc16(text:string){
 let crc=0xffff;
 for(const char of text){crc^=char.charCodeAt(0)<<8;for(let bit=0;bit<8;bit++)crc=crc&0x8000?((crc<<1)^0x1021)&0xffff:(crc<<1)&0xffff;}
 return crc.toString(16).toUpperCase().padStart(4,'0');
}
export function pixPayload(total:number,orderNumber:number){
 const body=field('00','01')+field('26',field('00','br.gov.bcb.pix')+field('01',RECEIVER.key))+field('52','0000')+field('53','986')+field('54',(total/100).toFixed(2))+field('58','BR')+field('59',RECEIVER.name)+field('60',RECEIVER.city)+field('62',field('05','PEDIDO'+orderNumber))+'6304';
 return body+crc16(body);
}
