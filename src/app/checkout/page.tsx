import type {Metadata} from 'next';
import {Checkout} from '@/components/checkout';
export const metadata:Metadata={title:'Finalizar pedido',robots:{index:false,follow:false}};
export default function Page(){return <Checkout/>;}
