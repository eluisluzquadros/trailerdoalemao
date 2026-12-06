import type {Metadata} from 'next';
// auth/page.tsx is a client component, so its metadata lives here.
export const metadata:Metadata={title:'Entrar',robots:{index:false,follow:false}};
export default function AuthLayout({children}:{children:React.ReactNode}){return children;}
