'use client';
import {useEffect,useRef,type CSSProperties} from 'react';
import {ArrowUpRight,Flame,MapPin,MessageCircle} from 'lucide-react';
import {gsap} from 'gsap';
import {ScrollTrigger} from 'gsap/ScrollTrigger';
import {useStore} from './store';
import '../styles/cinematic-hero.css';

const SCENE_SIZES='(max-width: 899px) 100vw, 60vw';

// Ingredientes soltos da cena. Posição e largura em % da cena (cx/cy = centro da peça).
const PIECES=[
 {src:'tomate-1',w:174,h:168,cx:62.8,cy:20.3,size:10.3,depth:1.3},
 {src:'carne-1',w:222,h:197,cx:26.6,cy:27.2,size:13.2,depth:1.1},
 {src:'frita-1',w:187,h:113,cx:18.7,cy:35,size:11.1,depth:.8},
 {src:'molho-1',w:199,h:99,cx:8.6,cy:56.9,size:11.8,depth:1},
 {src:'tomate-2',w:189,h:164,cx:13.7,cy:82.2,size:11.2,depth:1.4},
 {src:'queijo',w:84,h:114,cx:31.6,cy:87.7,size:5,depth:.7},
 {src:'carne-2',w:219,h:194,cx:74.9,cy:79.6,size:13,depth:1.2},
 {src:'frita-2',w:186,h:122,cx:83.6,cy:71.7,size:11,depth:.9},
 {src:'milho',w:59,h:50,cx:90,cy:49.1,size:3.5,depth:.6},
 {src:'molho-2',w:68,h:113,cx:37.5,cy:25.3,size:4,depth:.6},
 {src:'molho-3',w:71,h:95,cx:65.1,cy:79.1,size:4.2,depth:.6},
];

export function CinematicHero(){
 const root=useRef<HTMLElement>(null);
 const {catalog}=useStore();
 // A entrada (ingredientes saltando do xis) é CSS e roda já na primeira pintura.
 // Aqui fica só a resposta à rolagem: a cena "abre" enquanto o visitante desce.
 useEffect(()=>{
  gsap.registerPlugin(ScrollTrigger);
  const media=gsap.matchMedia();
  media.add('(prefers-reduced-motion: no-preference)',()=>{
   const scope=gsap.context(()=>{
    const scene=root.current!.querySelector<HTMLElement>('.hero-scene')!;
    const spread=(axis:'cx'|'cy')=>(i:number)=>(PIECES[i][axis]-50)/100*scene.offsetWidth*.55*PIECES[i].depth;
    gsap.timeline({defaults:{ease:'none'},scrollTrigger:{trigger:root.current,start:'top top',end:'bottom top',scrub:.5,invalidateOnRefresh:true}})
     .to('.hero-piece',{x:spread('cx'),y:spread('cy'),rotation:i=>(i%2?-1:1)*38*PIECES[i].depth},0)
     .to('.hero-xis',{yPercent:-9,rotation:3,scale:1.05},0)
     .to('.hero-embers',{scale:1.18},0)
     .to('.hero-word',{xPercent:-10},0);
   },root);
   return ()=>scope.revert();
  });
  return ()=>media.revert();
 },[]);
 return <section ref={root} className="hero" aria-label="Xis do Trailer do Alemão">
  <div className="hero-dots" aria-hidden="true"/>
  <div className="hero-stage container">
   <div className="hero-scene">
    <div className="hero-ring" aria-hidden="true"/>
    {/* AVIF/WebP já otimizados (não há binding IMAGES na Cloudflare, então /_next/image não é usado). */}
    <picture aria-hidden="true">
     <source type="image/avif" srcSet="/images/hero/brasas-640.avif 640w, /images/hero/brasas-1100.avif 1100w" sizes={SCENE_SIZES}/>
     <img className="hero-embers" src="/images/hero/brasas-1100.webp" srcSet="/images/hero/brasas-640.webp 640w, /images/hero/brasas-1100.webp 1100w" sizes={SCENE_SIZES} alt="" width={1100} height={933} decoding="async"/>
    </picture>
    <div className="hero-xis">
     <picture>
      <source type="image/avif" srcSet="/images/hero/xis-640.avif 640w, /images/hero/xis-1200.avif 1200w" sizes="(max-width: 899px) 77vw, 46vw"/>
      <img src="/images/hero/xis-1200.webp" srcSet="/images/hero/xis-640.webp 640w, /images/hero/xis-1200.webp 1200w" sizes="(max-width: 899px) 77vw, 46vw" alt="Xis prensado na chapa, com carne, queijo derretido e maionese caseira transbordando do pão" width={1200} height={692} loading="eager" fetchPriority="high" decoding="async"/>
     </picture>
    </div>
    {PIECES.map((p,i)=><span key={p.src} className="hero-piece" aria-hidden="true" style={{left:`${p.cx-p.size/2}%`,top:`${p.cy}%`,width:`${p.size}%`,'--from-x':`${50-p.cx}cqw`,'--from-y':`${(50-p.cy)*.848}cqw`,'--i':i} as CSSProperties}>
     <span className="hero-burst"><img src={`/images/hero/${p.src}.webp`} alt="" width={p.w} height={p.h} decoding="async"/></span>
    </span>)}
    <div className="hero-seal" aria-hidden="true"><span>Saboroso</span><Flame size={30} fill="currentColor" strokeWidth={0}/><span>de verdade</span></div>
    <small className="hero-disclaimer">Imagem ilustrativa</small>
   </div>
   <div className="hero-copy">
    <div className="hero-title">
     <span className="hero-word" aria-hidden="true">Na chapa.</span>
     <h1>Seu próximo<br/><em>xis começa</em><br/>aqui.</h1>
    </div>
    <p>Pão na chapa. Recheio no capricho.<br/>Entrega ou retirada no trailer.</p>
    <div className="hero-actions">
     <a className="button primary" href="#cardapio">Ver o cardápio <ArrowUpRight size={21}/></a>
     <a className="hero-whats" href={catalog.settings.whatsapp} target="_blank" rel="noreferrer">Peça pelo WhatsApp <MessageCircle size={18}/></a>
    </div>
    <div className="hero-facts">
     <span><span className={'status-dot'+(catalog.status.open?' is-open':'')}/>{catalog.status.message}</span>
     <a href="#atendimento"><MapPin size={16}/>Ipê, Guaíba</a>
    </div>
   </div>
  </div>
 </section>;
}
