import {validMoney} from '../../shared/receipts'
const fields=new Map([
  ['properties',['name','location']],
  ['guests',['name','phone','email','notes']],
  ['reservations',['property_id','guest_id','check_in','check_out','type','status','people','total','currency','notes']],
  ['reservation_guests',['reservation_id','guest_id']],
  ['payments',[]], // Solo eliminación. El alta pasa por /api/payments.
  ['expenses',['property_id','amount','date','description','currency','category','cash_account','notes']]
])
export default defineEventHandler(async event=>{
  const admin=await requireAdmin(event)
  const {table,record,action}=await readBody(event) || {}
  const allowed=fields.get(table)
  if(!allowed || !validId(record?.id)) throw createError({statusCode:400})
  const db=database(event)
  if(action==='remove' && ['payments','expenses','reservation_guests'].includes(table)){
    const {error}=await db.from(table).delete().eq('id',record.id)
    if(error) dbError(error)
    return {ok:true}
  }
  if(action!=='save'||table==='payments') throw createError({statusCode:400})
  if(table==='expenses' && (!validMoney(record.amount) ||
    !(record.cash_account==='Efectivo' || (record.cash_account==='Mercado Pago' && record.currency==='ARS'))))
    throw createError({statusCode:400,message:'Revisá el importe y la caja del gasto.'})
  const row=Object.fromEntries(allowed.filter(k=>Object.hasOwn(record,k)).map(k=>[k,record[k]]))
  if(table==='reservations'){
    const {data:current,error}=await db.from(table).select(reservationFields).eq('id',record.id).maybeSingle()
    if(error)return dbError(error)
    if(current){
      if(invalidateInvitation(current,row))Object.assign(row,{checkin_digest:null,checkin_expires_at:null})
      let update=db.from(table).update({...row,owner_id:admin.id}).eq('id',record.id)
      for(const key of ['guest_id','property_id','check_in','check_out','type','people','status']){
        update=current[key]===null?update.is(key,null):update.eq(key,current[key])
      }
      const saved=await update.select(reservationFields).maybeSingle()
      if(saved.error)return dbError(saved.error)
      if(!saved.data)throw createError({statusCode:409,message:'La reserva cambió. Actualizá los datos.'})
      return saved.data
    }
    const created=await db.from(table).insert({...row,id:record.id,owner_id:admin.id}).select(reservationFields).single()
    if(created.error)return dbError(created.error)
    return created.data
  }
  const {data,error}=await db.from(table).upsert({...row,id:record.id,owner_id:admin.id}).select().single()
  if(error) dbError(error)
  return data
})
