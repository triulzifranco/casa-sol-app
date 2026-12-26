export default defineEventHandler(event=>{
  if(!event.path.startsWith('/api/')) return
  setResponseHeader(event,'Cache-Control','private, no-store')
  if(event.method!=='GET' && (getHeader(event,'x-casa-sol')!=='1' ||
     getHeader(event,'sec-fetch-site')==='cross-site'))
    throw createError({statusCode:403,message:'Solicitud no permitida.'})
})
