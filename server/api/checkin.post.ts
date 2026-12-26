export default defineEventHandler(async event=>{
  return guestCheckin(database(event),await readBody(event)||{})
})
