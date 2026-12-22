'use client';
import {createContext,useCallback,useContext,useEffect,useRef,useState,type ReactNode} from 'react';
import {Bell,BellOff} from 'lucide-react';
import {api,post} from './store';
import {money,orderStatusLabel,type Order,type Step} from '@/lib/types';
// Pedidos em aberto, de qualquer dia, consultados a cada 10 s. Um só lugar alimenta a lista, a cozinha, os avisos e o som.
type LiveData={orders:Order[];shop:{open:boolean;message:string};paused:boolean;estimatedMinutes:number;alerts:{id:string;name:string;status:string}[]};
type Live={data:LiveData|null;version:number;error:string;notice:string;busy:string;sound:boolean;toggleSound:()=>void;reload:()=>Promise<void>;act:(o:Order,step:Step)=>Promise<void>;cancel:(o:Order)=>Promise<void>;pause:(paused:boolean)=>Promise<void>};
const Context=createContext<Live|null>(null);
export const useLive=()=>{const v=useContext(Context);if(!v)throw new Error('Live missing');return v;};
export function useNow(ms=20000){const [now,setNow]=useState(()=>Date.now());useEffect(()=>{const id=setInterval(()=>setNow(Date.now()),ms);return()=>clearInterval(id);},[ms]);return now;}
export function LiveProvider({children}:{children:ReactNode}){
 const [data,setData]=useState<LiveData|null>(null),[version,setVersion]=useState(0),[error,setError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(''),[sound,setSound]=useState(false);
 const audio=useRef<AudioContext|null>(null),soundOn=useRef(false),seen=useRef<Map<string,string>|null>(null);
 const chime=useCallback(()=>{const ctx=audio.current;if(!ctx||!soundOn.current)return;for(const [i,note] of [784,988,1319].entries()){const osc=ctx.createOscillator(),gain=ctx.createGain(),at=ctx.currentTime+i*.17;osc.frequency.value=note;gain.gain.setValueAtTime(.0001,at);gain.gain.exponentialRampToValueAtTime(.35,at+.02);gain.gain.exponentialRampToValueAtTime(.0001,at+.35);osc.connect(gain).connect(ctx.destination);osc.start(at);osc.stop(at+.4);}},[]);
 const load=useCallback(async()=>{
  const next=await api<LiveData>('admin/live');
  // Toca para pedido novo e para cliente que avisou o Pix.
  const marks=new Map(next.orders.map(o=>[o.id,o.pixClaimedAt||'']));
  if(seen.current&&[...marks].some(([id,claim])=>!seen.current!.has(id)||claim&&!seen.current!.get(id)))chime();
  seen.current=marks;setData(next);setVersion(v=>v+1);
 },[chime]);
 const reload=useCallback(async()=>{try{await load();setError('');}catch(e){setError((e as Error).message);}},[load]);
 useEffect(()=>{reload();const id=setInterval(reload,10000);const wake=()=>{if(!document.hidden)reload();};document.addEventListener('visibilitychange',wake);return()=>{clearInterval(id);document.removeEventListener('visibilitychange',wake);};},[reload]);
 // O navegador só libera som depois de um toque na página.
 useEffect(()=>{const on=localStorage.getItem('trailer-som')!=='0';soundOn.current=on;setSound(on);const start=()=>{audio.current??=new AudioContext();audio.current.resume().catch(()=>{});};window.addEventListener('pointerdown',start);return()=>window.removeEventListener('pointerdown',start);},[]);
 const waiting=data?.orders.filter(o=>['queued','received'].includes(o.status)).length||0;
 useEffect(()=>{const base='Painel | Trailer do Alemão';document.title=waiting?`(${waiting}) ${base}`:base;},[waiting]);
 async function send(key:string,path:string,value:unknown,message:string){setBusy(key);setNotice('');try{await post(path,value);await load();setError('');setNotice(message);}catch(e){await reload();setError((e as Error).message);}finally{setBusy('');}}
 const act=async(o:Order,step:Step)=>{
  if(step.kind==='pay'){const question=o.payment?.method==='pix'?`O Pix de ${money(o.quote.total)} do pedido #${o.number} já caiu na conta?`:`Já recebeu ${money(o.quote.total)} do pedido #${o.number}?`;if(!confirm(question))return;return send(o.id,'admin/payment/'+o.id,{},`Pedido #${o.number}: recebimento confirmado.`);}
  return send(o.id,'admin/orders/'+o.id,{status:step.status,collect:!!step.collect},`Pedido #${o.number}: ${orderStatusLabel({...o,status:step.status})}.`);
 };
 const cancel=async(o:Order)=>{if(confirm(`Cancelar o pedido #${o.number}? Se já foi pago, combine a devolução com o cliente.`))await send(o.id,'admin/orders/'+o.id,{status:'cancelled'},`Pedido #${o.number} cancelado.`);};
 const pause=(paused:boolean)=>send('pause','admin/pause',{paused},paused?'Pedidos pausados. Quem pedir agora entra na fila.':'Pedidos liberados.');
 const toggleSound=()=>{const next=!soundOn.current;soundOn.current=next;setSound(next);localStorage.setItem('trailer-som',next?'1':'0');if(next){audio.current??=new AudioContext();audio.current.resume().then(chime).catch(()=>{});}};
 return <Context.Provider value={{data,version,error,notice,busy,sound,toggleSound,reload,act,cancel,pause}}>{children}</Context.Provider>;
}
export function SoundButton(){const {sound,toggleSound}=useLive();return <button type="button" className="button tool" aria-pressed={sound} onClick={toggleSound}>{sound?<Bell size={17}/>:<BellOff size={17}/>}{sound?'Som ligado':'Som desligado'}</button>;}
