'use client';
// Envio de foto do produto pelo painel. A foto é recortada em quadrado e reduzida no
// navegador (até 900 px, WebP ou JPEG) antes do envio, para todas ficarem no mesmo formato.
import {useState} from 'react';
import {ImagePlus,Trash2} from 'lucide-react';

const MAX_SIDE=900,MAX_BYTES=1_000_000;

function toBlob(canvas:HTMLCanvasElement,type:string,quality:number){return new Promise<Blob|null>(r=>canvas.toBlob(r,type,quality));}

async function prepare(file:File):Promise<Blob>{
 const bitmap=await createImageBitmap(file);
 const side=Math.min(bitmap.width,bitmap.height),out=Math.min(MAX_SIDE,side);
 const canvas=document.createElement('canvas');canvas.width=out;canvas.height=out;
 const ctx=canvas.getContext('2d');if(!ctx)throw new Error('Seu navegador não conseguiu preparar a foto.');
 ctx.drawImage(bitmap,(bitmap.width-side)/2,(bitmap.height-side)/2,side,side,0,0,out,out);bitmap.close();
 for(const quality of [0.82,0.7,0.6]){
  let blob=await toBlob(canvas,'image/webp',quality);
  if(!blob||blob.type!=='image/webp')blob=await toBlob(canvas,'image/jpeg',quality+0.03); // Safari antigo não gera WebP
  if(blob&&blob.size<=MAX_BYTES)return blob;
 }
 throw new Error('Não foi possível reduzir esta foto. Tente outra.');
}

export function PhotoUpload({name,defaultValue,label}:{name:string;defaultValue:string;label:string}){
 const [url,setUrl]=useState(defaultValue),[busy,setBusy]=useState(false),[error,setError]=useState('');
 async function pick(e:React.ChangeEvent<HTMLInputElement>){
  const file=e.target.files?.[0];e.target.value='';if(!file)return;
  setBusy(true);setError('');
  try{
   const blob=await prepare(file);
   const r=await fetch('/api/admin/images',{method:'POST',headers:{'Content-Type':blob.type},body:blob});
   const body=await r.json().catch(()=>({}));if(!r.ok)throw new Error(body.error||'Não foi possível enviar a foto.');
   setUrl(body.url);
  }catch(err){setError(err instanceof Error?err.message:'Não foi possível enviar a foto.');}
  finally{setBusy(false);}
 }
 return <div className="photo-upload">
  <span className="photo-upload-label">{label}</span>
  <div className="photo-upload-row">
   <div className="photo-upload-preview">{url?<img src={url} alt="Foto atual do produto"/>:<ImagePlus size={28} strokeWidth={1.25}/>}</div>
   <div className="photo-upload-actions">
    <label className={'button secondary'+(busy?' disabled':'')}><input type="file" accept="image/*" onChange={pick} disabled={busy} hidden/>{busy?'Enviando…':url?'Trocar foto':'Enviar foto'}</label>
    {url&&!busy&&<button type="button" className="text-button" onClick={()=>setUrl('')}><Trash2 size={15}/> Remover foto</button>}
    <p className="small muted">A foto é cortada em quadrado. Use uma foto do lanche de verdade, de perto e com boa luz.</p>
   </div>
  </div>
  {error&&<p className="photo-upload-error" role="alert">{error}</p>}
  <input type="hidden" name={name} value={url}/>
 </div>;
}
