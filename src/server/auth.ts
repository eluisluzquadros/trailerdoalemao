import {randomBytes, scryptSync, timingSafeEqual, createHash, randomUUID} from 'node:crypto';
import {first,run,batch,stmt} from './db';
import {AppError} from './rules';
export const hash=(value:string)=>createHash('sha256').update(value).digest('hex');
export function passwordHash(password:string){const salt=randomBytes(16).toString('hex');return `${salt}:${scryptSync(password,salt,64).toString('hex')}`;}
export function passwordMatches(password:string,stored:string){const [salt,key]=stored.split(':');if(!salt||!key)return false;const actual=scryptSync(password,salt,64),expected=Buffer.from(key,'hex');return actual.length===expected.length&&timingSafeEqual(actual,expected);}
export async function rateLimit(key:string,max=10,windowMs=15*60*1000){
 const now=Date.now();const r=await first<{count:number;expires:number}>('SELECT count,expires FROM rate_limits WHERE key=?',key);
 if(r&&r.expires>now&&r.count>=max)throw new AppError('Muitas tentativas. Aguarde alguns minutos e tente novamente.',429);
 await run('INSERT INTO rate_limits VALUES(?,?,?) ON CONFLICT(key) DO UPDATE SET count=excluded.count,expires=excluded.expires',key,r&&r.expires>now?r.count+1:1,r&&r.expires>now?r.expires:now+windowMs);
}
export async function createAdmin(email:string,password:string){
 if(password.length<12)throw new Error('Use uma senha com pelo menos 12 caracteres.');
 await run('INSERT INTO admins VALUES(?,?,?)',randomUUID(),email.trim().toLowerCase(),passwordHash(password));
}
export async function login(email:string,password:string){
 await rateLimit('login-global',40);await rateLimit('login:'+hash(email.toLowerCase()),8);
 const row=await first<{id:string;email:string;password:string}>('SELECT * FROM admins WHERE email=?',email.trim().toLowerCase());
 const fallback='00000000000000000000000000000000:'+ '0'.repeat(128);
 const matches=passwordMatches(password,row?.password||fallback);
 if(!row||!matches)throw new AppError('E-mail ou senha incorretos.',401);
 const token=randomBytes(32).toString('hex');
 await batch([stmt('DELETE FROM sessions WHERE expires<?',Date.now()),stmt('INSERT INTO sessions VALUES(?,?,?)',hash(token),row.id,Date.now()+8*60*60*1000)]);
 return {token,email:row.email};
}
export function sessionToken(request:Request){return request.headers.get('cookie')?.split(';').map(s=>s.trim()).find(s=>s.startsWith('trailer_session='))?.slice('trailer_session='.length)||'';}
export async function requireAdmin(request:Request){const token=sessionToken(request);const r=await first<{email:string;id:string}>('SELECT a.email,a.id FROM sessions s JOIN admins a ON a.id=s.admin_id WHERE s.token_hash=? AND s.expires>?',hash(token),Date.now());if(!r)throw new AppError('Entre na sua conta para continuar.',401);return r;}
export async function logout(request:Request){await run('DELETE FROM sessions WHERE token_hash=?',hash(sessionToken(request)));}
// APP_URL may list several origins separated by commas (e.g. apex and www).
export function allowedOrigins(){return (process.env.APP_URL||'http://127.0.0.1:3010').split(',').map(v=>v.trim()).filter(Boolean).map(v=>new URL(v).origin);}
export function checkOrigin(request:Request){const origin=request.headers.get('origin');if(!origin||!allowedOrigins().includes(origin))throw new AppError('Origem da solicitação não permitida.',403);}
