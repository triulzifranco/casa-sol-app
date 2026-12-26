export default defineEventHandler(async event=>{
  await requireAdmin(event)
  return manageCheckin(database(event),await readBody(event)||{})
})
