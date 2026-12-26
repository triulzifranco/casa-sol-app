// Ejecutar después de compilar con NITRO_PRESET=netlify. Sin red ni credenciales reales.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
process.env.NUXT_SUPABASE_URL='https://test.invalid'
process.env.NUXT_SUPABASE_SECRET_KEY='sb_secret_fixture'
process.env.NUXT_PUBLIC_DEMO='false'
const user={id:'aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',email:'test@example.invalid'}
let digest
const bookingRow=()=>({
  id:user.id,guest_id:user.id,property_id:user.id,people:2,type:'BOOKING',status:'CONFIRMED',
  check_in:'2099-01-01',check_out:'2099-01-02',checkin_digest:null,checkin_expires_at:null,
  checkin_submitted_at:null,checkin_completed_by:null,checkin_occupants:null,checkin_count:null
})
let booking=bookingRow(),beforeWrite
globalThis.fetch=async(url,opts)=>{
  assert.equal(new URL(url).hostname,'test.invalid')
  const args=opts.body?JSON.parse(opts.body):{}
  switch(new URL(url).pathname){
    // Simular únicamente el almacenamiento de PostgREST, sin reglas de check-in.
    case '/rest/v1/reservations': {
      const params=new URL(url).searchParams
      if(opts.method==='PATCH' && beforeWrite){beforeWrite();beforeWrite=null}
      for(const [key,filter] of params){
        if(['select','order','limit','offset'].includes(key))continue
        const value=booking[key]
        if(filter==='is.null' ? value!==null :
           filter==='not.is.null' ? value===null :
           filter.startsWith('gt.') ? !(value>filter.slice(3)) :
           filter!=='eq.'+value)return Response.json([])
      }
      if(opts.method==='PATCH')Object.assign(booking,args)
      const fields=params.get('select')
      return Response.json([fields==='*'?booking:Object.fromEntries(fields.split(',').map(k=>[k,booking[k]]))])
    }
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
    case '/rest/v1/rpc/record_payment':
      assert.equal(args.p_admin,user.id)
      assert.equal(args.p_booking.total,500)
      return Response.json(args.p_payment)
    case '/rest/v1/expenses':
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

test('Cobro inicial en otra moneda y caja de gastos',async()=>{
  const payment={id:user.id,reservation_id:user.id,amount:100,agreed_currency:'USD',
    received_amount:140000,received_currency:'ARS',method:'Transferencia a Mercado Pago',date:'2026-12-26'}
  const booking={id:user.id,type:'BOOKING',currency:'USD',total:500}
  assert.equal((await call('payments',{payment,booking})).status,401)
  const login=await call('auth/login',{email:user.email,password:'fixture'})
  const cookie=login.headers.get('set-cookie').split(';')[0]
  const res=await call('payments',{payment,booking},cookie)
  assert.equal(res.status,200)
  assert.deepEqual(await res.json(),payment)
  for(const change of [{amount:501},{received_currency:'USD'},{amount:0},{method:'Otro'},
    {amount:1.001},{method:'Efectivo',received_currency:'USD',received_amount:90}]){
    assert.equal((await call('payments',{payment:{...payment,...change},booking},cookie)).status,400)
  }
  assert.equal((await call('admin',{action:'save',table:'payments',record:payment},cookie)).status,400)
  const expense={action:'save',table:'expenses',record:{id:user.id,amount:25,notes:'Limpieza',cash_account:'Mercado Pago',currency:'USD'}}
  assert.equal((await call('admin',expense,cookie)).status,400)
  expense.record.cash_account='Efectivo'
  assert.deepEqual(await (await call('admin',expense,cookie)).json(),{...expense.record,owner_id:user.id})
})

test('Check-in privado por reserva, sin lectura pública ni reenvío',async()=>{
  booking=bookingRow()
  const manage=(action,cookie)=>call('admin/checkin',{id:user.id,action},cookie)
  for(const action of ['issue','revoke','status','details','summary'])assert.equal((await manage(action)).status,401)
  const login=await call('auth/login',{email:user.email,password:'fixture'})
  const cookie=login.headers.get('set-cookie').split(';')[0]
  const issue=async()=>(await (await manage('issue',cookie)).json()).token
  const open=token=>call('checkin',{token,action:'open'})
  const revoked=await issue()
  await manage('revoke',cookie)
  assert.equal((await open(revoked)).status,410)
  const old=await issue(),token=await issue()
  assert.equal((await open(old)).status,410)
  assert.equal(createHash('sha256').update(token).digest('hex'),booking.checkin_digest)
  const info=await open(token)
  assert.equal(info.headers.get('cache-control'),'private, no-store')
  assert.deepEqual(await info.json(),{count:2})
  const first={firstName:' José ',lastName:'Pérez',dni:'12.345.678',photo:'ignored'}
  const second={firstName:'Ana',lastName:'Díaz',dni:'23456789'}
  const submit=people=>call('checkin',{action:'submit',token,people})
  for(const rows of [[],[first],[first,first],[first,{...second,dni:'abc'}],[first,{...second,lastName:''}]]){
    assert.equal((await submit(rows)).status,400)
  }
  assert.deepEqual(await (await submit([first,second])).json(),{ok:true})
  assert.deepEqual(await (await open(token)).json(),{completed:true})
  assert.equal((await manage('issue',cookie)).status,409)
  const general=await (await call('admin',null,cookie)).json()
  assert.ok(!Object.keys(general.reservations[0]).some(k=>k.startsWith('checkin_')))
  const summary=await (await manage('summary',cookie)).json()
  assert.deepEqual(summary[user.id],{submitted:booking.checkin_submitted_at,completed_by:'GUEST',count:2})
  assert.equal((await submit([first,second])).status,409)
  assert.equal((await (await manage('status',cookie)).json()).occupants,null)
  assert.deepEqual((await (await manage('details',cookie)).json()).occupants,
    [{firstName:'José',lastName:'Pérez',dni:'12345678'},second])
})

test('Carga administrativa, validación, enlace anulado y conflicto de edición',async()=>{
  booking=bookingRow()
  const people=[{firstName:'Ana',lastName:'Prueba',dni:'11.111.111'},{firstName:'Leo',lastName:'Prueba',dni:'22222222'}]
  const body={id:user.id,action:'save',people,previous:null}
  assert.equal((await call('admin/checkin',body)).status,401)
  const login=await call('auth/login',{email:user.email,password:'fixture'})
  const cookie=login.headers.get('set-cookie').split(';')[0]
  const send=(changes={})=>call('admin/checkin',{...body,...changes},cookie)
  const {token}=await (await send({action:'issue'})).json()
  assert.equal((await send({people:[people[0],people[0]]})).status,400)
  assert.equal((await send({people:people.slice(0,1)})).status,409)
  assert.equal((await send({previous:undefined})).status,400)
  assert.deepEqual(await (await send()).json(),{ok:true})
  assert.deepEqual(await (await call('checkin',{action:'open',token})).json(),{completed:true})
  assert.equal((await (await send({action:'summary'})).json())[user.id].completed_by,'ADMIN')
  assert.equal((await send({previous:'2026-12-01T12:00:00Z',people:people.slice().reverse()})).status,409)
  const result=await (await send({action:'details'})).json()
  assert.equal(result.occupants[0].dni,'11111111')
})

test('Nitro controla vigencia, cambios de cupo y escrituras concurrentes',async()=>{
  booking=bookingRow()
  const login=await call('auth/login',{email:user.email,password:'fixture'})
  const cookie=login.headers.get('set-cookie').split(';')[0]
  const issue=async()=>(await (await call('admin/checkin',{id:user.id,action:'issue'},cookie)).json()).token
  const open=token=>call('checkin',{action:'open',token})
  const expired=await issue()
  booking.checkin_expires_at='2000-01-01T00:00:00Z'
  assert.equal((await open(expired)).status,410)
  const stale=await issue()
  const edit=await call('admin',{action:'save',table:'reservations',record:{id:user.id,people:3,checkin_completed_by:'ADMIN'}},cookie)
  assert.equal(edit.status,200)
  assert.equal(booking.checkin_completed_by,null)
  assert.equal((await open(stale)).status,410)
  const token=await issue()
  const people=['11111111','22222222','33333333'].map(dni=>({firstName:'Ana',lastName:'Prueba',dni}))
  beforeWrite=()=>{booking.checkin_submitted_at=new Date().toISOString();booking.checkin_completed_by='ADMIN'}
  const res=await call('checkin',{action:'submit',token,people})
  assert.equal(res.status,410)
  assert.equal(booking.checkin_completed_by,'ADMIN')
  assert.equal(booking.checkin_occupants,null)
  booking.status='CANCELLED'
  assert.equal((await open(token)).status,410)
})
