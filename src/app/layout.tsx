import type {Metadata} from 'next';
import '@fontsource/barlow-condensed/600.css';
import '@fontsource/barlow-condensed/700.css';
import '@fontsource/dm-sans/400.css';
import '@fontsource/dm-sans/500.css';
import '@fontsource/dm-sans/600.css';
import '@fontsource/dm-sans/700.css';
import './globals.css';
import '../styles/landing.css';
import {StoreProvider} from '@/components/store';
import {Shell} from '@/components/shell';
import {categories,products,zones,settings} from '@/server/db';
import {connectCloudflareDatabase} from '@/server/cloudflare';
import {shopStatus} from '@/server/rules';
import {paymentConfig} from '@/server/payments';
import {DEFAULT_THEME,themeScript} from '@/lib/theme';
export const metadata:Metadata={metadataBase:new URL('https://trailerdoalemao.com.br'),title:{default:'Trailer do Alemão | Xis e lanches em Guaíba',template:'%s | Trailer do Alemão'},description:'Xis gaúcho, hambúrguer, cachorro-quente, pastel e fritas no bairro Ipê, em Guaíba. Peça pelo site para entrega ou retirada no trailer.',robots:{index:true,follow:true}};
export const dynamic='force-dynamic';
export default async function RootLayout({children}:{children:React.ReactNode}){connectCloudflareDatabase();const [list,s,cats,zs]=await Promise.all([products(),settings(),categories(),zones()]);return <html lang="pt-BR" data-theme={DEFAULT_THEME} suppressHydrationWarning><head><script dangerouslySetInnerHTML={{__html:themeScript}}/></head><body><a className="skip-link" href="#main">Ir para o conteúdo</a><StoreProvider initial={{categories:cats,products:list.filter(p=>!p.isAddon),addons:list.filter(p=>p.isAddon),zones:zs.filter(z=>z.active),settings:s,status:shopStatus(s),payments:paymentConfig()}}><Shell>{children}</Shell></StoreProvider></body></html>;}
