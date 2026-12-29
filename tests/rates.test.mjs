// Compilar con NITRO_PRESET=netlify. Persistencia simulada, sin datos reales.
import {test} from 'node:test'
import assert from 'node:assert/strict'
process.env.NUXT_SUPABASE_URL='https://test.invalid'
process.env.NUXT_SUPABASE_SECRET_KEY='sb_secret_fixture'
process.env.NUXT_PUBLIC_DEMO='false'
const prices=new Map()
let whatsapp=null
const reservations=[
  {check_in:'2099-06-02',check_out:'2099-06-04',status:'PENDING'},
  {check_in:'2099-06-04',check_out:'2099-06-06',status:'CANCELLED'}
]
globalThis.fetch=async(url,opts)=>{
  const {hostname,pathname,searchParams:q}=new URL(url)
  assert.equal(hostname,'test.invalid')
  if(pathname==='/rest/v1/rpc/admin_session')return Response.json({id:'admin'})
  if(pathname==='/rest/v1/portal_contact'){
    assert.equal(q.get('id'),'eq.1')
    if(opts.method==='PATCH'){
      whatsapp=JSON.parse(opts.body).whatsapp
      return Response.json({id:1})
    }
    return Response.json({whatsapp})
  }
  if(pathname==='/rest/v1/portal_rates'){
    if(opts.method==='POST'){
      for(const row of JSON.parse(opts.body))prices.set(row.period_start,row)
      return new Response(null,{status:201})
    }
    const [from,to]=q.getAll('period_start')
    return Response.json([...prices.values()].filter(p=>p.period_start>=from.slice(4)&&p.period_start<=to.slice(4)))
  }
  assert.equal(pathname,'/rest/v1/reservations')
  assert.equal(q.get('select'),'check_in')
  assert.equal(q.get('status'),'neq.CANCELLED')
  assert.match(q.get('check_in'),/^lt\./)
  assert.match(q.get('check_out'),/^gt\./)
  return Response.json(reservations.filter(r=>r.status!=='CANCELLED'&&
    r.check_in<q.get('check_in').slice(3)&&r.check_out>q.get('check_out').slice(3)))
}
const {default:handler}=await import('../.netlify/functions-internal/server/main.mjs')
const call=(path,body,admin=false)=>handler(new Request('https://example.invalid/api/'+path,{
  method:body?'POST':'GET',headers:{'x-casa-sol':'1','content-type':'application/json',
    cookie:admin?'casa_sol_session='+'a'.repeat(64):''},body:JSON.stringify(body)
}))
const save=(year,rows)=>call('admin/rates',{year,rates:rows.map(([start,usd])=>({start,usd}))},true)
const quote=async(checkIn,checkOut)=> {
  const res=await call('quote',{checkIn,checkOut})
  assert.equal(res.status,200)
  return res.json()
}
test('Solo un administrador puede listar y modificar tarifas válidas',async()=>{
  assert.equal((await call('admin/rates?year=2099')).status,401)
  assert.equal((await call('admin/rates',{})).status,401)
  for(const row of [['2099-06-02',12],['2099-01-04',12],['2098-06-01',10],['2099-06-01',-1],['2099-06-01',1.123]]){
    assert.equal((await save(2099,[row])).status,400)
  }
  const periods=await (await call('admin/rates?year=2099',undefined,true)).json()
  assert.equal(periods.filter(p=>p.start.startsWith('2099-06')).length,1)
  assert.deepEqual(periods[0],{start:'2098-12-27',end:'2099-01-02',usd:null})
  assert.ok(periods.some(p=>p.start==='2099-12-01'&&p.end==='2099-12-04'))
})
test('El sábado cambia el precio y la noche de salida queda afuera',async()=>{
  assert.equal((await save(2098,[['2098-12-27',100.50]])).status,200)
  assert.equal((await save(2099,[['2099-01-03',125]])).status,200)
  assert.deepEqual(await quote('2098-12-31','2099-01-04'),{available:true,nights:4,totalUsd:426.50,
    nightlyRates:[{nights:3,usd:100.50},{nights:1,usd:125}]})
  assert.deepEqual(await quote('2099-01-03','2099-01-10'),{available:true,nights:7,totalUsd:875,
    nightlyRates:[{nights:7,usd:125}]})
  assert.deepEqual(await quote('2099-01-03','2099-01-11'),{available:true,nights:8,totalUsd:null})
  assert.equal((await save(2099,[['2099-01-03',null]])).status,200)
  assert.equal((await quote('2099-01-03','2099-01-04')).totalUsd,null)
})
test('Meses completos, año bisiesto y límites del verano',async()=>{
  assert.equal((await save(2096,[['2096-02-25',90],['2096-03-01',70]])).status,200)
  assert.equal((await quote('2096-02-29','2096-03-02')).totalUsd,160)
  assert.equal((await save(2099,[['2099-11-01',80],['2099-12-01',120]])).status,200)
  assert.equal((await quote('2099-11-30','2099-12-02')).totalUsd,200)
  assert.equal((await call('quote',{checkIn:'2099-02-29',checkOut:'2099-03-01'})).status,400)
})
test('Las reservas pendientes ocupan fechas, las canceladas no',async()=>{
  await save(2099,[['2099-06-01',70]])
  assert.deepEqual(await quote('2099-06-01','2099-06-03'),{available:false,nights:2,totalUsd:null})
  assert.equal((await quote('2099-06-01','2099-06-02')).totalUsd,70)
  assert.equal((await quote('2099-06-04','2099-06-06')).totalUsd,140)
})
test('Contacto general sin fechas y mensaje de cotización solo con precio y disponibilidad',async()=>{
  const path='admin/contact'
  assert.equal((await call(path)).status,401)
  assert.equal((await call(path,{phone:''})).status,401)
  assert.equal((await call(path,{phone:'https://example.invalid'},true)).status,400)
  assert.deepEqual(await (await call('contact')).json(),{whatsappUrl:null})
  await save(2099,[['2099-06-01',100.25]])
  assert.equal((await quote('2099-06-04','2099-06-06')).whatsappUrl,undefined)
  assert.equal((await call(path,{phone:'+54 9 (11) 1234-5678'},true)).status,200)
  assert.deepEqual(await (await call(path,undefined,true)).json(),{phone:'5491112345678'})
  const general=new URL((await (await call('contact')).json()).whatsappUrl)
  assert.equal(general.origin+general.pathname,'https://wa.me/5491112345678')
  assert.match(general.searchParams.get('text'),/Casa Sol/)
  assert.doesNotMatch(general.searchParams.get('text'),/Ingreso|Salida|USD/)
  const url=new URL((await quote('2099-06-04','2099-06-06')).whatsappUrl)
  assert.equal(url.origin+url.pathname,'https://wa.me/5491112345678')
  const text=url.searchParams.get('text')
  for(const value of ['Casa Sol','unidad 5','04/06/2099','06/06/2099','2 noches','USD 200,50'])
    assert.ok(text.includes(value))
  assert.equal((await quote('2099-06-01','2099-06-03')).whatsappUrl,undefined)
  assert.equal((await quote('2099-07-01','2099-07-03')).whatsappUrl,undefined)
  assert.equal((await call(path,{phone:''},true)).status,200)
  assert.deepEqual(await (await call('contact')).json(),{whatsappUrl:null})
  assert.equal((await quote('2099-06-04','2099-06-06')).whatsappUrl,undefined)
})
