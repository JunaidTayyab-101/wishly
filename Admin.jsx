import React,{useState,useEffect} from 'react'
import {Images,Tags,Brush,UsersRound,Plus,Pencil,Eye,EyeOff,Shield} from 'lucide-react'
import {fonts} from './catalog.mjs'
import './admin.css'

const tabs={Templates:Images,Categories:Tags,Appearance:Brush,'Shared cards':UsersRound,Administrators:Shield}
async function request(path,data){
 const res=await fetch('/api/admin/'+path,data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{})
 const type=res.headers.get('content-type')||''
 if(!type.includes('application/json'))throw Error('Admin API is unavailable. Redeploy Wishly with the Vercel API function enabled.')
 const result=await res.json()
 if(!res.ok)throw Error(result.error)
 return result
}
async function artwork(file){
 const image=await createImageBitmap(file)
 const canvas=document.createElement('canvas')
 canvas.width=960
 canvas.height=1200
 const scale=Math.max(960/image.width,1200/image.height)
 const w=image.width*scale,h=image.height*scale
 canvas.getContext('2d').drawImage(image,(960-w)/2,(1200-h)/2,w,h)
 image.close()
 return canvas.toDataURL('image/webp',.88)
}
export default function Admin({Card}){
 const [site,setSite]=useState(null),[page,setPage]=useState('Templates')
 const [note,notify]=useState(''),[query,search]=useState(''),[draft,edit]=useState(null)
 const [shares,setShares]=useState([]),[busy,setBusy]=useState(false)
 const [team,setTeam]=useState(null)
 const [confirmation,ask]=useState(null)
 useEffect(()=>{request('site').then(setSite).catch(e=>{if(e.message!=='Sign in to continue.')notify(e.message)})},[])
 async function run(action){
  setBusy(true);notify('')
  try{await action()}catch(e){notify(e.message);if(e.message==='Sign in to continue.')setSite(null)}
  finally{setBusy(false)}
 }
 function publish(next){
  return run(async()=>{
   const result=await request('site',next)
   setSite(result);edit(null);notify('Changes published.')
  })
 }
 function visit(name){
  setPage(name);notify('');edit(null);search('');setTeam(null);ask(null)
  if(name==='Administrators')run(async()=>setTeam(await request('team')))
  if(name==='Shared cards')run(async()=>setShares(await request('shares')))
 }
 if(!site)return <main className="owner"><form onSubmit={e=>{
  e.preventDefault()
  const password=e.target.password.value
  const email=e.target.email.value
  run(async()=>{await request('login',{email,password});setSite(await request('site'));visit('Templates')})
 }}>
 <a href="/">Wishly</a><h1>Admin sign in</h1>
 <label>Email<input name="email" type="email" required autoComplete="username"/></label>
 <label>Admin password<input name="password" type="password" required autoComplete="current-password"/></label>
 <button disabled={busy} className="primary">Sign in</button><span role="status">{note}</span></form></main>
 const {cards,categories}=site
 const existing=draft&&cards.some(c=>c.id===draft.id)
 const change=patch=>edit({...draft,...patch})
 return <div className="cms">
 <aside><a href="/">Wishly</a>
 {Object.entries(tabs).map(([name,Icon])=><button key={name} className={name===page?'selected':''} onClick={()=>visit(name)}><Icon/>{name}</button>)}
 <button onClick={()=>run(async()=>{await request('logout',{});setSite(null);setShares([]);setTeam(null);ask(null)})}>Sign out</button></aside>
 <main><div className="bar"><h1>{draft?existing?'Edit template':'Add template':page}</h1>{site.visits!=null&&<p>Total visitors: {site.visits} · Total downloads: {site.downloads??0}</p>}
 {page==='Templates'&&!draft&&<button className="primary" onClick={()=>{notify('');edit({name:'',id:Date.now(),category:categories[0],title:'Best wishes',font:0,color:'#441334',message:'',size:100})}}><Plus/>Add template</button>}</div>
 <p role="status">{note}</p>
 {confirmation&&<div className="actions"><strong>{confirmation.message}</strong><button onClick={()=>ask(null)}>Cancel</button><button className="primary" onClick={()=>{ask(null);run(confirmation.action)}}>Confirm</button></div>}
 {page==='Administrators'?team&&<section className="team">
 <strong>Owner</strong><p>{team.owner}</p>
 {team.emails.map(email=><div className="bar" key={email}><span>{email}</span>{team.canManage&&<button disabled={busy} onClick={()=>ask({message:'Revoke admin access for '+email+'?',action:async()=>setTeam(await request('team',{email,remove:true}))})}>Revoke access</button>}</div>)}
 {team.canManage&&<form onSubmit={e=>{
  e.preventDefault()
  const form=e.currentTarget,email=form.email.value.trim()
  ask({message:'Grant '+email+' full content management access?',action:async()=>{setTeam(await request('team',{email}));form.reset()}})
 }}>
 <label>New administrator email<input type="email" required name="email" placeholder="name@example.com"/></label>
 <button className="primary" disabled={busy}>Add administrator</button>
 {team.secret&&<><label>New admin password<input readOnly value={team.secret} onFocus={e=>e.target.select()}/></label><small>Copy this password now and share it privately. It appears only once.</small><button type="button" onClick={()=>setTeam({...team,secret:null})}>Done</button></>}
 </form>}</section>:draft?<div className="draft"><div>{draft.art||existing?<Card card={draft}/>:<p>Upload a portrait image. Leave space near the top for the greeting.</p>}</div>
 <form onSubmit={e=>{e.preventDefault();publish({...site,cards:existing?cards.map(c=>c.id===draft.id?draft:c):[draft,...cards]})}}>
 <label>Template name<input required maxLength={55} value={draft.name} onChange={e=>change({name:e.target.value})}/></label>
 <label>Occasion<select value={draft.category} onChange={e=>change({category:e.target.value})}>{categories.map(c=><option key={c}>{c}</option>)}</select></label>
 <label>Greeting<textarea required maxLength={65} value={draft.title} onChange={e=>change({title:e.target.value.split('\n').slice(0,3).join('\n')})}/></label>
 <label>Font<select value={draft.font} onChange={e=>change({font:+e.target.value})}>{fonts.map((f,i)=><option key={f} value={i}>{f}</option>)}</select></label>
 <label>Text color<input type="color" value={draft.color} onChange={e=>change({color:e.target.value})}/></label>
 <label>Artwork · 4 × 5 portrait<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>{
 const file=e.target.files[0]
 if(file)run(async()=>{const art=await artwork(file);if(art.length>900000)throw Error('Use a smaller image.');edit(prev=>prev&&({...prev,art}))})
 }}/></label>
 <button className="primary" disabled={busy||(!draft.art&&!existing)}>Publish changes</button>
 <button type="button" onClick={()=>edit(null)}>Cancel</button></form></div>
 :page==='Templates'?<>
 <input type="search" aria-label="Search templates" placeholder="Search templates" value={query} onChange={e=>search(e.target.value)}/>
 <div className="rows"><div className="row labels"><span>Template</span><span>Occasion</span><span>Visibility</span></div>
 {cards.filter(c=>(c.name+' '+c.category).toLowerCase().includes(query.toLowerCase())).map(c=><div className="row" key={c.id}>
 <div className="thumb"><Card card={c}/>{c.name}</div><span>{c.category}</span>
 <button className={c.hidden?'hidden':'visible'} disabled={busy} aria-label={(c.hidden?'Show ':'Hide ')+c.name} onClick={()=>publish({...site,cards:cards.map(v=>v.id===c.id?{...v,hidden:!v.hidden}:v)})}>{c.hidden?<EyeOff/>:<Eye/>}{c.hidden?'Hidden':'Visible'}</button>
 <button onClick={()=>{notify('');edit(c)}}><Pencil/>Edit</button></div>)}</div></>
 :page==='Appearance'?<form onSubmit={e=>{e.preventDefault();publish({...site,...Object.fromEntries(new FormData(e.target))})}}>
 <label>Homepage heading<input name="heading" required maxLength={65} defaultValue={site.heading}/></label>
 <label>Introduction<textarea name="subtitle" required maxLength={150} defaultValue={site.subtitle}/></label>
 <label>Button color<select name="accent" defaultValue={site.accent}><option value="#bf154d">Raspberry</option><option value="#662452">Plum</option><option value="#09655b">Emerald</option><option value="#394692">Indigo</option></select></label>
 <button className="primary" disabled={busy}>Publish changes</button></form>
 :page==='Categories'?<div className="catlist">{[...categories,''].map(name=><form key={name} onSubmit={e=>{
 e.preventDefault()
 const value=e.target.category.value.trim()
 if(!value||categories.includes(value)||value==='All cards')return notify('Use a new category name.')
 publish({...site,categories:name?categories.map(c=>c===name?value:c):[...categories,value],cards:cards.map(c=>c.category===name?{...c,category:value}:c)})
 if(!name)e.target.reset()
 }}><input name="category" aria-label={name||'New category'} required maxLength={30} defaultValue={name} placeholder="New category"/>
 <button disabled={busy}>{name?'Rename':'Add'}</button>
 {name&&!cards.some(c=>c.category===name)&&<button type="button" onClick={()=>publish({...site,categories:categories.filter(c=>c!==name)})}>Remove</button>}</form>)}</div>
 :<section>{!shares.length&&!note&&!busy&&<p>No shared cards yet.</p>}{shares.map(s=><div className="bar" key={s.id}><a href={'/#card='+s.id}>Open card {s.id.slice(0,8)}</a><span>Expires {new Date(s.expires_at).toLocaleDateString()}</span><button disabled={busy} onClick={()=>{ask({message:'Permanently revoke this link?',action:async()=>{await request('shares',{id:s.id});setShares(await request('shares'))}})}}>Revoke</button></div>)}</section>}
 </main></div>
}
