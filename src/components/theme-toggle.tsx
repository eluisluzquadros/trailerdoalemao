'use client';
import {useEffect} from 'react';
import {Moon,Sun} from 'lucide-react';
import {DEFAULT_THEME,THEME_KEY,type Theme} from '@/lib/theme';

const root=()=>document.documentElement;
function toggle(){
 const next:Theme=root().dataset.theme==='light'?'dark':'light';
 // Sem transições durante a troca, para a página mudar de uma vez.
 root().classList.add('theme-switching');
 root().dataset.theme=next;
 void root().offsetHeight;
 requestAnimationFrame(()=>root().classList.remove('theme-switching'));
 try{localStorage.setItem(THEME_KEY,next);}catch{/* sem armazenamento: vale só nesta visita */}
}

// O tema mora no <html>, então ícone e texto são escolhidos por CSS: nada a corrigir na hidratação.
export function ThemeToggle({labelled=false}:{labelled?:boolean}){
 useEffect(()=>{
  const sync=(e:StorageEvent)=>{if(e.key===THEME_KEY)root().dataset.theme=e.newValue==='light'?'light':DEFAULT_THEME;};
  window.addEventListener('storage',sync);return()=>window.removeEventListener('storage',sync);
 },[]);
 return <button type="button" className={'theme-toggle'+(labelled?' labelled':'')} onClick={toggle} title="Alternar tema claro/escuro">
  <span className="when-dark"><Sun size={labelled?16:20} aria-hidden="true"/><span className={labelled?undefined:'sr-only'}>{labelled?'Tema claro':'Mudar para o tema claro'}</span></span>
  <span className="when-light"><Moon size={labelled?16:20} aria-hidden="true"/><span className={labelled?undefined:'sr-only'}>{labelled?'Tema escuro':'Mudar para o tema escuro'}</span></span>
 </button>;
}
