import type {Metadata} from 'next';
import {Storefront} from '@/components/storefront';
// Canonical on the apex domain so www and apex are not indexed as duplicates.
export const metadata:Metadata={alternates:{canonical:'/'}};
export default function Home(){return <Storefront/>;}
