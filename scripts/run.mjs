import ts from 'typescript';
import {mkdirSync,readdirSync,readFileSync,writeFileSync,existsSync,copyFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {resolve,dirname} from 'node:path';
const task=process.argv[2];
// Database operations moved to scripts/d1.mjs (Cloudflare D1); this runner only compiles and runs tests.
if(task!=='test')throw Error('Unknown task');
const entries=readdirSync('tests').filter(n=>n.endsWith('.test.ts')).map(n=>'tests/'+n);
function compile(directory){if(!existsSync(directory))return;for(const entry of readdirSync(directory,{withFileTypes:true})){const source=directory+'/'+entry.name;if(entry.isDirectory())compile(source);else if(source.endsWith('.ts')&&!source.endsWith('.d.ts')){const out='.local/compiled/'+source.replace(/\.ts$/,'.js');mkdirSync(dirname(out),{recursive:true});writeFileSync(out,ts.transpileModule(readFileSync(source,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText);}}}
for(const dir of ['src/server','src/lib','tests'])compile(dir);
// src/server/db.ts imports the catalog JSON files relative to the project root.
mkdirSync('.local/compiled/data',{recursive:true});for(const name of readdirSync('data').filter(n=>n.endsWith('.json')))copyFileSync('data/'+name,'.local/compiled/data/'+name);
const args=['--test',...entries.map(n=>resolve('.local/compiled/'+n.replace('.ts','.js')))];
const result=spawnSync(process.execPath,args,{stdio:'inherit',env:process.env});
if(result.error)throw result.error;
process.exit(result.status??1);
