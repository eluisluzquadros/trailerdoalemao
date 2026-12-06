'use client';
import {useEffect,useRef,type ReactNode} from 'react';
import {X,Plus,Minus} from 'lucide-react';
export function Brand({small=false}:{small?:boolean}){return <span className={'brand brand-image '+(small?'brand-small':'')}><img className="brand-logo" src="/images/logo-trailer.png" width="1017" height="380" alt=""/></span>;}
export function Modal({open,onClose,title,children,drawer=false}:{open:boolean;onClose:()=>void;title:string;children:ReactNode;drawer?:boolean}){
 const ref=useRef<HTMLDialogElement>(null);const callback=useRef(onClose);callback.current=onClose;
 useEffect(()=>{const dialog=ref.current;if(!dialog)return;if(open&&!dialog.open){dialog.showModal();document.body.style.overflow='hidden';}else if(!open&&dialog.open){dialog.close();document.body.style.overflow='';}return()=>{document.body.style.overflow='';};},[open]);
 return <dialog ref={ref} className={drawer?'dialog drawer':'dialog'} onCancel={()=>callback.current()} onClick={e=>{if(e.target===ref.current)callback.current();}} onClose={()=>callback.current()} aria-label={title}><div className="dialog-inner"><div className="dialog-head"><h2>{title}</h2><button className="icon-button" aria-label="Fechar" onClick={onClose}><X size={22}/></button></div>{children}</div></dialog>;
}
export function Quantity({value,onChange,name='Quantidade'}:{value:number;onChange:(v:number)=>void;name?:string}){return <div className="quantity" aria-label={name}><button type="button" aria-label={'Diminuir '+name} disabled={value<=1} onClick={()=>onChange(value-1)}><Minus size={16}/></button><span aria-live="polite">{value}</span><button type="button" aria-label={'Aumentar '+name} disabled={value>=30} onClick={()=>onChange(value+1)}><Plus size={16}/></button></div>;}
export function Field({label,children}:{label:string;children:ReactNode}){return <label className="field"><span>{label}</span>{children}</label>;}
export function Notice({children,error=false}:{children:ReactNode;error?:boolean}){return <div className={'notice '+(error?'notice-error':'')} role={error?'alert':'status'}>{children}</div>;}
