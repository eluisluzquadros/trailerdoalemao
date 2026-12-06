import type {Metadata} from 'next';
import {OrderTracking} from '@/components/order-tracking';
export const metadata:Metadata={title:'Acompanhar pedido',robots:{index:false,follow:false}};
export default async function Page({params}:{params:Promise<{token:string}>}){return <OrderTracking token={(await params).token}/>;}
