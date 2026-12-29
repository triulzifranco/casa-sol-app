export default defineEventHandler(async event=>{
  await requireAdmin(event)
  return readGallery(event,true)
})
