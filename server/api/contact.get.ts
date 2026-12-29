export default defineEventHandler(async event=>{
  const phone=await readPortalContact(event)
  const text='¡Hola! Vi el portal de Casa Sol y me gustaría saber más sobre el departamento en Valeria del Mar.'
  return {whatsappUrl:phone?portalWhatsAppUrl(phone,text):null}
})
