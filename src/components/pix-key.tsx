'use client';
import {useMemo,useState} from 'react';
import qrcode from 'qrcode-generator';
import {pixPayload} from '@/lib/pix';
import {money} from '@/lib/types';
function CopyBox({id,label,value,button,done}:{id:string;label:string;value:string;button:string;done:string}){
 const [message,setMessage]=useState('');
 async function copy(){try{await navigator.clipboard.writeText(value);setMessage(done);}catch{setMessage('Não deu para copiar. Selecione o texto e copie manualmente.');}}
 return <div className="pix-key-box"><label htmlFor={id}>{label}</label><div><input id={id} readOnly value={value} onFocus={e=>e.currentTarget.select()}/><button className="button secondary" type="button" onClick={copy}>{button}</button></div>{message&&<p className="small muted" role="status">{message}</p>}</div>;
}
export function PixKey({value}:{value:string}){return <CopyBox id="pix-key" label="Chave Pix (telefone)" value={value} button="Copiar chave" done="Chave copiada. Confira o valor antes de pagar."/>;}
// QR do pedido, já com valor e número. Fundo branco nos dois temas para a câmera ler.
export function PixQr({total,number}:{total:number;number:number}){
 const code=useMemo(()=>pixPayload(total,number),[total,number]);
 const {size,path}=useMemo(()=>{const qr=qrcode(0,'M');qr.addData(code);qr.make();const size=qr.getModuleCount();let path='';for(let y=0;y<size;y++)for(let x=0;x<size;x++)if(qr.isDark(y,x))path+=`M${x+4} ${y+4}h1v1h-1z`;return {size:size+8,path};},[code]);
 return <div className="pix-pay"><svg className="pix-code" viewBox={`0 0 ${size} ${size}`} shapeRendering="crispEdges" role="img" aria-label={`QR Code Pix de ${money(total)}`}><rect width={size} height={size} fill="#fff"/><path d={path} fill="#000"/></svg><div><p>Aponte a câmera do app do banco ou copie o código. O valor de <strong>{money(total)}</strong> já vai preenchido.</p><CopyBox id="pix-code" label="Pix copia e cola" value={code} button="Copiar código" done="Código copiado. Cole no app do banco, em Pix copia e cola."/></div></div>;
}
