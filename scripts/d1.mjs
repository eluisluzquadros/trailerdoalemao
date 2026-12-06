// Operações do banco Cloudflare D1 (binding DB do wrangler.jsonc).
//   node scripts/d1.mjs admin  --local|--remote [--email equipe@exemplo.com]
//   node scripts/d1.mjs import-catalog --local|--remote [--from data/trailer.sqlite]
//   node scripts/d1.mjs export --local|--remote
import {randomBytes,scryptSync} from 'node:crypto';
import {existsSync,mkdirSync,writeFileSync,unlinkSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {loadCloudflareEnv,cli} from './cf.mjs';

const [task,...rest]=process.argv.slice(2);
const flag=name=>rest.includes(name);
const option=(name,fallback)=>{const i=rest.indexOf(name);return i>=0&&rest[i+1]?rest[i+1]:fallback;};
const target=flag('--remote')?'--remote':flag('--local')?'--local':null;
if(!['admin','import-catalog','export'].includes(task)||!target){console.error('Uso: node scripts/d1.mjs <admin|import-catalog|export> --local|--remote');process.exit(1);}
loadCloudflareEnv();
mkdirSync('.local',{recursive:true});
const label=target==='--remote'?'producao':'local';
const sql=v=>v===null||v===undefined?'NULL':typeof v==='number'||typeof v==='bigint'?String(v):`'${String(v).replaceAll("'","''")}'`;
function wrangler(args,capture=false){
 const result=cli('wrangler',['d1','execute','DB',target,'--yes',...args],capture?{stdio:['ignore','pipe','inherit'],encoding:'utf8'}:{});
 if(result.error)throw result.error;if(result.status!==0)throw new Error('wrangler d1 execute falhou (código '+result.status+').');
 return result.stdout;
}
function runFile(file){try{wrangler(['--file',file]);}finally{unlinkSync(file);}}

if(task==='admin'){
 const email=option('--email','admin@trailerdoalemao.com.br').trim().toLowerCase();
 if(!/^[^\s@'"]+@[^\s@'"]+\.[^\s@'"]+$/.test(email))throw new Error('E-mail inválido.');
 const found=JSON.parse(wrangler(['--json','--command',`SELECT id FROM admins WHERE email=${sql(email)}`],true));
 if(found[0]?.results?.length){console.log('Este administrador já existe. Nenhuma senha foi alterada.');process.exit(0);}
 const password=process.env.ADMIN_PASSWORD||randomBytes(18).toString('base64url');
 if(password.length<12)throw new Error('Use uma senha com pelo menos 12 caracteres.');
 // Mesmo formato de src/server/auth.ts passwordHash(): salt hex de 16 bytes + scrypt de 64 bytes.
 const salt=randomBytes(16).toString('hex');const stored=`${salt}:${scryptSync(password,salt,64).toString('hex')}`;
 const file='.local/admin-insert-'+Date.now()+'.sql';
 writeFileSync(file,`INSERT INTO admins VALUES(${sql(crypto.randomUUID())},${sql(email)},${sql(stored)});\n`,{mode:0o600});
 runFile(file);
 let out=`.local/admin-access-${label}.txt`;if(existsSync(out))out=`.local/admin-access-${label}-${Date.now()}.txt`;
 writeFileSync(out,`Acesso administrativo (${label})\nE-mail: ${email}\nSenha: ${password}\n\nAbra /auth no site. Arquivo ignorado pelo Git; não compartilhe.\n`,{mode:0o600,flag:'wx'});
 console.log('Administrador criado. Credenciais salvas em '+out+' (não versionado).');
}

if(task==='import-catalog'){
 // Copia catálogo e configurações do SQLite local. Pedidos, administradores e sessões ficam de fora.
 const source=option('--from','data/trailer.sqlite');
 if(!existsSync(source))throw new Error('Banco de origem não encontrado: '+source);
 const local=new DatabaseSync(source,{readOnly:true});
 const rows=table=>local.prepare(`SELECT * FROM ${table}`).all();
 const upsert=(table,row,key)=>{const cols=Object.keys(row);const updates=cols.filter(c=>!key.includes(c)).map(c=>`${c}=excluded.${c}`);return `INSERT INTO ${table}(${cols.join(',')}) VALUES(${cols.map(c=>sql(row[c])).join(',')}) ON CONFLICT(${key.join(',')}) DO ${updates.length?'UPDATE SET '+updates.join(','):'NOTHING'};`;};
 const lines=[
  ...rows('categories').map(r=>upsert('categories',r,['id'])),
  ...rows('products').map(r=>upsert('products',r,['id'])),
  ...rows('product_addons').map(r=>upsert('product_addons',r,['product_id','addon_id'])),
  ...rows('zones').map(r=>upsert('zones',r,['id'])),
  ...rows('settings').map(r=>upsert('settings',r,['id'])),
  ...rows('imports').map(r=>upsert('imports',r,['id']))
 ];
 const counts=['categories','products','product_addons','zones','settings','imports'].map(t=>`${t}=${local.prepare(`SELECT COUNT(*) n FROM ${t}`).get().n}`).join(', ');
 local.close();
 const file='.local/catalog-import-'+Date.now()+'.sql';writeFileSync(file,lines.join('\n')+'\n');
 runFile(file);
 console.log(`Catálogo importado para o D1 (${label}): ${counts}.`);
}

if(task==='export'){
 const file=`.local/d1-backup-${label}-${new Date().toISOString().replace(/[:.]/g,'-')}.sql`;
 const result=cli('wrangler',['d1','export','DB',target,'--output',file]);
 if(result.status!==0)process.exit(result.status??1);
 console.log('Backup completo (contém dados privados de clientes e hashes de senha) salvo em '+file+'.');
}
