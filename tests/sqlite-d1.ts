// Test-only adapter: exposes a node:sqlite database through the D1 subset used by src/server/db.ts.
// The schema comes from the same migrations/*.sql applied to Cloudflare D1.
import {DatabaseSync} from 'node:sqlite';
import {mkdirSync,readFileSync,readdirSync} from 'node:fs';
import {dirname} from 'node:path';
import type {SqlDatabase,SqlStatement} from '../src/server/db';
type Params=Parameters<ReturnType<DatabaseSync['prepare']>['all']>;
export function createTestDatabase(path:string){
 mkdirSync(dirname(path),{recursive:true});
 const raw=new DatabaseSync(path);
 raw.exec('PRAGMA foreign_keys=ON;');
 for(const file of readdirSync('migrations').filter(f=>f.endsWith('.sql')).sort())raw.exec(readFileSync('migrations/'+file,'utf8'));
 class Statement implements SqlStatement{
  constructor(readonly sql:string,readonly params:unknown[]=[]){}
  bind(...values:unknown[]){return new Statement(this.sql,values);}
  private args(){return this.params as Params;}
  async all<T>(){return {results:raw.prepare(this.sql).all(...this.args()) as T[]};}
  async first<T>(){return (raw.prepare(this.sql).get(...this.args()) as T|undefined)??null;}
  async run(){return this.runSync();}
  runSync(){return raw.prepare(this.sql).run(...this.args());}
 }
 const database:SqlDatabase={
  prepare:sql=>new Statement(sql),
  // Same contract as D1: the batch is one transaction.
  async batch(statements){raw.exec('BEGIN');try{const results=statements.map(s=>(s as Statement).runSync());raw.exec('COMMIT');return results;}catch(e){raw.exec('ROLLBACK');throw e;}}
 };
 return {raw,database};
}
