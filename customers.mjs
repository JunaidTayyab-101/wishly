import {DatabaseSync} from 'node:sqlite'
import {randomBytes,randomUUID,scrypt,timingSafeEqual} from 'node:crypto'
import {promisify} from 'node:util'

const derive=promisify(scrypt)
const attempts=new Map()
let db
function database(){
 if(process.env.VERCEL)throw Error('Customer accounts need a configured hosted database.')
 if(db)return db
 db=new DatabaseSync('data/customers.sqlite')
 db.exec(`
 CREATE TABLE IF NOT EXISTS customers (id TEXT PRIMARY KEY,email TEXT UNIQUE NOT NULL,salt TEXT NOT NULL,hash BLOB NOT NULL);
 CREATE TABLE IF NOT EXISTS logins (token TEXT PRIMARY KEY,customer TEXT REFERENCES customers(id),expires INTEGER NOT NULL);
 `)
 return db
}
const lifetime=7*86400
const project=()=>process.env.SUPABASE_URL?.replace(/\/$/,'')
const key=()=>process.env.SUPABASE_PUBLISHABLE_KEY
function remote(){return Boolean(project()&&key())}
function parseCookie(req){
 const raw=req.headers.cookie?.split('; ').find(c=>c.startsWith('wishly_customer='))?.slice('wishly_customer='.length)
 try{return JSON.parse(Buffer.from(raw||'','base64url').toString())}catch{return null}
}
function setCookie(res,session,seconds){
 const value=session?Buffer.from(JSON.stringify(session)).toString('base64url'):''
 const secure=process.env.VERCEL||!['localhost','127.0.0.1','::1'].includes(process.env.HOST||'127.0.0.1')?'; Secure':''
 res.setHeader('Set-Cookie',`wishly_customer=${value}; Path=/api/customer; HttpOnly; SameSite=Lax; Max-Age=${session?2592000:seconds}${secure}`)
}
async function auth(path,{method='GET',body,token}={}){
 const response=await fetch(project()+'/auth/v1'+path,{
  method,headers:{apikey:key(),'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},
  ...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(10000)
 })
 let result={}
 try{result=await response.json()}catch{}
 if(!response.ok){
  const status=response.status===400||response.status===422?400:response.status===401?401:502
  throw Object.assign(Error(result.msg||result.message||result.error_description||result.error||'Supabase Auth could not complete the request.'),{status})
 }
 return result
}
async function hosted(req,res,json){
 if(!remote())return json(503,{error:'Wishly accounts need SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY configured in the Vercel project settings.'})
 const path=req.url.split('?')[0]
 const saved=parseCookie(req)
 if(req.method==='GET'&&path==='/api/customer/session'){
  if(!saved?.access_token)return json(200,{user:null})
  try{
   const user=await auth('/user',{token:saved.access_token})
   return json(200,{user:{id:user.id,email:user.email}})
  }catch(error){
   if(!saved.refresh_token)return json(200,{user:null})
   try{
    const refreshed=await auth('/token?grant_type=refresh_token',{method:'POST',body:{refresh_token:saved.refresh_token}})
    setCookie(res,{access_token:refreshed.access_token,refresh_token:refreshed.refresh_token},refreshed.expires_in||3600)
    return json(200,{user:{id:refreshed.user.id,email:refreshed.user.email}})
   }catch{return json(200,{user:null})}
  }
 }
 if(req.method!=='POST'||req.headers['content-type']?.split(';')[0]!=='application/json')return json(400,{error:'Expected JSON.'})
 if(path==='/api/customer/logout'){
  if(saved?.access_token)try{await auth('/logout',{method:'POST',token:saved.access_token})}catch{}
  setCookie(res,null,0)
  return json(200,{user:null})
 }
 const signup=path==='/api/customer/signup'
 if(!signup&&path!=='/api/customer/login')return json(404,{error:'Unknown action.'})
 const now=Date.now(),ip=req.socket.remoteAddress
 const recent=(attempts.get(ip)||[]).filter(t=>now-t<60000)
 if(recent.length>=12)return json(429,{error:'Please try again in a minute.'})
 attempts.set(ip,[...recent,now])
 let raw=''
 req.setEncoding('utf8')
 for await(const part of req){raw+=part;if(raw.length>2048)return json(413,{error:'Input too long.'})}
 let data
 try{data=JSON.parse(raw)}catch{return json(400,{error:'Invalid input.'})}
 const email=String(data?.email||'').trim().toLowerCase(),password=data?.password
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254||typeof password!=='string'||password.length<10||password.length>128)
  return json(400,{error:'Enter a valid email and a password of 10–128 characters.'})
 try{
  const result=await auth(signup?'/signup':'/token?grant_type=password',{method:'POST',body:{email,password}})
  if(!result.session&&!result.access_token){
   if(signup)return json(200,{user:null,message:'Check your email to confirm your Wishly account, then sign in.'})
   throw Object.assign(Error('Sign in did not create a session.'),{status:401})
  }
  const session=result.session||result
  const user=result.user||session.user
  setCookie(res,{access_token:session.access_token,refresh_token:session.refresh_token},session.expires_in||3600)
  return json(200,{user:{id:user.id,email:user.email}})
 }catch(error){return json(error.status||502,{error:error.message})}
}
export async function customers(req,res,json){
 if(process.env.VERCEL)return hosted(req,res,json)
 const db=database()
 const path=req.url.split('?')[0]
 const token=req.headers.cookie?.split('; ').find(c=>c.startsWith('wishly_customer='))?.split('=')[1]||''
 const now=Date.now()
 if(req.method==='GET'&&path==='/api/customer/session'){
  const user=db.prepare('SELECT id,email FROM customers JOIN logins ON customer=id WHERE token=? AND expires>?').get(token,now)
  return json(200,{user:user||null})
 }
 if(req.method!=='POST'||req.headers['content-type']?.split(';')[0]!=='application/json')return json(400,{error:'Expected JSON.'})
 const secure=['localhost','127.0.0.1','::1'].includes(process.env.HOST||'127.0.0.1')?'':'; Secure'
 function cookie(value,seconds){res.setHeader('Set-Cookie','wishly_customer='+value+'; Path=/api/customer; HttpOnly; SameSite=Strict; Max-Age='+seconds+secure)}
 if(path==='/api/customer/logout'){
  db.prepare('DELETE FROM logins WHERE token=?').run(token);cookie('',0);return json(200,{user:null})
 }
 const signup=path==='/api/customer/signup'
 if(!signup&&path!=='/api/customer/login')return json(404,{error:'Unknown action.'})
 const recent=(attempts.get(req.socket.remoteAddress)||[]).filter(t=>now-t<60000)
 if(recent.length>=12)return json(429,{error:'Please try again in a minute.'})
 attempts.set(req.socket.remoteAddress,[...recent,now])
 let raw='';req.setEncoding('utf8')
 for await(const part of req){raw+=part;if(raw.length>2048)return json(413,{error:'Input too long.'})}
 let data;try{data=JSON.parse(raw)}catch{return json(400,{error:'Invalid input.'})}
 const email=String(data?.email||'').trim().toLowerCase(),password=data?.password
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254||typeof password!=='string'||password.length<10||password.length>128)return json(400,{error:'Enter a valid email and a password of 10–128 characters.'})
 const current=db.prepare('SELECT * FROM customers WHERE email=?').get(email),salt=current?.salt||randomBytes(16).toString('hex')
 const hash=await derive(password,salt,64,{N:32768,maxmem:67108864}),id=current?.id||randomUUID()
 if(signup){const result=db.prepare('INSERT OR IGNORE INTO customers VALUES(?,?,?,?)').run(id,email,salt,hash);if(!result.changes)return json(409,{error:'An account already exists. Please sign in.'})}
 else if(!current||!timingSafeEqual(hash,current.hash))return json(401,{error:'Incorrect email or password.'})
 const next=randomBytes(32).toString('hex')
 db.prepare('DELETE FROM logins WHERE token=? OR expires<=?').run(token,now)
 db.prepare('INSERT INTO logins VALUES(?,?,?)').run(next,id,now+lifetime*1000)
 cookie(next,lifetime);return json(200,{user:{id,email}})
}
