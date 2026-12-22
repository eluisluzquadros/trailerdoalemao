import type {Metadata} from 'next';
import {Courier} from '@/components/courier';
export const metadata:Metadata={title:'Entregas',robots:{index:false,follow:false}};
export default async function Page({params}:{params:Promise<{token:string}>}){return <Courier token={(await params).token}/>;}
