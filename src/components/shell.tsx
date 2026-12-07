'use client';
import Link from 'next/link';
import {usePathname} from 'next/navigation';
import {ShoppingBag,ArrowUpRight,Trash2,ArrowRight,Menu,Instagram,ArrowUp} from 'lucide-react';
import {useEffect,useState} from 'react';
import {useStore} from './store';
import {Brand,Modal,Quantity} from './ui';
import {money} from '@/lib/types';
export function Shell({children}:{children:React.ReactNode}){
 const {catalog,cart,cartOpen,setCartOpen,change,remove}=useStore();const path=usePathname(),[nav,setNav]=useState(false);
 const count=cart.reduce((s,i)=>s+i.quantity,0),subtotal=cart.reduce((s,i)=>s+i.quantity*i.unitPrice,0);
 const admin=path.startsWith('/admin');
 const [showTop,setShowTop]=useState(false);
 useEffect(()=>{const onScroll=()=>setShowTop(window.scrollY>700);onScroll();window.addEventListener('scroll',onScroll,{passive:true});return ()=>window.removeEventListener('scroll',onScroll);},[]);
 const floatingCart=!admin&&count>0&&path!=='/checkout';
 return <>{!admin&&<header className="site-header"><div className="container nav-inner"><Link href="/" aria-label="Trailer do Alemão — início"><Brand/></Link><nav className={nav?'main-nav nav-open':'main-nav'} aria-label="Navegação principal"><Link href="/#cardapio" onClick={()=>setNav(false)}>Cardápio</Link><Link href="/#atendimento" onClick={()=>setNav(false)}>Onde estamos <ArrowUpRight size={13}/></Link></nav><div className="nav-actions"><a className="nav-contact" href={catalog.settings.whatsapp} target="_blank" rel="noreferrer">Fale com a gente <ArrowUpRight size={15}/></a><button className="cart-button" onClick={()=>setCartOpen(true)} aria-label={`Abrir meu pedido, ${count} ${count===1?'item':'itens'}`}><ShoppingBag size={18}/><span>Meu pedido</span><b>{count}</b></button><button className="icon-button menu-toggle" aria-label="Abrir menu" aria-expanded={nav} onClick={()=>setNav(!nav)}><Menu/></button></div></div></header>}{children}
 {!admin&&<footer className="footer"><div className="container footer-top"><Link href="/" aria-label="Trailer do Alemão — início"><Brand/></Link><p>Xis na chapa e lanche<br/>bem servido em Guaíba.</p><a href={catalog.settings.instagram} target="_blank" rel="noreferrer" className="social-link"><Instagram size={20}/> @_trailerdoalemao <ArrowUpRight size={18}/></a></div><div className="container footer-bottom"><span>Trailer do Alemão · Guaíba, RS</span><span>Rua 3, casa 75 · Ipê</span><Link href="/auth">Acesso da equipe <ArrowUpRight size={12}/></Link></div></footer>}
 {!admin&&showTop&&<button className={'back-to-top'+(floatingCart?' above-cart':'')} aria-label="Voltar ao topo" onClick={()=>window.scrollTo({top:0,behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'})}><ArrowUp size={20}/></button>}
 {floatingCart&&<button className="mobile-cart" key={count} onClick={()=>setCartOpen(true)}><span><ShoppingBag size={18}/>{count} {count===1?'item':'itens'} · Ver pedido</span><strong>{money(subtotal)}</strong></button>}
 <Modal open={cartOpen} onClose={()=>setCartOpen(false)} title="Seu pedido" drawer>{cart.length===0?<div className="empty-state"><ShoppingBag size={48} strokeWidth={1}/><h3>Tá faltando um xis por aqui.</h3><p>Escolha seu lanche e a gente cuida do resto.</p><Link className="button primary" href="/#cardapio" onClick={()=>setCartOpen(false)}>Ver cardápio <ArrowRight size={18}/></Link></div>:<><div className="cart-items">{cart.map(i=><div className="cart-item" key={i.key}><div className="cart-item-top"><div><h3>{i.name}</h3>{i.addonIds.length>0&&<p>{i.addonIds.map(id=>catalog.addons.find(a=>a.id===id)?.name).filter(Boolean).join(', ')}</p>}{i.note&&<p className="item-note">{i.note}</p>}</div><button className="icon-button" aria-label={`Remover ${i.name}`} onClick={()=>remove(i.key)}><Trash2 size={17}/></button></div><div className="cart-item-bottom"><Quantity value={i.quantity} name={i.name} onChange={v=>change(i.key,v)}/><strong>{money(i.unitPrice*i.quantity)}</strong></div></div>)}</div><div className="cart-total"><div><span>Subtotal</span><strong>{money(subtotal)}</strong></div><p>A taxa de entrega aparece na próxima etapa.</p><Link href="/checkout" className="button primary wide" onClick={()=>setCartOpen(false)}>Continuar pedido <ArrowRight size={18}/></Link><button className="text-button" onClick={()=>setCartOpen(false)}>Escolher mais um lanche</button></div></>}</Modal>
 </>;
}
