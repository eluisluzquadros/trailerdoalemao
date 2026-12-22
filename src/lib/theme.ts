// Tema claro/escuro. O escuro é o padrão; a escolha fica salva no navegador e vale para o site e o painel.
export type Theme='dark'|'light';
export const THEME_KEY='trailer-tema';
export const DEFAULT_THEME:Theme='dark';
// Roda no <head>, antes da primeira pintura, para a página não piscar no tema errado.
export const themeScript=`try{if(localStorage.getItem('${THEME_KEY}')==='light')document.documentElement.dataset.theme='light'}catch(e){}`;
