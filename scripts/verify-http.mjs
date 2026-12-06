import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const base='http://127.0.0.1:3010';
let cookie='';
async function call(path,method='GET',body,origin=base){
 const response=await fetch(base+'/api/'+path,{method,headers:{origin,'Content-Type':'application/json',...(cookie?{cookie}:{})},body:body===undefined?undefined:JSON.stringify(body)});
 const data=await response.json();return {response,data};
}
assert.equal((await call('admin/data')).response.status,401);
assert.equal((await call('auth/login','POST',{},'https://invalid.example')).response.status,403);
assert.equal((await call('order/'+'0'.repeat(64))).response.status,404);
const catalog=(await call('catalog')).data;
assert.equal(catalog.products.length,43);
const input={items:[{productId:'xis-salada',quantity:2,addonIds:[],note:''}],fulfillment:'delivery',zoneId:'guaiba-centro'};
assert.equal((await call('quote','POST',input)).data.total,6100);
assert.equal((await call('quote','POST',{...input,fulfillment:'pickup'})).data.total,5400);
const credentials=readFileSync('.local/admin-access.txt','utf8');
const signed=await call('auth/login','POST',{email:credentials.match(/E-mail: (.+)/)[1].trim(),password:credentials.match(/Senha: (.+)/)[1].trim()});
assert.equal(signed.response.status,200);
const setCookie=signed.response.headers.get('set-cookie');
assert.match(setCookie,/HttpOnly/i);assert.match(setCookie,/SameSite=strict/i);
cookie=setCookie.split(';')[0];
assert.equal((await call('admin/data')).response.status,200);
let categoryId,productId;
try {
 categoryId=(await call('admin/categories','POST',{name:'Verificação temporária',sort:999})).data.id;
 assert.ok(categoryId);
 productId=(await call('admin/products','POST',{categoryId,name:'Produto de verificação',price:1234,available:true})).data.id;
 assert.ok(productId);
 assert.equal((await call('admin/categories/'+categoryId,'DELETE')).response.status,409);
 assert.equal((await call('quote','POST',{items:[{productId,quantity:1,addonIds:[],note:''}],fulfillment:'pickup'})).data.total,1234);
 assert.equal((await call('admin/products','POST',{id:productId,categoryId,name:'Produto de verificação',price:1500,available:false})).response.status,200);
 assert.equal((await call('quote','POST',{items:[{productId,quantity:1,addonIds:[],note:''}],fulfillment:'pickup'})).response.status,409);
} finally {
 if(productId)assert.equal((await call('admin/products/'+productId,'DELETE')).response.status,200);
 if(categoryId)assert.equal((await call('admin/categories/'+categoryId,'DELETE')).response.status,200);
 await call('auth/logout','POST',{});
}
assert.equal((await call('admin/data')).response.status,401);
console.log('HTTP: catálogo, frete, retirada, origem, autenticação, cookie, CRUD e logout aprovados. Dados temporários removidos.');

