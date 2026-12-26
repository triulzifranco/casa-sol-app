import {createHash,randomBytes} from 'node:crypto'
import {cleanOccupants} from '../../shared/checkin'

type DB=ReturnType<typeof database>
type Source='ADMIN'|'GUEST'
type Booking={
  id:string, guest_id:string, property_id:string, check_in:string, check_out:string,
  status:string, people:number, type:string, checkin_digest:string|null,
  checkin_expires_at:string|null, checkin_submitted_at:string|null,
  checkin_completed_by:Source|null, checkin_count:number|null, checkin_occupants:unknown[]|null
}

// La lectura general y el guardado de reservas nunca devuelven DNI ni hashes.
export const reservationFields='id,owner_id,property_id,guest_id,check_in,check_out,type,status,people,total,currency,notes'
const fields='id,guest_id,property_id,check_in,check_out,type,status,people,checkin_digest,checkin_expires_at,checkin_submitted_at,checkin_completed_by,checkin_count'
const digest=(token:string)=>createHash('sha256').update(token).digest('hex')
const invalid=()=>createError({statusCode:410,message:'Enlace vencido o no disponible.'})
const conflict=()=>createError({statusCode:409,message:'La reserva o el registro cambiaron. Volvé a consultar los datos.'})
const unavailable=()=>createError({statusCode:409,message:'Esta reserva ya no admite el registro de huéspedes.'})
const closed=(status:string)=>['CANCELLED','CHECKED_OUT'].includes(status)
const endOfStay=(r:Booking)=>Date.parse(r.check_out+'T00:00:00-03:00')
const summary=(r:Pick<Booking,'checkin_submitted_at'|'checkin_completed_by'|'checkin_count'>)=>({
  submitted:r.checkin_submitted_at,completed_by:r.checkin_completed_by,count:r.checkin_count??0
})

export async function checkinSummary(db:DB){
  const result:Record<string,ReturnType<typeof summary>>={}
  for(let start=0;;start+=500){
    const {data,error}=await db.from('reservations')
      .select('id,checkin_submitted_at,checkin_completed_by,checkin_count')
      .eq('type','BOOKING').not('checkin_submitted_at','is',null)
      .order('id').range(start,start+499)
    if(error)return dbError(error)
    for(const row of data)result[row.id]=summary(row)
    if(data.length<500)return result
  }
}

async function find(db:DB,key:'id'|'checkin_digest',value:string,details=false):Promise<Booking|null>{
  const {data,error}=await db.from('reservations').select(details?fields+',checkin_occupants':fields).eq(key,value).eq('type','BOOKING').maybeSingle()
  if(error)return dbError(error)
  return data
}

// Una sola escritura condicional. No se guarda si cambió el enlace, el registro
// o cualquier dato de la estadía usado para autorizar la operación.
async function change(db:DB,r:Booking,patch:Partial<Booking>,guest=false){
  let query=db.from('reservations').update(patch)
  for(const key of ['id','guest_id','property_id','check_in','check_out','type','status','people',
    'checkin_digest','checkin_expires_at','checkin_submitted_at'] as const){
    const value=r[key]
    query=value===null?query.is(key,null):query.eq(key,value)
  }
  if(guest)query=query.gt('checkin_expires_at',new Date().toISOString())
  const {data,error}=await query.select('id').maybeSingle()
  if(error)return dbError(error)
  if(!data)throw conflict()
  return {...r,...patch}
}

function submission(r:Booking,input:unknown,source:Source){
  let rows
  try{rows=cleanOccupants(input)}
  catch(e){throw createError({statusCode:400,message:(e as Error).message})}
  if(rows.length!==r.people)throw createError({statusCode:source==='ADMIN'?409:400,
    message:'La cantidad de huéspedes no coincide con la reserva.'})
  const previous=r.checkin_submitted_at?Date.parse(r.checkin_submitted_at):0
  return {
    checkin_occupants:rows,checkin_count:rows.length,
    checkin_submitted_at:new Date(Math.max(Date.now(),previous+1)).toISOString(),
    checkin_completed_by:r.checkin_submitted_at?r.checkin_completed_by:source
  }
}

export async function manageCheckin(db:DB,body:{id:string,action:string,people?:unknown,previous?:unknown}){
  const {id,action,previous,people}=body
  if(action==='summary')return checkinSummary(db)
  if(!validId(id)||!['status','details','issue','revoke','save'].includes(action))
    throw createError({statusCode:400})
  let r=await find(db,'id',id,action==='details')
  if(!r)throw unavailable()
  if(action==='save'){
    if(r.status==='CANCELLED')throw unavailable()
    if(previous!==null && (typeof previous!=='string'||!Number.isFinite(Date.parse(previous))))
      throw createError({statusCode:400,message:'Falta la versión del registro.'})
    if(previous!==r.checkin_submitted_at)throw conflict()
    await change(db,r,submission(r,people,'ADMIN'))
    return {ok:true}
  }
  const now=Date.now()
  const deadline=Math.min(now+7*86400000,endOfStay(r))
  const available=!r.checkin_submitted_at&&!closed(r.status)&&deadline>now
  let token:string|null=null
  if(action==='issue'){
    if(!available)throw unavailable()
    token=randomBytes(32).toString('hex')
    r=await change(db,r,{checkin_digest:digest(token),checkin_expires_at:new Date(deadline).toISOString()})
  }else if(action==='revoke'){
    r=await change(db,r,{checkin_digest:null,checkin_expires_at:null})
  }
  const expires=available&&r.checkin_digest&&r.checkin_expires_at&&Date.parse(r.checkin_expires_at)>now
    ?r.checkin_expires_at:null
  return {...summary(r),available,expires,token,occupants:action==='details'?r.checkin_occupants:null}
}

export async function guestCheckin(db:DB,body:{token:string,action:string,people?:unknown}){
  const {token,action,people}=body
  if(typeof token!=='string'||!/^[a-f0-9]{64}$/.test(token))throw invalid()
  if(!['open','submit'].includes(action))throw createError({statusCode:400})
  const r=await find(db,'checkin_digest',digest(token))
  if(!r||closed(r.status)||!(endOfStay(r)>Date.now())||!r.checkin_expires_at||
      !(Date.parse(r.checkin_expires_at)>Date.now()))throw invalid()
  if(r.checkin_submitted_at){
    if(action==='open')return {completed:true}
    throw createError({statusCode:409,message:'El registro ya está completo.'})
  }
  if(action==='open')return {count:r.people}
  try{await change(db,r,submission(r,people,'GUEST'),true)}
  catch(e:any){
    if(e.statusCode===409)throw invalid()
    throw e
  }
  return {ok:true}
}

export function invalidateInvitation(current:Record<string,unknown>,updates:Record<string,unknown>){
  return closed(String(updates.status))||['guest_id','property_id','check_in','check_out','type','people']
    .some(key=>Object.hasOwn(updates,key)&&current[key]!==updates[key])
}
