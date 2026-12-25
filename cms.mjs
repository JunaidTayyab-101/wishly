import {randomBytes,timingSafeEqual,createHash,createHmac} from 'node:crypto'
import {existsSync,readFileSync,writeFileSync,renameSync,mkdirSync} from 'node:fs'
import {gallery,occasions,withOccasions} from './catalog.mjs'
import {localLinks} from './localShares.mjs'

const {SUPABASE_URL,SUPABASE_SECRET_KEY,ADMIN_PASSWORD,HOST='127.0.0.1'}=process.env
const remote=Boolean(SUPABASE_URL && SUPABASE_SECRET_KEY)
const local=!process.env.VERCEL&&['127.0.0.1','localhost','::1'].includes(HOST)
const token=()=>randomBytes(32).toString('hex')
const owner=process.env.OWNER_EMAIL?.trim().toLowerCase()
const digest=value=>createHash('sha256').update(value).digest('hex')
const accountsFile='data/admins.json'
function localAccounts(){
 return existsSync(accountsFile)?JSON.parse(readFileSync(accountsFile,'utf8')):[]
}
async function accounts(){
 return remote?database('wishly_admins?select=email,digest'):localAccounts()
}
async function updateAccount(email,remove){
 const secret=remove?undefined:token()
 const entry={email,digest:secret&&digest(secret)}
 if(remote){
  if(remove)await database('wishly_admins?email=eq.'+encodeURIComponent(email),'DELETE')
  else await database('wishly_admins','POST',entry)
 }else{
  const rows=localAccounts()
  if(!remove&&rows.some(a=>a.email===email))throw Error('Duplicate admin')
  const next=remove?rows.filter(a=>a.email!==email):[...rows,entry]
  writeFileSync(accountsFile+'.tmp',JSON.stringify(next),{mode:0o600})
  renameSync(accountsFile+'.tmp',accountsFile)
 }
 return secret
}
if(!process.env.VERCEL)mkdirSync('data',{recursive:true})
let password=ADMIN_PASSWORD
if(!password && local){
 if(!existsSync('data/owner.txt'))writeFileSync('data/owner.txt',token(),{mode:0o600,flag:'wx'})
 password=readFileSync('data/owner.txt','utf8').trim()
}
const sign=value=>createHmac('sha256',String(password||'wishly')).update(value).digest('hex')
function makeSession(email,expected){const until=Date.now()+2592000000;const body=Buffer.from(JSON.stringify({email,until,digest:expected})).toString('base64url');return body+'.'+sign(body)}
function readSession(cookie){try{const [body,sig]=String(cookie||'').split('.');if(!body||sign(body)!==sig)return null;const data=JSON.parse(Buffer.from(body,'base64url').toString());return data.until>Date.now()?data:null}catch{return null}}
const failures=new Map()
const sessionCookie='wishly_owner'
const file='data/catalog.json'
const defaults={heading:'Greeting card maker',subtitle:'Choose a template, add your message, and download for free.',accent:'#bf154d',categories:['Birthday','Eid','Ramadan','Love','Friendship','Thank you','Wedding',...occasions],occasionPack:1,cards:gallery,revision:0}
export async function database(path,method='GET',body){
 const result=await fetch(new URL('/rest/v1/'+path,SUPABASE_URL),{
  method,headers:{apikey:SUPABASE_SECRET_KEY,'Content-Type':'application/json',Prefer:'return=representation'},
  body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(12000)
 })
 if(!result.ok)throw Error('Supabase CMS returned '+result.status)
 return result.json()
}
export async function catalog(){
 if(remote)return withOccasions((await database('wishly_cms?id=eq.1&select=content'))[0]?.content)??defaults
 return existsSync(file)?withOccasions(JSON.parse(readFileSync(file,'utf8'))):defaults
}
const text=(value,max)=>typeof value==='string' && value.trim().length>0 && value.length<=max
const color=value=>typeof value==='string' && /^#[0-9a-f]{6}$/i.test(value)
function valid(site){
 const {heading,subtitle,accent,categories,cards}=site
 if(!text(heading,65)||!text(subtitle,150)||!color(accent))return false
 if(!Array.isArray(categories)||!categories.length||categories.length>30||categories.some(c=>!text(c,30)||c==='All cards')||new Set(categories).size!==categories.length)return false
 if(!Array.isArray(cards)||cards.length>300||new Set(cards.map(c=>c.id)).size!==cards.length)return false
 return cards.every(c=>Number.isSafeInteger(c.id)&&c.id>=0&&categories.includes(c.category)&&text(c.title,65)&&text(c.name,55)&&color(c.color)&&Number.isInteger(c.font)&&c.font>=0&&c.font<=4&&
 (c.id<gallery.length||(/^data:image\/webp;base64,[a-z0-9+/=]+$/i.test(c.art)&&c.art.length<900000)))
}
export async function admin(req,res,json){
 const path=req.url
 const cookie=req.headers.cookie?.split('; ').find(x=>x.startsWith(sessionCookie+'='))?.split('=')[1]
 const now=Date.now()
 const session=readSession(cookie)
 const secure=local?'':'; Secure'
 if(process.env.VERCEL&&(!remote||!process.env.SUPABASE_PUBLISHABLE_KEY))
  return json(503,{error:'Admin service needs Supabase URL, publishable key and server secret configured in Vercel.'})
 if(req.method==='POST'&&(path==='/api/visit'||path==='/api/download')){
  try{const field=path==='/api/download'?'downloads':'visits';const rows=await database('wishly_stats?id=eq.1&select='+field);const value=(rows[0]?.[field]||0)+1;await database('wishly_stats?id=eq.1','PATCH',{[field]:value});return json(200,{[field]:value})}catch{return json(200,{visits:null})}
 }
 if(req.method==='GET'&&path==='/api/catalog'){
  const site=await catalog()
  return json(200,{...site,cards:site.cards.filter(c=>!c.hidden)})
 }
 if(!owner||!password||password.length<16)return json(503,{error:'Configure OWNER_EMAIL and an admin password on the server.'})
 if(local&&!['localhost','127.0.0.1','[::1]'].includes(new URL('http://'+req.headers.host).hostname))return json(403,{error:'Local access only'})
 if(req.method==='POST'&&req.headers['content-type']!=='application/json')return json(415,{error:'Expected JSON'})
 if(path==='/api/admin/login' && req.method==='POST'){
  const ip=req.socket.remoteAddress
  const attempts=(failures.get(ip)||[]).filter(t=>now-t<60000)
  if(attempts.length>=8)return json(429,{error:'Try again in a minute.'})
  const credentials=await read(req,1024)
  const email=String(credentials.email).trim().toLowerCase()
  const input=digest(String(credentials.password))
  const expected=email===owner?digest(password):(await accounts()).find(a=>a.email===email)?.digest
  if(!expected||!timingSafeEqual(Buffer.from(input),Buffer.from(expected))){
   failures.set(ip,[...attempts,now])
   return json(401,{error:'Incorrect email or password.'})
  }
  failures.delete(ip)
  res.setHeader('Set-Cookie',sessionCookie+'='+makeSession(email,expected)+'; Path=/api/admin; HttpOnly; SameSite=Strict; Max-Age=2592000'+secure)
  return json(200,{ok:true})
 }
 if(!session||session.until<=now)return json(401,{error:'Sign in to continue.'})
 if(session.email!==owner&&!(await accounts()).some(a=>a.email===session.email&&a.digest===session.digest))return json(401,{error:'Sign in to continue.'})
 if(path==='/api/admin/team'){
  const rows=await accounts()
  const team={owner,emails:rows.map(a=>a.email),canManage:session.email===owner}
  if(req.method==='GET')return json(200,team)
  if(!team.canManage)return json(403,{error:'Only the owner can manage administrators.'})
  if(req.method!=='POST')return json(405,{error:'Use POST'})
  const body=await read(req,1024)
  const email=String(body.email).trim().toLowerCase()
  if(email===owner||email.length>254||!/^\S+@\S+\.\S+$/.test(email))return json(400,{error:'Enter another email address.'})
  if(!body.remove&&team.emails.includes(email))return json(409,{error:'This administrator already exists.'})
  const secret=await updateAccount(email,body.remove)
  return json(200,{...team,secret,emails:(await accounts()).map(a=>a.email)})
 }
 if(req.method==='GET'&&path==='/api/admin/site'){let stats={};try{stats=(await database('wishly_stats?id=eq.1&select=visits,downloads'))[0]||{}}catch{}return json(200,{...await catalog(),visits:stats.visits??null,downloads:stats.downloads??null})}
 if(req.method==='POST'&&path==='/api/admin/logout'){
  res.setHeader('Set-Cookie',sessionCookie+'=; Path=/api/admin; HttpOnly; SameSite=Strict; Max-Age=0'+secure)
  return json(200,{ok:true})
 }
 if(path==='/api/admin/shares' && (!SUPABASE_URL||!process.env.SUPABASE_PUBLISHABLE_KEY)){
  if(req.method==='GET')return json(200,localLinks())
  if(req.method==='POST'){
   const {id}=await read(req,200)
   if(/^[a-f0-9-]{36}$/.test(id))return json(200,localLinks(id))
  }
 }
 if(path==='/api/admin/shares' && remote){
  if(req.method==='GET')return json(200,await database('wishly_cards?select=id,expires_at&order=expires_at.desc'))
  if(req.method==='POST'){
   const {id}=await read(req,200)
   if(/^[a-f0-9-]{36}$/.test(id))return json(200,await database('wishly_cards?id=eq.'+id,'DELETE'))
  }
 }
 if(path==='/api/admin/site'&&req.method==='POST'){
  const site=await read(req,12582912)
  if(!valid(site))return json(400,{error:'Check category, template and appearance fields.'})
  const current=await catalog()
  const conflict=()=>json(409,{error:'The catalog changed. Reload before editing again.'})
  if(site.revision!==current.revision)return conflict()
  site.revision++
  if(remote){
   const rows=await database('wishly_cms?id=eq.1&revision=eq.'+current.revision,'PATCH',{content:site,revision:site.revision})
   if(!rows.length)return conflict()
  }else{
   writeFileSync(file+'.tmp',JSON.stringify(site))
   renameSync(file+'.tmp',file)
  }
  return json(200,site)
 }
 return json(404,{error:'Connect Supabase with the server secret to manage shared links.'})
}
async function read(req,limit){
 let body=''
 req.setEncoding('utf8')
 for await(const chunk of req){
  body+=chunk
  if(body.length>limit)throw Error('Body too large')
 }
 return JSON.parse(body)
}
