'use client';

import {useEffect,useRef,useState} from 'react';
import {ArrowRight,ArrowUpRight,Search,X,Plus,Utensils,Check,Heart} from 'lucide-react';
import {CinematicHero} from './cinematic-hero';
import {GauchoSection,Marquee,VisitSection} from './landing-sections';
import {iconFor} from './food-icons';
import {useStore} from './store';
import {Modal,Quantity,Field} from './ui';
import {money,normalize,type Product} from '@/lib/types';
import {featuredIds,isIllustrative,photoFor} from '@/lib/product-photos';
export function Storefront(){
 const {catalog,add}=useStore();const [search,setSearch]=useState(''),[category,setCategory]=useState('all'),[selected,setSelected]=useState<Product|null>(null),[quantity,setQuantity]=useState(1),[addons,setAddons]=useState<string[]>([]),[flavors,setFlavors]=useState<string[]>([]),[note,setNote]=useState(''),[toast,setToast]=useState(''),[zoneSearch,setZoneSearch]=useState(''),[showZones,setShowZones]=useState(false),[showAll,setShowAll]=useState(false);
 const menuTop=useRef<HTMLDivElement>(null);
 const toastTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
 useEffect(()=>()=>{if(toastTimer.current)clearTimeout(toastTimer.current);},[]);
 const matching=catalog.products.filter(p=>(category==='all'||p.categoryId===category)&&normalize(p.name+' '+p.description).includes(normalize(search)));
 // Sem filtro, a seção abre com os destaques; o restante fica a um clique.
 const featured=featuredIds.map(id=>catalog.products.find(p=>p.id===id)).filter((p):p is Product=>!!p);
 const curated=!showAll&&category==='all'&&!normalize(search)&&featured.length>0&&featured.length<matching.length;
 const visible=curated?featured:matching;
 function openFullMenu(){setShowAll(true);requestAnimationFrame(()=>{menuTop.current?.focus({preventScroll:true});menuTop.current?.scrollIntoView();});}
 const cats=catalog.categories.filter(c=>catalog.products.some(p=>p.categoryId===c.id));
 const total=selected?(selected.price+addons.reduce((s,id)=>s+(catalog.addons.find(a=>a.id===id)?.price||0),0))*quantity:0;
 function choose(p:Product){setSelected(p);setQuantity(1);setAddons([]);setFlavors([]);setNote('');}
 const pick=selected?.flavors?.pick||0,missing=Math.max(0,pick-flavors.length);
 function toggleFlavor(name:string,on:boolean){const options=selected?.flavors?.options||[];const next=pick===1?(on?[name]:[]):on?(flavors.length<pick?[...flavors,name]:flavors):flavors.filter(f=>f!==name);setFlavors(options.filter(o=>next.includes(o)));}
 function addSelected(){if(!selected)return;if(missing)return;add({productId:selected.id,name:selected.name,quantity,addonIds:addons,flavors,note:note.trim(),unitPrice:total/quantity});setSelected(null);setToast('Boa escolha! Item adicionado ao pedido.');if(toastTimer.current)clearTimeout(toastTimer.current);toastTimer.current=setTimeout(()=>setToast(''),3500);}
 return <main id="main"><CinematicHero/>
 <Marquee/>
 <GauchoSection/>
 <section className="menu-section" id="cardapio"><div className="container">
  <div className="section-heading"><span className="eyebrow">Cardápio do trailer</span><h2>A fome é sua. <em>O capricho é nosso.</em></h2><p>Escolha o seu lanche favorito e monte o seu pedido.</p></div>
  <label className="search-input"><Search size={20}/><input placeholder="Buscar xis, hambúrguer, pastel…" value={search} onChange={e=>setSearch(e.target.value)} aria-label="Buscar lanche"/>{search&&<button aria-label="Limpar busca" onClick={()=>setSearch('')}><X size={18}/></button>}</label>
  <div className="category-list" role="group" aria-label="Categorias"><button aria-pressed={category==='all'} onClick={()=>setCategory('all')}><Utensils size={18}/>Todos</button>{cats.map(c=>{const Icon=iconFor(c.id);return <button key={c.id} aria-pressed={category===c.id} onClick={()=>setCategory(c.id)}><Icon size={19}/>{c.name}</button>;})}</div>
  <div className="menu-caption" ref={menuTop} tabIndex={-1}><span>{curated?'Destaques do cardápio':category==='all'?'Cardápio completo':cats.find(c=>c.id===category)?.name}</span><span aria-live="polite">{curated?`${visible.length} de ${matching.length} opções`:`${visible.length} ${visible.length===1?'opção':'opções'}`}</span></div>
  {visible.length===0?<div className="empty-state"><Search size={35}/><h3>Não achamos esse lanche.</h3><p>Tente outra palavra ou veja todas as categorias.</p><button className="button primary" onClick={()=>{setSearch('');setCategory('all');}}>Limpar filtros</button></div>:<div className="product-grid">{visible.map(p=>{const Icon=iconFor(p.categoryId),photo=photoFor(p);return <button className={'product-card'+(photo?'':' no-photo')+(p.available?'':' unavailable')} key={p.id} onClick={()=>choose(p)}><span className="product-photo"><Icon size={64} strokeWidth={1.1}/>{photo&&<img src={photo} alt="" loading="lazy" decoding="async" onError={e=>{e.currentTarget.style.display='none';}}/>}</span><span className="product-info">{p.needsReview&&<span className="product-flag">Consulte opções</span>}<span className="product-name">{p.name}</span>{p.description&&<span className="product-text">{p.description}</span>}<span className="product-bottom"><strong>{money(p.price)}</strong><span className="product-add">{!p.available?'Indisponível':p.needsReview?'Consultar':<><Plus size={17} strokeWidth={2.5}/>Adicionar</>}</span></span></span></button>;})}</div>}
  {curated&&<button className="menu-all" onClick={openFullMenu}>Ver cardápio completo ({matching.length} opções) <ArrowRight size={19}/></button>}
  <div className="menu-help"><span><Heart size={18}/>Alguma preferência? Conte pra gente nas observações.</span>{visible.some(p=>photoFor(p)&&isIllustrative(p))&&<span>Fotos ilustrativas.</span>}<a href={catalog.settings.whatsapp} target="_blank" rel="noreferrer">Falar com o Alemão <ArrowUpRight size={16}/></a></div>
 </div></section>
 <VisitSection onShowZones={()=>setShowZones(true)}/>
 <Modal open={!!selected} onClose={()=>setSelected(null)} title={selected?.name||'Detalhes do lanche'}>{selected&&<div className="product-detail"><span className="eyebrow rust">{cats.find(c=>c.id===selected.categoryId)?.name}</span>{photoFor(selected)&&<img className="detail-image" src={photoFor(selected)} alt={selected.name}/>}<p>{selected.description||'Para saber mais sobre os ingredientes, fale com a nossa equipe.'}</p>{photoFor(selected)&&isIllustrative(selected)&&<small className="muted">Imagem ilustrativa</small>}{selected.needsReview?<div className="notice">Estamos revisando as opções deste item. Consulte os detalhes com a nossa equipe.</div>:<>{selected.flavors&&<fieldset className="addon-list flavor-list"><legend>{pick===1?'Escolha uma opção':`Escolha ${pick} sabores`}<span className="flavor-count" aria-live="polite">{flavors.length} de {pick}</span></legend>{selected.flavors.options.map(o=><label key={o}><input type={pick===1?'radio':'checkbox'} name="flavor" checked={flavors.includes(o)} disabled={pick>1&&!flavors.includes(o)&&flavors.length>=pick} onChange={e=>toggleFlavor(o,e.target.checked)}/><span>{o}</span></label>)}</fieldset>}{selected.addonIds.length>0&&<fieldset className="addon-list"><legend>Quer adicionar algo?</legend>{catalog.addons.filter(a=>selected.addonIds.includes(a.id)&&a.available).map(a=><label key={a.id}><input type="checkbox" checked={addons.includes(a.id)} onChange={e=>setAddons(e.target.checked?[...addons,a.id]:addons.filter(x=>x!==a.id))}/><span>{a.name}</span><b>+ {money(a.price)}</b></label>)}</fieldset>}<Field label="Alguma observação? (opcional)"><textarea maxLength={300} rows={3} placeholder="Ex.: sem tomate, por favor." value={note} onChange={e=>setNote(e.target.value)}/></Field><p className="small muted">Ingredientes extras pagos não podem ser pedidos nas observações.</p></>}<div className="detail-bottom">{selected.needsReview?<a className="button primary wide" href={catalog.settings.whatsapp} target="_blank" rel="noreferrer">Consultar pelo WhatsApp <ArrowUpRight size={18}/></a>:<><Quantity value={quantity} onChange={setQuantity}/><button className="button primary" disabled={!selected.available||missing>0} onClick={addSelected}>{!selected.available?'Indisponível':missing>0?(pick===1?'Escolha uma opção':`Escolha mais ${missing}`):'Adicionar'} <b>{money(total)}</b></button></>}</div></div>}</Modal>
 <Modal open={showZones} onClose={()=>setShowZones(false)} title="Onde a gente entrega"><p className="muted">Confira a taxa para o seu bairro.</p><label className="search-input"><Search size={18}/><input placeholder="Busque cidade ou bairro" aria-label="Buscar bairro" value={zoneSearch} onChange={e=>setZoneSearch(e.target.value)}/></label><div className="zone-list">{catalog.zones.filter(z=>normalize(z.city+' '+z.neighborhood).includes(normalize(zoneSearch))).map(z=><div key={z.id}><span>{z.neighborhood}<small>{z.city}</small></span><strong>{money(z.fee)}</strong></div>)}</div>{catalog.zones.filter(z=>normalize(z.city+' '+z.neighborhood).includes(normalize(zoneSearch))).length===0&&<p>Não encontramos esse bairro. <a href={catalog.settings.whatsapp}>Pergunte pelo WhatsApp.</a></p>}</Modal>
 {toast&&<div className="toast" role="status"><Check size={18}/>{toast}</div>}
 </main>;
}
