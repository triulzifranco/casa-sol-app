export default defineEventHandler(async event=>{
  await requireAdmin(event)
  const db=database(event)
  const tables=['properties','guests','reservations','payments','documents','expenses','reservation_guests']
  return Object.fromEntries(await Promise.all(tables.map(async table=>{
    const rows=[]
    for(let start=0;;start+=500){
      const {data,error}=await db.from(table).select(table==='reservations'?reservationFields:'*').order('id').range(start,start+499)
      if(error) return dbError(error)
      rows.push(...data)
      if(data.length<500) return [table,rows]
    }
  })))
})
