'use client';
import type {CSSProperties} from 'react';
import {ArrowUpRight,Bike,ConciergeBell,Flame,Layers,MapPin,ShoppingBag} from 'lucide-react';
import {useStore} from './store';
import {XisIcon} from './food-icons';
import {mapsUrl,type Hours} from '@/lib/types';

const MARQUEE=['Bem servido','Bairro Ipê, Guaíba','Entrega ou retirada','O verdadeiro xis gaúcho','Do jeito que você gosta'];

export function Marquee(){
 // Dois blocos idênticos: a animação anda exatamente metade da faixa e recomeça sem emenda.
 return <div className="ticker" aria-hidden="true"><div className="ticker-track">{[0,1].map(n=><div className="ticker-group" key={n}>{[...MARQUEE,...MARQUEE].map((t,i)=><span key={i}>{t}<Flame size={20} fill="currentColor" strokeWidth={0}/></span>)}</div>)}</div></div>;
}

const FEATURES=[
 {Icon:XisIcon,title:'Pão prensado na chapa',text:'Tostado, crocante e prensado com queijo, ovo e tradição.'},
 {Icon:Layers,title:'Recheio no capricho',text:'Fartas porções de carne e maionese caseira.'},
 {Icon:ConciergeBell,title:'Bem servido',text:'Pra qualquer tamanho de fome, com o autêntico sabor de Guaíba.'},
];

export function GauchoSection(){
 return <section className="gaucho" aria-labelledby="gaucho-title"><div className="container gaucho-grid">
  <div className="gaucho-art">
   <picture>
    <source type="image/avif" srcSet="/images/hero/chapa-520.avif 520w, /images/hero/chapa-900.avif 900w" sizes="(max-width: 899px) 88vw, 560px"/>
    <img src="/images/hero/chapa-900.webp" srcSet="/images/hero/chapa-520.webp 520w, /images/hero/chapa-900.webp 900w" sizes="(max-width: 899px) 88vw, 560px" alt="Xis visto de cima, tostando na chapa de ferro" width={900} height={824} loading="lazy" decoding="async"/>
   </picture>
   <div className="steam" aria-hidden="true">{[0,1,2].map(i=><i key={i} style={{'--i':i} as CSSProperties}/>)}</div>
  </div>
  <div className="gaucho-copy">
   <span className="eyebrow">Do jeito gaúcho</span>
   <h2 id="gaucho-title">Prensado na chapa, <em>bem recheado.</em></h2>
   <ul className="feature-list">{FEATURES.map(({Icon,title,text})=><li key={title}><span className="feature-icon"><Icon size={30} strokeWidth={1.5}/></span><div><h3>{title}</h3><p>{text}</p></div></li>)}</ul>
  </div>
 </div></section>;
}

const DAYS=['Domingo','Segunda','Terça','Quarta','Quinta','Sexta','Sábado'];
// Junta dias seguidos com o mesmo horário: "Terça a sábado".
export function groupHours(hours:Hours[]){
 const groups:{days:number[];value:string}[]=[];
 for(const day of [1,2,3,4,5,6,0]){
  const h=hours.find(x=>x.day===day);if(!h)continue;
  const value=h.closed?'Fechado':`${h.opens} – ${h.closes}`,last=groups.at(-1);
  if(last?.value===value)last.days.push(day);else groups.push({days:[day],value});
 }
 return groups.map(({days,value})=>({value,label:days.length===1?DAYS[days[0]]:`${DAYS[days[0]]} ${days.length===2?'e':'a'} ${DAYS[days.at(-1)!].toLowerCase()}`}));
}

// O mapa é um desenho fixo em volta da ficha do trailer no Google Maps. Se o link do painel
// apontar para outra ficha (mudança de endereço), ele some em vez de mostrar o lugar errado.
const MAP_PLACE='cid=3710365113464943772';

export function VisitSection({onShowZones}:{onShowZones:()=>void}){
 const {settings,status}=useStore().catalog;
 const showMap=!!settings.mapsUrl?.includes(MAP_PLACE);
 return <section id="atendimento" className="visit"><div className="container">
  <div className="section-heading"><span className="eyebrow">Onde estamos</span><h2>Passe no trailer <em>ou peça em casa.</em></h2></div>
  <div className="visit-grid">
   <div className={'visit-place'+(showMap?'':' no-map')}>
    <div className="visit-address"><h3>Nosso endereço</h3><p>{settings.address.split('·').map(v=>v.trim()).filter(Boolean).map((line,n)=><span key={n}>{line}<br/></span>)}</p><a className="chip" href={mapsUrl(settings)} target="_blank" rel="noreferrer">Como chegar <ArrowUpRight size={17}/></a></div>
    {showMap&&<div className="visit-map"><a href={mapsUrl(settings)} target="_blank" rel="noreferrer" aria-label="Abrir a localização do trailer no Google Maps"><img src="/images/mapa-trailer.svg" alt="" width={900} height={600} loading="lazy"/><span className="map-pin"><MapPin size={30} fill="currentColor" stroke="#17150f" strokeWidth={1.5}/></span></a><a className="map-credit" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap</a></div>}
    <div className="visit-ways"><h3>Do seu jeito</h3><div className="way-list"><span><Bike size={19}/>Receba em casa</span><span><ShoppingBag size={19}/>Retire no trailer</span></div><p>Previsão: até {settings.estimatedMinutes} minutos após a confirmação.</p><button className="text-link" onClick={onShowZones}>Consultar taxa de entrega <ArrowUpRight size={17}/></button></div>
   </div>
   <div className="visit-hours"><h3>Quando a chapa esquenta</h3><dl>{groupHours(settings.hours).map(g=><div key={g.label}><dt>{g.label}</dt><dd className={g.value==='Fechado'?'closed':undefined}>{g.value}</dd></div>)}</dl><p className={'visit-status'+(status.open?' is-open':'')}><span className={'status-dot'+(status.open?' is-open':'')}/>{status.open?`Aberto agora. ${status.message}`:status.message}</p></div>
  </div>
 </div></section>;
}
