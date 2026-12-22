// The same game room is shared with the Cloudflare edition. Only forward the
// game's fixed payload, never raw browser headers, cookies or arbitrary URLs.
const server='https://juqing-campus.elite-metal.workers.dev'
const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}})
export const config={path:'/api/campus'}
export default async request=>{
 const url=new URL(request.url)
 if(request.method!=='POST')return json({error:'method'},405)
 if(request.headers.get('origin')!==url.origin||!request.headers.get('content-type')?.startsWith('application/json'))return json({error:'origin'},403)
 if(Number(request.headers.get('content-length'))>768)return json({error:'size'},413)
 const bytes=new Uint8Array(768)
 const reader=request.body?.getReader()
 let n=0,m
 try{
  while(reader){
   const {value,done}=await reader.read()
   if(done)break
   if(n+value.length>768){await reader.cancel();return json({error:'size'},413)}
   bytes.set(value,n);n+=value.length
  }
  m=JSON.parse(new TextDecoder().decode(bytes.subarray(0,n)))
 }catch{return json({error:'json'},400)}
 if(typeof m?.room!=='string'||!/^(campus|[0-9a-f]{24})$/.test(m.room)||
    !['join','leave','wave','hello','invite','accept','sync'].includes(m.action))return json({error:'invalid'},400)
 const {room,action,id,session,pose,at,host}=m
 try{
  const response=await fetch(server+'/api/campus',{
   method:'POST',redirect:'error',headers:{'Origin':server,'Content-Type':'application/json'},
   body:JSON.stringify({room,action,id,session,pose,at,host}),signal:AbortSignal.timeout(6750)
  })
  if(!response.headers.get('content-type')?.includes('application/json'))return json({error:'upstream'},502)
  return json(await response.json(),response.status)
 }catch{return json({error:'retry'},503)}
}
