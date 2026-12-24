import {handle} from '../server.mjs'

export default function wishlyApi(req,res){
 const path=Array.isArray(req.query?.path)?req.query.path.join('/'):String(req.query?.path||'')
 const url=new URL(req.url,'http://wishly.local')
 url.searchParams.delete('path')
 req.url='/api/'+path+(url.searchParams.size?'?'+url.searchParams.toString():'')
 return handle(req,res)
}
