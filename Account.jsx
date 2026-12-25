import React,{useEffect,useRef,useState} from 'react'
import {X,ShieldCheck,Heart} from 'lucide-react'
import './account.css'

const online=location.protocol!=='file:'
async function account(action,data){
 const response=await fetch('/api/customer/'+action,data?{
  method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)
 }:{})
 if(!response.headers.get('content-type')?.includes('application/json'))throw Error('Wishly account service is unavailable. Please try again after the site finishes deploying.')
 const result=await response.json()
 if(!response.ok)throw Error(result.error)
 return result
}
function Login({mode,setMode,onUser}){
 const ref=useRef()
 const [error,setError]=useState('')
 const [busy,setBusy]=useState(false)
 const signup=mode==='signup'
 const title=signup?'Sign up':mode==='logout'?'Sign out':'Sign in'
 useEffect(()=>{ref.current.showModal()},[])
 async function submit(event){
  event.preventDefault()
  setBusy(true)
  try{
   const result=await account(mode,Object.fromEntries(new FormData(event.currentTarget)))
   if(result.message){setError(result.message);return}
   onUser(result.user)
   setMode('')
  }catch(e){setError(e.message)}finally{setBusy(false)}
 }
 return <dialog ref={ref} className="login" aria-labelledby="login-title" onCancel={()=>setMode('')}>
  <div className="bar"><h2 id="login-title">{title}</h2><button aria-label="Close" onClick={()=>setMode('')}><X/></button></div>
  <form onSubmit={submit}>
  {mode!=='logout'&&<>
   <p>Keep your cards and favorites together in this browser.</p>
   <label>Email<input type="email" name="email" autoComplete="username" required maxLength={254}/></label>
   <label>Password<input type="password" name="password" autoComplete={signup?'new-password':'current-password'} placeholder={signup?'At least 10 characters':''} minLength={10} maxLength={128} required/></label>
  </>}
  {error&&<span role="alert">{error}</span>}
  <button className="primary" disabled={busy}>{busy?'Please wait…':title}</button>
  {mode!=='logout'&&<button type="button" onClick={()=>setMode(signup?'login':'signup')}>{signup?'Already registered? Sign in':'New to Wishly? Sign up'}</button>}
  </form>
  </dialog>
}
export function CustomerApp({App}){
 const [user,setUser]=useState(null)
 const [mode,setMode]=useState('')
 useEffect(()=>{if(online)account('session').then(result=>setUser(result.user)).catch(()=>{})},[])
 const controls=online&&<div className="auth">{user?
 <button title={user.email} onClick={()=>setMode('logout')}>Sign out</button>:
 <><button onClick={()=>setMode('login')}>Sign in</button><button className="register" onClick={()=>setMode('signup')}>Sign up</button></>}</div>
 return <>
 <App key={user?.id||'guest'} user={user} controls={controls}/>
 {mode&&<Login key={mode} mode={mode} setMode={setMode} onUser={setUser}/>}
 </>
}
export function Footer({navigate,controls,occasions,choose}){
 return <footer><div className="wrap foot">
 <div><button className="brand" onClick={()=>navigate('Templates')}><i><Heart/></i>Wishly</button><p>© {new Date().getFullYear()} Wishly</p></div>
 <section><h3>Explore</h3>{['Templates','My cards','Favorites'].map(n=><button key={n} onClick={()=>navigate(n)}>{n}</button>)}</section>
 <section><h3>Occasions</h3><div className="foot-links">{occasions.map(n=><button key={n} onClick={()=>choose(n)}>{n}</button>)}</div></section>
 <section><h3>Company</h3><a href="/about.html">About</a><a href="/privacy.html">Privacy Policy</a><a href="/contact.html">Contact</a></section>
 <section><h3>Account</h3>{controls}<a href={online?'admin/':'http://127.0.0.1:4192/admin'}><ShieldCheck/>Admin dashboard</a></section>
 </div></footer>
}
