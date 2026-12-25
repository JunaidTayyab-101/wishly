import React,{useState,useEffect,useRef} from 'react'
import {createRoot} from 'react-dom/client'
import {LayoutGrid,Cake,MoonStar,Landmark,Flower2,Heart,Blend,Search,Plus,X,Download,Bookmark,Trash2,PartyPopper,BookOpen,CalendarHeart,UsersRound} from 'lucide-react'
import {gallery,fonts} from './catalog.mjs'
import Admin from './Admin.jsx'
import '@fontsource-variable/dm-sans/index.css'
import '@fontsource-variable/fraunces/index.css'
import '@fontsource/pacifico/latin-400.css'
import '@fontsource/great-vibes/latin-400.css'
import '@fontsource/baloo-2/latin-800.css'
import './style.css'
import {CustomerApp,Footer} from './Account.jsx'
const pictures=import.meta.glob('./art/*.webp',{eager:true,import:'default'})
const categories={'All cards':LayoutGrid,Birthday:Cake,Eid:MoonStar,Ramadan:Landmark,Love:Heart,Friendship:UsersRound,'Thank you':Flower2,Wedding:Blend,'New Year':PartyPopper,"Valentine's Day":Heart,"Teachers' Day":BookOpen,"Parents' Day":UsersRound,Boyfriend:CalendarHeart}
const library=new Map()
function loadArt(id,art){
 if(id>=38&&id<=45)id=34+(id-34)%4
 const key=art||id
 if(!library.has(key)){
  const img=new Image()
  img.src=art||pictures['./art/'+id+'.webp']
  library.set(key,img.decode().then(()=>img))
 }
 return library.get(key)
}
function paint(canvas,card,img){
 const ctx=canvas.getContext('2d')
 ctx.save()
 ctx.scale(canvas.width/1000,canvas.width/1000)
 if(img)ctx.drawImage(img,0,0,1000,1250)
 else {ctx.fillStyle=card.paper;ctx.fillRect(0,0,1000,1250)}
 ctx.fillStyle=card.color
 ctx.textAlign='center'
 ctx.textBaseline='middle'
 function lines(value,y,width,height,initial,font,weight){
  if(!value.trim())return
  let rows,size=initial
  do{
   ctx.font=weight+' '+size+'px "'+font+'"'
   rows=[]
   for(const para of value.split('\n')){
    let line=''
    for(const word of para.split(' ')){
     if(line && ctx.measureText(line+' '+word).width>width){rows.push(line);line=''}
     line+=(line?' ':'')+word
    }
    rows.push(line)
   }
   if(rows.length*size*1.13<=height && rows.every(l=>ctx.measureText(l).width<=width))break
   size-=2
  }while(size>10)
  rows.forEach((l,i)=>ctx.fillText(l,500,y+(i-(rows.length-1)/2)*size*1.13,width))
 }
 const blank=card.id===-1
 const seasonal=card.id>=30&&card.id<=45&&!card.art
 const middle=seasonal?235:blank?625:([333,314,378,363,356,335,340,350,345,330,340,340][card.id]??340)
 const has=!!card.message.trim()
 const width=card.id===33?610:card.id===7?585:card.id===2?610:card.id===4?665:765
 lines(card.title,middle-(has?(seasonal?65:96):0),width,seasonal?(has?240:345):has?296:445,[189,150,138,155,130][card.font]*card.size/100,fonts[card.font],[400,550,400,800,700][card.font])
 lines(card.message,middle+(seasonal?125:120),width-60,seasonal?106:164,50,'DM Sans Variable',600)
 ctx.restore()
}
function Card({card,large=false}){
 const ref=useRef()
 useEffect(()=>{
  let active=true
  const canvas=ref.current
  canvas.dataset.ready='false'
  Promise.all([card.id<0?null:loadArt(card.id,card.art),document.fonts.load([400,550,400,800,700][card.font]+' 40px "'+fonts[card.font]+'"'),document.fonts.load('600 40px "DM Sans Variable"')]).then(([img])=>{
    if(active){paint(canvas,card,img);canvas.dataset.ready='true'}
  })
  return ()=>{active=false}
 },[card])
 return <canvas ref={ref} width={large?1200:480} height={large?1500:600} aria-label={card.title+' '+card.message}/>
}
function useLocal(key){
 const [data,update]=useState(()=>{try{return JSON.parse(localStorage.getItem(key))||[]}catch{return []}})
 return [data,next=>{try{localStorage.setItem(key,JSON.stringify(next));update(next);return true}catch{alert('Browser storage is unavailable. Download your card to keep it.');return false}}]
}
function Share({card}){
 const [link,setLink]=useState('')
 const [busy,setBusy]=useState(false)
 const [notice,setNotice]=useState('')
 const field=useRef()
 async function create(){
  setBusy(true)
  setNotice('')
  try{
   const response=await fetch('/api/cards',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...card,art:undefined})})
   if(!response.ok)throw Error()
   const {id}=await response.json()
   setLink(location.origin+'/#card='+id)
  }catch{setNotice('Could not create a link. Check your connection and try again.')}
  finally{setBusy(false)}
 }
 async function copy(){
  try{await navigator.clipboard.writeText(link);setNotice('Link copied')}
  catch{field.current.select();setNotice('Select Copy to copy the highlighted link.')}
 }
 return <div className="share">
 <small>{['localhost','127.0.0.1'].includes(location.hostname)?'Local preview links work on this computer for 30 days.':'Anyone with the link can open a copy for 30 days.'}</small>
 {link?<div className="actions"><input ref={field} aria-label="Card link" readOnly value={link} onFocus={e=>e.target.select()}/><button onClick={copy}>Copy link</button></div>:<button disabled={busy} onClick={create}>{busy?'Creating…':'Create link'}</button>}
 <div role="status">{notice}</div></div>
}
function Editor({initial,close,save,remove}){
 const [card,set]=useState(initial)
 const [deleting,confirmDelete]=useState(false)
 const dialog=useRef()
 useEffect(()=>{dialog.current.showModal()},[])
 const change=patch=>set({...card,...patch})
 function download(){fetch('/api/download',{method:'POST'}).catch(()=>{})
  const canvas=dialog.current.querySelector('canvas')
  if(canvas.dataset.ready!=='true')return
  const a=document.createElement('a')
  a.href=canvas.toDataURL('image/png')
  a.download='Wishly-'+card.name+'.png'
  a.click()
 }
 return <dialog aria-labelledby="editor" ref={dialog} onCancel={close}>
 <div className="bar"><h2 id="editor">Edit card</h2><button aria-label="Close editor" onClick={close}><X/></button></div>
 <div className="workspace"><div className="preview"><Card card={card} large/></div>
 <section className="fields">
 <label>Greeting<textarea rows="2" maxLength={65} value={card.title} onChange={e=>change({title:e.target.value.split('\n').slice(0,3).join('\n')})}/></label>
 <label>Personal message<textarea rows="2" placeholder="Add a wish or your name" maxLength={105} value={card.message} onChange={e=>change({message:e.target.value.split('\n').slice(0,4).join('\n')})}/></label>
 <label>Lettering<select value={card.font} onChange={e=>change({font:+e.target.value})}>{fonts.map((f,i)=><option key={f} value={i}>{f.replace(' Variable','')}</option>)}</select></label>
 <label>Text size<input type="range" min="55" max="135" value={card.size} onChange={e=>change({size:+e.target.value})}/></label>
 <div className="palette"><label>Text color<input type="color" value={card.color} onInput={e=>change({color:e.target.value})} onChange={e=>change({color:e.target.value})}/></label>
 {card.id<0&&<label>Paper<input type="color" value={card.paper} onChange={e=>change({paper:e.target.value})}/></label>}
 <button onClick={()=>set(initial)}>Reset</button></div>
 <div className="inks">
 {Object.entries({Plum:'#471534',Rose:'#ae0d44',Ocean:'#163c74',Green:'#075344',Gold:'#ffde90',White:'#ffffff'}).map(([name,color])=><button key={name} aria-label={name+' text'} aria-pressed={card.color===color} style={{'--swatch':color}} onClick={()=>change({color})}/>)}
 <input key={card.color} aria-label="Hex color" defaultValue={card.color} maxLength={7} onChange={e=>{if(/^#?[a-f0-9]{6}$/i.test(e.target.value))change({color:'#'+e.target.value.replace('#','')})}} onBlur={e=>{e.target.value=card.color}}/>
 </div>
 <button className="primary" onClick={download}><Download/>Download PNG</button>
 {deleting?<div className="actions" role="group" aria-label="Delete this saved card?"><strong>Delete card?</strong><button autoFocus onClick={()=>confirmDelete(false)}>Cancel</button><button className="primary" onClick={()=>remove(card.key)}>Delete</button></div>:
 <div className="actions"><button onClick={()=>save(card)}><Bookmark/>Save to My cards</button>{card.key&&<button aria-label="Delete saved card" onClick={()=>confirmDelete(true)}><Trash2/>Delete</button>}</div>}
 {location.protocol!=='file:'&&<Share key={JSON.stringify({...card,art:undefined})} card={card}/>}
 </section></div></dialog>
}
function App({user,controls}){
 const [site,setSite]=useState(null)
 useEffect(()=>{
  if(location.protocol==='file:')return
  fetch('/api/catalog').then(r=>r.json()).then(data=>{
   if(data.cards){setSite(data);document.documentElement.style.setProperty('--berry',data.accent)}
  }).catch(()=>{})
 },[])
 const collection=site?.cards??gallery
 const [page,go]=useState('Templates'), [cat,filter]=useState('All cards'),[query,search]=useState(''),[edit,open]=useState(null)
 const suffix=user?'-'+user.id:''
 const [fav,star]=useLocal('wishly-favorites'+suffix),[saved,save]=useLocal('wishly-saved'+suffix)
 const [notice,setNotice]=useState('')
 useEffect(()=>{
  const id=location.hash.match(/^#card=([a-f0-9-]{36})$/)?.[1]
  if(!id)return
  setNotice('Opening shared card…')
  fetch('/api/cards/'+id).then(response=>{
   if(!response.ok)throw Error()
   return response.json()
  }).then(card=>{
   const base=gallery.find(c=>c.id===card.id)||{name:'Custom',category:'Custom'}
   open({...base,...card})
   setNotice('')
  }).catch(()=>setNotice('This link has expired or the card is unavailable.'))
 },[])
 function navigate(name){go(name);filter('All cards');search('');window.scrollTo(0,0)}
 const source=page==='My cards'?saved:page==='Favorites'?collection.filter(d=>fav.includes(d.id)):collection
 const list=source.filter(d=>{
  const aliases={Boyfriend:'anniversary months monthsary boyfriend bf', "Teachers' Day":'teacher day teachers day', "Parents' Day":'parent day parents day', "Valentine's Day":'valentine day valentines day',Ramadan:'Ramzan Ramzaan Ramazan',Friendship:'friends best friend bestie BFF',Love:'valentine romance anniversary'}
  const words=[d.name,d.category,d.title,d.message,aliases[d.category]].join(' ').toLowerCase().replaceAll('\n',' ')
  return (cat==='All cards'||cat===d.category)&&words.includes(query.trim().toLowerCase())
 })
 return <><header><div className="wrap top">
 <button className="brand" onClick={()=>navigate('Templates')}><i><Heart/></i>Wishly</button>
 <nav>{['Templates','My cards','Favorites'].map(n=><button key={n} aria-current={page===n?'page':undefined} onClick={()=>navigate(n)}>{n}</button>)}</nav>
 <div className="top-actions">{controls}<button className="primary" onClick={()=>open({id:-1,title:'For you',message:'',color:'#641134',paper:'#ffe6eb',size:100,font:0,name:'Custom',category:'Custom'})}><Plus/>Create card</button></div>
 </div></header>
 <main className="wrap">
 {notice&&<p role="status">{notice}</p>}
 {page==='Templates'&&<div className="hero"><div><h1>{site&&site.heading!=='Greeting card maker'?site.heading:<>Greeting card<br/>maker</>}<span aria-hidden="true"/></h1><p>{site?.subtitle??'Choose a template, add your message, and download for free.'}</p></div></div>}
 <div className="bar">{page==='Templates'?<h2>Explore templates</h2>:<h1>{page}</h1>}
 <div className="search"><Search/><input type="search" aria-label="Search templates" placeholder={page==='My cards'?'Search my cards':'Search templates'} value={query} onChange={e=>search(e.target.value)}/></div></div>
 <div className="filters">{(site?['All cards',...site.categories]:Object.keys(categories)).map(name=>{const Icon=Object.hasOwn(categories,name)?categories[name]:LayoutGrid;return <button key={name} aria-pressed={cat===name} onClick={()=>filter(name)}><Icon/>{name}</button>})}</div>
 <div className="grid">{list.map(d=><article key={d.key||d.id}><button className="card" aria-label={'Edit '+d.name+' '+d.title} onClick={()=>open(d)}><Card card={d}/></button>
 {!d.key&&<button className="fav" aria-label={'Favorite '+d.name} aria-pressed={fav.includes(d.id)} onClick={()=>star(fav.includes(d.id)?fav.filter(i=>i!==d.id):[...fav,d.id])}><Heart/></button>}</article>)}</div>
 {!list.length&&<div className="empty" role="status"><p>{query||cat!=='All cards'?'No matching cards. Try another search.':page==='Favorites'?'Tap the heart on a template to keep it here.':'Save a card in the editor to reopen it on this device.'}</p><button className="primary" onClick={()=>navigate('Templates')}>Browse templates</button></div>}
 </main>
 <Footer controls={controls} navigate={navigate} occasions={site?.categories??Object.keys(categories).slice(1)} choose={name=>{navigate('Templates');filter(name)}}/>
 {edit&&<Editor initial={edit} close={()=>open(null)} save={d=>{if(save([{...d,key:d.key||Date.now()},...saved.filter(v=>v.key!==d.key)])){open(null);navigate('My cards')}}} remove={key=>{if(save(saved.filter(d=>d.key!==key)))open(null)}}/>}</>
}
const route=location.pathname.replace(/\/+$/,'')
try{if(!sessionStorage.getItem('wishly-visit')){sessionStorage.setItem('wishly-visit','1');fetch('/api/visit',{method:'POST'}).catch(()=>{})}}catch{}
createRoot(document.getElementById('root')).render(/(?:^|\/)admin$/.test(route)?<Admin Card={Card}/>:<CustomerApp App={App}/>)
