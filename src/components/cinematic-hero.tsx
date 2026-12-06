'use client';
import {useEffect,useRef} from 'react';
import {ArrowUpRight,ChevronDown,Flame,MapPin} from 'lucide-react';
import {gsap} from 'gsap';
import {ScrollTrigger} from 'gsap/ScrollTrigger';
import {useStore} from './store';
import '../styles/cinematic-hero.css';

const PHOTO_SIZES='(max-width: 899px) 90vw, 51vw';

export function CinematicHero(){
 const root=useRef<HTMLElement>(null);
 const {catalog}=useStore();
 useEffect(()=>{
  gsap.registerPlugin(ScrollTrigger);
  const media=gsap.matchMedia();
  media.add({desktop:'(min-width: 900px)',motion:'(prefers-reduced-motion: no-preference)'},context=>{
   if(!context.conditions?.motion)return;
   const scope=gsap.context(()=>{
    gsap.fromTo('.cinema-intro > *',{y:36,opacity:0},{y:0,opacity:1,duration:1,stagger:.12,ease:'power3.out'});
    gsap.fromTo('.cinema-photo',{y:65,rotation:-5,scale:.9,opacity:0},{y:0,rotation:0,scale:1,opacity:1,duration:1.4,ease:'power3.out'});
    if(context.conditions?.desktop){
     const sequence=gsap.timeline({scrollTrigger:{id:'xis-cinema',trigger:root.current,start:'top top',end:'+=1250',pin:true,scrub:.65,anticipatePin:1,invalidateOnRefresh:true}});
     sequence.to('.cinema-intro',{y:-85,autoAlpha:0,duration:.4},0)
      .to('.xis-camera',{xPercent:-12,yPercent:5,scale:1.05,rotation:3,rotationY:-9,duration:.65,ease:'power2.inOut'},0)
      .to('.cinema-word',{xPercent:-18,opacity:.35,duration:.7},0)
      .to('.cinema-ring',{rotation:100,scale:1.18,duration:1},0)
      .to('.cinema-glow',{xPercent:-35,scale:1.6,opacity:.9,duration:.7},0)
      .to('.cinema-seal',{rotation:55,scale:.7,opacity:0,duration:.3},0)
      .fromTo('.cinema-chapter',{y:70,opacity:0},{y:0,opacity:1,duration:.35},.38)
      .to('.cinema-detail',{opacity:1,y:0,stagger:.08,duration:.22},.5)
      .to('.cinema-chapter',{y:-40,opacity:0,duration:.25},.85)
      .to('.cinema-detail',{opacity:0,duration:.2},.85)
      .to('.xis-camera',{xPercent:0,yPercent:-5,scale:.76,rotation:-4,rotationY:0,duration:.55,ease:'power2.inOut'},.95)
      .fromTo('.cinema-finale',{y:70,autoAlpha:0},{y:0,autoAlpha:1,duration:.4},1.08)
      .to('.cinema-progress-fill',{scaleX:1,duration:1.5,ease:'none'},0);
    }else{
     gsap.to('.xis-camera',{y:-45,rotation:5,scale:1.08,ease:'none',scrollTrigger:{trigger:'.cinema-stage',start:'top 85%',end:'bottom 10%',scrub:.5}});
    }

   },root);
   return ()=>scope.revert();
  });
  return ()=>media.revert();
 },[]);
 return <section ref={root} className="xis-cinema" aria-label="Xis do Trailer do Alemão">
  <div className="cinema-texture" aria-hidden="true"/>
  <div className="cinema-glow" aria-hidden="true"/>
  <div className="cinema-stage container">
   <div className="cinema-word" aria-hidden="true">NA CHAPA.</div>
   <div className="cinema-ring" aria-hidden="true"><span/><span/><span/></div>
   <div className="cinema-intro">
    <span className="eyebrow"><span className="little-line"/>XIS GAÚCHO EM GUAÍBA</span>
    <h1>Seu próximo<br/><em>xis</em> começa<br/>aqui<span>.</span></h1>
    <p>Pão na chapa. Recheio no capricho.<br/>Entrega, retirada ou pra comer no trailer.</p>
    <a className="button primary" href="#cardapio">Ver o cardápio <ArrowUpRight size={21}/></a>
    <a className="cinema-location" href="#atendimento"><MapPin size={14}/> Santa Rita, Guaíba <ArrowUpRight size={13}/></a>
   </div>
   <div className="xis-camera">
    <div className="xis-halo" aria-hidden="true"/>
    {/* Pre-optimized AVIF/WebP (no Cloudflare IMAGES binding, so /_next/image is not relied on). */}
    <picture className="cinema-picture">
     <source type="image/avif" srcSet="/images/xis-real-640.avif 640w, /images/xis-real.avif 1005w" sizes={PHOTO_SIZES}/>
     <source type="image/webp" srcSet="/images/xis-real-640.webp 640w, /images/xis-real.webp 1005w" sizes={PHOTO_SIZES}/>
     <img className="cinema-photo" src="/images/xis-real.webp" alt="Xis do Trailer do Alemão, com pão prensado na chapa e recheio farto" width={1005} height={450} loading="eager" fetchPriority="high" decoding="async"/>
    </picture>
    <div className="xis-steam" aria-hidden="true"><i/><i/><i/></div>
   </div>
   <div className="cinema-seal" aria-hidden="true"><span>GAÚCHO</span><Flame size={27} fill="currentColor"/><span>DE VERDADE</span></div>
   <div className="cinema-chapter"><span className="eyebrow">DO JEITO GAÚCHO.</span><h2>Prensado<br/><em>na chapa,</em><br/>bem servido.</h2><p>Maionese caseira, queijo, ovo<br/>e o recheio que você escolher.</p></div>
   <div className="cinema-detail detail-one" aria-hidden="true"><span>01</span>PÃO PRENSADO</div>
   <div className="cinema-detail detail-two" aria-hidden="true"><span>02</span>BEM RECHEADO</div>
   <div className="cinema-finale"><span className="eyebrow">AGORA É COM VOCÊ.</span><h2>Qual vai ser<br/><em>o xis de hoje?</em></h2><a href="#cardapio" className="button primary">Escolher meu lanche <ArrowUpRight size={20}/></a></div>
  </div>
  <div className="cinema-footer container"><span><span className={'status-dot '+(catalog.status.open?'is-open':'')}/>{catalog.status.message}</span><span className="cinema-scroll">ROLE PARA VER DE PERTO <ChevronDown size={15}/></span><small>Foto real do nosso xis</small></div>
  <div className="cinema-progress" aria-hidden="true"><div className="cinema-progress-fill"/></div>
 </section>;
}
