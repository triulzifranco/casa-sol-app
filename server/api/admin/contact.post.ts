export default defineEventHandler(async event=>{
  await requireAdmin(event)
  const input=(await readBody(event))?.phone
  const phone=contactNumber(input)
  if(!phone && input!=='')throw createError({statusCode:400,message:'Ingresá el teléfono con código de país, por ejemplo +54 9 11 1234 5678.'})
  const {error}=await database(event).from('portal_contact').update({whatsapp:phone}).eq('id',1).select('id').single()
  if(error)return dbError(error)
  return {phone}
})
