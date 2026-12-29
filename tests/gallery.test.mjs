// Después de compilar con NITRO_PRESET=netlify. No usa datos reales.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import jpeg from 'jpeg-js'
import {randomUUID} from 'node:crypto'

process.env.NUXT_SUPABASE_URL='https://test.invalid'
process.env.NUXT_SUPABASE_SECRET_KEY='sb_secret_fixture'
process.env.NUXT_PUBLIC_DEMO='false'
let gallery={revision:randomUUID(),photos:[]}
let missingTable=false
const files=new Map()
globalThis.fetch=async(url,opts)=>{
  const {hostname,pathname}=new URL(url)
  assert.equal(hostname,'test.invalid')
  if(pathname==='/rest/v1/rpc/admin_session')return Response.json({id:randomUUID()})
  if(pathname==='/rest/v1/portal_gallery'){
    if(missingTable)return Response.json({code:'PGRST205',message:'missing table'},{status:404})
    if(opts.method==='PATCH'){
      gallery=JSON.parse(opts.body)
      return Response.json([{id:1}])
    }
    return Response.json(gallery)
  }
  assert.match(pathname,/^\/storage\/v1\/object\/(authenticated\/)?portal-gallery/)
  const key=pathname.split('/').pop()
  if(opts.method==='GET')return new Response(files.get(key))
  if(opts.method==='POST')files.set(key,opts.body)
  if(opts.method==='DELETE')for(const k of JSON.parse(opts.body).prefixes)files.delete(k)
  return Response.json({})
}
const {default:handler}=await import('../.netlify/functions-internal/server/main.mjs')
const call=(path,headers={},method='GET',body)=>handler(new Request('https://example.invalid/api/'+path,{headers,method,body}))
const auth={cookie:'casa_sol_session='+'a'.repeat(64),'x-casa-sol':'1'}
test('Solo administración recibe la indicación de la migración pendiente',async()=>{
  missingTable=true
  try{
    const admin=await call('admin/gallery',auth)
    assert.equal(admin.status,503)
    assert.match((await admin.json()).message,/010_gallery\.sql/)
    const portal=await call('gallery')
    assert.equal(portal.status,503)
    assert.doesNotMatch(await portal.text(),/010_gallery|PGRST205/)
  }finally{missingTable=false}
})
const change=(action,id='',body)=>call('admin/gallery',{...auth,'x-action':action,'x-photo':id,
  'x-revision':gallery.revision,'content-type':'image/jpeg'},'POST',body)
test('Galería privada para edición y lectura pública de fotos publicadas',async()=>{
  assert.equal((await call('admin/gallery')).status,401)
  assert.equal((await call('admin/gallery',{'x-casa-sol':'1'},'POST')).status,401)
  assert.equal((await call('admin/gallery',auth)).status,200)
  assert.equal((await change('add','',Buffer.from('falso'))).status,400)
  const image=jpeg.encode({width:8,height:8,data:Buffer.alloc(256),comments:['privado']}).data
  for(let i=0;i<2;i++){
    const r=await change('add','',image)
    assert.equal(r.status,200,await r.text())
  }
  const [a,b]=gallery.photos
  assert.deepEqual(await (await call('gallery')).json(),[a,b])
  const photo=await call('gallery/'+a)
  assert.equal(photo.headers.get('content-type'),'image/jpeg')
  assert.equal(jpeg.decode(Buffer.from(await photo.arrayBuffer())).comments?.length||0,0)
  assert.equal((await change('up',b)).status,200)
  assert.deepEqual(gallery.photos,[b,a])
  assert.equal((await change('replace',b,image)).status,200)
  assert.notEqual(gallery.photos[0],b)
  assert.equal((await change('delete',a)).status,200)
  assert.equal((await call('gallery/'+a)).status,404)
  assert.equal(files.size,1)
})
