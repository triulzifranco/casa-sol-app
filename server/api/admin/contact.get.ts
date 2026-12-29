export default defineEventHandler(async event=>{
  await requireAdmin(event)
  return {phone:await readPortalContact(event,true)}
})
