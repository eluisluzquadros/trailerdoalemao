// Runs wrangler / opennextjs-cloudflare with credentials from .local/cloudflare.env.
// The token must NOT live in .env: OpenNext inlines .env* files into the deployed Worker bundle.
// Usage: node scripts/cf.mjs wrangler d1 list   |   node scripts/cf.mjs opennextjs-cloudflare deploy
import {existsSync,readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {resolve} from 'node:path';
export function loadCloudflareEnv(file='.local/cloudflare.env'){
 if(!existsSync(file))return false;
 for(const line of readFileSync(file,'utf8').split(/\r?\n/)){
  const match=line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);if(!match)continue;
  const value=match[2].replace(/^(['"])(.*)\1$/,'$2');if(value&&!process.env[match[1]])process.env[match[1]]=value;
 }
 return true;
}
const bins={wrangler:'node_modules/wrangler/bin/wrangler.js','opennextjs-cloudflare':'node_modules/@opennextjs/cloudflare/dist/cli/index.js'};
export function cli(tool,args,options={}){
 const bin=bins[tool];if(!bin)throw new Error('Ferramenta desconhecida: '+tool);
 return spawnSync(process.execPath,[resolve(bin),...args],{stdio:'inherit',env:process.env,...options});
}
if(process.argv[1]&&resolve(process.argv[1])===resolve('scripts/cf.mjs')){
 const [tool,...args]=process.argv.slice(2);
 if(!loadCloudflareEnv()&&!process.env.CLOUDFLARE_API_TOKEN)console.warn('Aviso: .local/cloudflare.env não encontrado; usando credenciais do ambiente/wrangler login.');
 const result=cli(tool,args);if(result.error)throw result.error;process.exit(result.status??1);
}
