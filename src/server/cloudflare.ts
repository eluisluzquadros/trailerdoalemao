import {getCloudflareContext} from '@opennextjs/cloudflare';
import {setDatabase,type SqlDatabase} from './db';
// Points the data layer at the D1 binding `DB` (wrangler.jsonc). Works in the deployed Worker,
// in `opennextjs-cloudflare preview` and in `next dev` (initOpenNextCloudflareForDev in next.config.ts).
export function connectCloudflareDatabase(){
 const database=(getCloudflareContext().env as unknown as {DB?:SqlDatabase}).DB;
 if(!database)throw new Error('Binding D1 "DB" ausente. Confira wrangler.jsonc.');
 setDatabase(database);
}
// Termina depois da resposta (avisos ao cliente), sem fazer a equipe esperar.
export function later(work:Promise<unknown>){const safe=work.catch(error=>console.error('[later]',String(error)));try{getCloudflareContext().ctx.waitUntil(safe);}catch{}}
