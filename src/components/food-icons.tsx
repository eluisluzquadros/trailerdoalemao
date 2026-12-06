// Ícones das categorias do cardápio, no mesmo traço do lucide (24×24, linha arredondada).
// Regra: um ícone por categoria, usado igual no filtro e no card. Bebidas usa o CupSoda do lucide.
import type {SVGProps} from 'react';
import {CupSoda,Utensils} from 'lucide-react';

type IconProps=Omit<SVGProps<SVGSVGElement>,'ref'>&{size?:number|string;strokeWidth?:number|string};
export type FoodIcon=(props:IconProps)=>React.ReactElement;

function icon(name:string,paths:React.ReactNode):FoodIcon{
 const Icon=({size=24,strokeWidth=2,...rest}:IconProps)=><svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...rest}>{paths}</svg>;
 Icon.displayName=name;return Icon;
}

// Xis gaúcho: pão largo e achatado na chapa, alface ondulada.
export const XisIcon=icon('XisIcon',<><path d="M2.5 11.5c0-2.5 4.3-4 9.5-4s9.5 1.5 9.5 4z"/><path d="M8 9.5l1-.6M12 9.2l1-.6M16 9.5l1-.6"/><path d="M2.5 14.5c1.6 1 3.2 1 4.8 0s3.2-1 4.7 0 3.2 1 4.7 0 3.2-1 4.8 0"/><path d="M3 17.5h18c0 1.4-1.1 2.5-2.5 2.5h-13C4.1 20 3 18.9 3 17.5z"/></>);

// Hambúrguer: pão alto com gergelim e carne.
export const HamburguerIcon=icon('HamburguerIcon',<><path d="M4 11a8 6.5 0 0 1 16 0z"/><path d="M9.5 7.5h.01M14.5 7.5h.01M12 6h.01"/><rect x="3" y="13.5" width="18" height="3" rx="1.5"/><path d="M4 19h16a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"/></>);

// Cachorro-quente: salsicha no pão com mostarda.
export const CachorroQuenteIcon=icon('CachorroQuenteIcon',<g transform="rotate(-28 12 12)"><rect x="1" y="9" width="22" height="4.5" rx="2.25"/><path d="M3.5 13.5v.5a4 4 0 0 0 4 4h9a4 4 0 0 0 4-4v-.5"/><path d="M6 11.25l1.5-.9 1.5.9 1.5-.9 1.5.9 1.5-.9 1.5.9 1.5-.9 1.5.9"/></g>);

// Bauru: lanche grande, de dividir, com palito.
export const BauruIcon=icon('BauruIcon',<><path d="M12 2.5v6"/><path d="M12 3h3.5l-1 1.25 1 1.25H12"/><path d="M3 12.5C3 10.5 7 9 12 9s9 1.5 9 3.5z"/><path d="M3.5 15h17"/><path d="M8 15l1.5 2 1.5-2"/><path d="M3.5 18h17c0 1.1-.9 2-2 2h-13c-1.1 0-2-.9-2-2z"/></>);

// Pastel: massa retangular com a borda marcada no garfo.
export const PastelIcon=icon('PastelIcon',<><rect x="3" y="6" width="18" height="12" rx="3"/><path d="M7.5 6v2.2M11 6v2.2M14.5 6v2.2M18 6.6v1.6M7.5 18v-2.2M11 18v-2.2M14.5 18v-2.2M18 17.4v-1.6"/></>);

// Torrada: fatia de pão de forma na chapa, cortada na diagonal.
export const TorradaIcon=icon('TorradaIcon',<><path d="M5 20.5v-10A3.8 3.8 0 0 1 3.5 7.5C3.5 5.3 7.3 3.5 12 3.5s8.5 1.8 8.5 4a3.8 3.8 0 0 1-1.5 3v10z"/><path d="M5 20.5L19 10"/></>);

// Fritas: caixinha com batatas.
export const FritasIcon=icon('FritasIcon',<><path d="M8 10.5V4.5M11 10.5V3M14 10.5V4M17 10.5V5.5"/><path d="M5.5 10.5h13L17 21H7z"/><path d="M9 14.5a3 3 0 0 0 6 0"/></>);

export const categoryIcons:Record<string,FoodIcon|typeof CupSoda>={xis:XisIcon,hamburguer:HamburguerIcon,'cachorro-quente':CachorroQuenteIcon,bauru:BauruIcon,pastel:PastelIcon,torrada:TorradaIcon,fritas:FritasIcon,bebidas:CupSoda};
export const iconFor=(categoryId:string)=>categoryIcons[categoryId]||Utensils;
