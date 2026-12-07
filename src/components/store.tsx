'use client';
import {createContext,useContext,useEffect,useState,useCallback,type ReactNode} from 'react';
import type {Catalog,CartItem} from '@/lib/types';
type Store={catalog:Catalog;cart:CartItem[];loaded:boolean;cartOpen:boolean;setCartOpen:(v:boolean)=>void;add:(item:Omit<CartItem,'key'>)=>void;change:(key:string,quantity:number)=>void;remove:(key:string)=>void;clearCart:()=>void;refresh:()=>Promise<void>};
const Context=createContext<Store|null>(null);
export async function api<T>(path:string,options?:RequestInit):Promise<T>{const r=await fetch('/api/'+path,{...options,headers:{'Content-Type':'application/json',...options?.headers}});const body=await r.json();if(!r.ok)throw new Error(body.error||'Não foi possível concluir a solicitação.');return body;}
export const post=<T,>(path:string,data:unknown)=>api<T>(path,{method:'POST',body:JSON.stringify(data)});
export function StoreProvider({initial,children}:{initial:Catalog;children:ReactNode}){
 const [catalog,setCatalog]=useState(initial),[cart,setCart]=useState<CartItem[]>([]),[loaded,setLoaded]=useState(false),[cartOpen,setCartOpen]=useState(false);
 useEffect(()=>{try{const saved=JSON.parse(localStorage.getItem('alemao-cart-v1')||'[]');if(Array.isArray(saved))setCart(saved.map((i:CartItem)=>({...i,flavors:Array.isArray(i.flavors)?i.flavors.filter(f=>typeof f==='string'):[]})).filter((i:CartItem)=>typeof i.key==='string'&&typeof i.productId==='string'&&typeof i.name==='string'&&Array.isArray(i.addonIds)&&typeof i.note==='string'&&Number.isInteger(i.quantity)&&i.quantity>0&&i.quantity<=30&&Number.isInteger(i.unitPrice)&&i.unitPrice>=0));}catch{}setLoaded(true);},[]);
 useEffect(()=>{if(loaded)try{localStorage.setItem('alemao-cart-v1',JSON.stringify(cart));}catch{}},[cart,loaded]);
 const refresh=useCallback(async()=>{setCatalog(await api<Catalog>('catalog'));},[]);
 useEffect(()=>{const id=setInterval(()=>{refresh().catch(()=>{});},60000);return()=>clearInterval(id);},[refresh]);
 function add(item:Omit<CartItem,'key'>){setCart(old=>{const existing=old.find(i=>i.productId===item.productId&&i.note===item.note&&JSON.stringify([...i.addonIds].sort())===JSON.stringify([...item.addonIds].sort())&&i.flavors.join('|')===item.flavors.join('|'));return existing?old.map(i=>i.key===existing.key?{...i,quantity:Math.min(30,i.quantity+item.quantity),unitPrice:item.unitPrice}:i):[...old,{...item,key:crypto.randomUUID()}];});}
 return <Context.Provider value={{catalog,cart,loaded,cartOpen,setCartOpen,add,clearCart:()=>{try{localStorage.removeItem('alemao-cart-v1');}catch{}setCart([]);},change:(key,quantity)=>setCart(old=>old.map(i=>i.key===key?{...i,quantity:Math.max(1,Math.min(30,quantity))}:i)),remove:key=>setCart(old=>old.filter(i=>i.key!==key)),refresh}}>{children}</Context.Provider>;
}
export function useStore(){const s=useContext(Context);if(!s)throw new Error('Store missing');return s;}
