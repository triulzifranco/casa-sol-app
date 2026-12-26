// Ejecutar después de compilar con NITRO_PRESET=netlify. Sin red ni credenciales reales.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
process.env.NUXT_SUPABASE_URL='https://test.invalid'
process.env.NUXT_SUPABASE_SECRET_KEY='sb_secret_fixture'
process.env.NUXT_PUBLIC_DEMO='false'
const user={id:'aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',email:'test@example.invalid'}
let digest
globalThis.fetch=async(url,opts)=>{
  assert.equal(new URL(url).hostname,'test.invalid')
  const args=opts.body?JSON.parse(opts.body):{}
  switch(new URL(url).pathname){
    case '/rest/v1/rpc/admin_login':
      if(args.p_password!=='fixture') return Response.json(null)
      digest=args.p_digest
      return Response.json(user)
    case '/rest/v1/rpc/admin_session':
      return Response.json(args.p_digest===digest?user:null)
    case '/rest/v1/rpc/admin_logout':
      assert.equal(args.p_digest,digest)
      digest=null
      return Response.json(null)
    case '/rest/v1/properties':
      if(opts.method==='POST')return Response.json(args)
  }
  return Response.json([])
}
const {default:handler}=await import('../.netlify/functions-internal/server/main.mjs')
const call=(path,body,cookie='',extra={})=>handler(new Request('https://example.invalid/api/'+path,{
  method:body?'POST':'GET',headers:{'x-casa-sol':'1','Content-Type':'application/json',cookie,...extra},
  body:body?JSON.stringify(body):undefined
}))
test('Rechaza solicitudes sin sesión y solicitudes de otro sitio',async()=>{
  assert.equal((await call('admin')).status,401)
  assert.equal((await call('documents',{})).status,401)
  assert.equal((await call('auth/login',{},'',{'sec-fetch-site':'cross-site'})).status,403)
  assert.equal((await call('auth/login',{email:user.email,password:'incorrecta'})).status,401)
  assert.deepEqual(await (await call('auth/session')).json(),{user:null})
})
test('Inicio, cookie, permisos, consulta y revocación',async()=>{
  const res=await call('auth/login',{email:user.email,password:'fixture'})
  assert.equal(res.status,200,await res.clone().text())
  assert.deepEqual(await res.json(),user)
  const raw=res.headers.get('set-cookie')
  for(const flag of ['HttpOnly','Secure','SameSite=Lax'])assert.ok(raw.includes(flag))
  const cookie=raw.split(';')[0]
  assert.equal(createHash('sha256').update(cookie.split('=')[1]).digest('hex'),digest)
  const admin=await call('admin',null,cookie)
  assert.equal(admin.headers.get('cache-control'),'private, no-store')
  assert.equal(Object.keys(await admin.json()).length,7)
  const record={id:user.id,owner_id:'forged',name:'Test',unexpected:'field'}
  assert.equal((await call('admin',{action:'save',table:'admins',record},cookie)).status,400)
  const saved=await call('admin',{action:'save',table:'properties',record},cookie)
  assert.deepEqual(await saved.json(),{name:'Test',id:user.id,owner_id:user.id})
  assert.equal((await call('auth/logout',{},cookie)).status,200)
  assert.equal((await call('admin',null,cookie)).status,401)
})
