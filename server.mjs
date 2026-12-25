import {createServer} from 'node:http'
import {readFileSync} from 'node:fs'
import {randomUUID} from 'node:crypto'
import {admin,catalog} from './cms.mjs'
import {localCard} from './localShares.mjs'
import {customers} from './customers.mjs'

let home
const {SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY}=process.env
async function storage(id,card){
 if(!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY)return localCard(id,card)
 const url=new URL('/rest/v1/wishly_cards',SUPABASE_URL)
 if(!card){
  url.searchParams.set('id','eq.'+id)
  url.searchParams.set('select','card')
 }
 const result=await fetch(url,{
  method:card?'POST':'GET',
  headers:{apikey:SUPABASE_PUBLISHABLE_KEY,'Content-Type':'application/json','x-wishly-link':id},
  body:card?JSON.stringify({id,card}):undefined,
  signal:AbortSignal.timeout(10000)
 })
 if(!result.ok)throw Error('Supabase returned '+result.status)
 if(!card)return (await result.json())[0]?.card
}

const colorPattern = /^#[a-f0-9]{6}$/i
const within = (n,min,max) => Number.isInteger(n) && n>=min && n<=max
function validate({id,title,message,color,paper,size,font}){
 if(!within(id,-1,Number.MAX_SAFE_INTEGER) || !within(size,55,135) || !within(font,0,4)) return
 if(typeof title!=='string'||title.length>65||title.split('\n').length>3) return
 if(typeof message!=='string'||message.length>105||message.split('\n').length>4) return
 if(typeof color!=='string'||!colorPattern.test(color)) return
 if(id===-1 && (typeof paper!=='string'||!colorPattern.test(paper))) return
 return {id,title,message,color,size,font,paper:id===-1?paper:undefined}
}

export async function handle(req,res){
 res.setHeader('Cache-Control','no-store')
 res.setHeader('Referrer-Policy','no-referrer')
 res.setHeader('X-Content-Type-Options','nosniff')
 function json(status,value){
  res.writeHead(status,{'Content-Type':'application/json'})
  res.end(JSON.stringify(value))
 }
 try {
  if(req.url.startsWith('/api/customer/'))return await customers(req,res,json)
  if(req.url==='/api/catalog'||req.url==='/api/visit'||req.url==='/api/download'||req.url.startsWith('/api/admin/'))return await admin(req,res,json)
  if(req.method==='GET' && ['/','/admin','/admin/'].includes(req.url.split('?')[0])){
   home??=readFileSync(new URL('./dist/index.html',import.meta.url))
   res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'})
   return res.end(home)
  }
  if(req.method==='POST' && req.url==='/api/cards'){
   if(req.headers['content-type']!=='application/json') return json(415,{error:'Expected JSON'})
   let body=''
   req.setEncoding('utf8')
   for await(const part of req){
    body+=part
    if(body.length>4096)return json(413,{error:'Card too large'})
   }
   let card
   try{card=validate(JSON.parse(body))}catch{}
   if(!card)return json(400,{error:'Invalid card'})
   if(card.id!==-1&&!(await catalog()).cards.some(c=>c.id===card.id&&!c.hidden))return json(400,{error:'Unknown template'})
   const id=randomUUID()
   await storage(id,card)
   return json(201,{id})
  }
  const match=req.url.match(/^\/api\/cards\/([0-9a-f-]{36})$/)
  if(req.method==='GET' && match){
   const card=await storage(match[1])
   if(card&&validate(card)){
    const template=(await catalog()).cards.find(c=>c.id===card.id)
    if(card.id===-1||template)return json(200,{...template,...validate(card)})
   }
  }
  json(404,{error:'Not found'})
 }catch(error){
  console.error(error.message)
  json(500,{error:'Unable to access cards'})
 }
}
const server=createServer(handle)
const port=Number(process.env.PORT||4194)
const host=process.env.HOST||'127.0.0.1'
if(!process.env.VERCEL)server.listen(port,host,()=>console.log('Wishly running at http://'+host+':'+port))
