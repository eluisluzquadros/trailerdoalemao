import type {MetadataRoute} from 'next';
// Only the storefront is public; admin, checkout and order pages are excluded (see robots.txt).
export default function sitemap():MetadataRoute.Sitemap{return [{url:'https://trailerdoalemao.com.br/',changeFrequency:'weekly',priority:1}];}
