const fields=new Map([
  ['properties',['name','location']],
  ['guests',['name','phone','email','notes']],
  ['reservations',['property_id','guest_id','check_in','check_out','type','status','people','total','currency','notes']],
  ['reservation_guests',['reservation_id','guest_id']],
  ['payments',['reservation_id','amount','date','method','notes']],
  ['expenses',['property_id','amount','date','description','currency','category']]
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
  if(action!=='save') throw createError({statusCode:400})
  const row=Object.fromEntries(allowed.filter(k=>Object.hasOwn(record,k)).map(k=>[k,record[k]]))
  const {data,error}=await db.from(table).upsert({...row,id:record.id,owner_id:admin.id}).select().single()
  if(error) dbError(error)
  return data
})
