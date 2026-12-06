// Bloqueia o build/deploy se existir algum arquivo .env que o OpenNext embutiria no Worker.
// O @opennextjs/cloudflare lê .env, .env.local, .env.<modo> e .env.<modo>.local e grava os valores
// dentro do bundle; isso vazaria segredos e sobrescreveria as variáveis do wrangler.jsonc (ex.: APP_URL).
import {readdirSync} from 'node:fs';
const found=readdirSync('.').filter(name=>/^\.env(\..+)?$/.test(name)&&name!=='.env.example');
if(found.length){console.error('Deploy bloqueado: '+found.join(', ')+' seria embutido no Worker. Mova para .local/ (credenciais Cloudflare: .local/cloudflare.env; variáveis locais do Worker: .dev.vars).');process.exit(1);}
