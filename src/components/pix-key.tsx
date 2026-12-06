'use client';
import {useState} from 'react';

export function PixKey({value}:{value:string}){
 const [message,setMessage]=useState('');
 async function copy(){try{await navigator.clipboard.writeText(value);setMessage('Chave copiada. Confira o valor antes de pagar.');}catch{setMessage('Não deu para copiar. Selecione a chave e copie manualmente.');}}
 return <div className="pix-key-box"><label htmlFor="pix-key">Chave Pix (telefone)</label><div><input id="pix-key" readOnly value={value} onFocus={e=>e.currentTarget.select()}/><button className="button secondary" type="button" onClick={copy}>Copiar chave</button></div>{message&&<p className="small muted" role="status">{message}</p>}</div>;
}
