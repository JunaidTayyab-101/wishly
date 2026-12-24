import {DatabaseSync} from 'node:sqlite'
import {randomBytes,randomUUID,scrypt,timingSafeEqual} from 'node:crypto'
import {promisify} from 'node:util'

const derive=promisify(scrypt)
const db=new DatabaseSync('data/customers.sqlite')
db.exec(`
 CREATE TABLE IF NOT EXISTS customers (
  id TEXT PRIMARY KEY,email TEXT UNIQUE NOT NULL,salt TEXT NOT NULL,hash BLOB NOT NULL
 );
 CREATE TABLE IF NOT EXISTS logins (
  token TEXT PRIMARY KEY,customer TEXT REFERENCES customers(id),expires INTEGER NOT NULL
 );
`)
const attempts=new Map()
const lifetime=7*86400
export async function customers(req,res,json){
 const token=req.headers.cookie?.split('; ').find(c=>c.startsWith('wishly_customer='))?.split('=')[1]||''
 const now=Date.now()
 if(req.method==='GET'&&req.url==='/api/customer/session'){
  const user=db.prepare('SELECT id,email FROM customers JOIN logins ON customer=id WHERE token=? AND expires>?').get(token,now)
  return json(200,{user:user||null})
 }
 if(req.method!=='POST'||req.headers['content-type']!=='application/json')return json(400,{error:'Expected JSON.'})
 const secure=['localhost','127.0.0.1','::1'].includes(process.env.HOST||'127.0.0.1')?'':'; Secure'
 function cookie(value,seconds){
  res.setHeader('Set-Cookie','wishly_customer='+value+'; Path=/api/customer; HttpOnly; SameSite=Strict; Max-Age='+seconds+secure)
 }
 if(req.url==='/api/customer/logout'){
  db.prepare('DELETE FROM logins WHERE token=?').run(token)
  cookie('',0)
  return json(200,{user:null})
 }
 const signup=req.url==='/api/customer/signup'
 if(!signup&&req.url!=='/api/customer/login')return json(404,{error:'Unknown action.'})
 const ip=req.socket.remoteAddress
 const recent=(attempts.get(ip)||[]).filter(t=>now-t<60000)
 if(recent.length>=12)return json(429,{error:'Please try again in a minute.'})
 attempts.set(ip,[...recent,now])
 let raw=''
 req.setEncoding('utf8')
 for await(const part of req){
  raw+=part
  if(raw.length>2048)return json(413,{error:'Input too long.'})
 }
 let data
 try{data=JSON.parse(raw)}catch{return json(400,{error:'Invalid input.'})}
 const email=String(data?.email||'').trim().toLowerCase()
 const password=data?.password
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254||typeof password!=='string'||password.length<10||password.length>128)
  return json(400,{error:'Enter a valid email and a password of 10–128 characters.'})
 const current=db.prepare('SELECT * FROM customers WHERE email=?').get(email)
 const salt=current?.salt||randomBytes(16).toString('hex')
 const hash=await derive(password,salt,64,{N:32768,maxmem:67108864})
 const id=current?.id||randomUUID()
 if(signup){
  const result=db.prepare('INSERT OR IGNORE INTO customers VALUES(?,?,?,?)').run(id,email,salt,hash)
  if(!result.changes)return json(409,{error:'An account already exists. Please sign in.'})
 }else if(!current||!timingSafeEqual(hash,current.hash)){
  return json(401,{error:'Incorrect email or password.'})
 }
 const next=randomBytes(32).toString('hex')
 db.prepare('DELETE FROM logins WHERE token=? OR expires<=?').run(token,now)
 db.prepare('INSERT INTO logins VALUES(?,?,?)').run(next,id,now+lifetime*1000)
 cookie(next,lifetime)
 return json(200,{user:{id,email}})
}
