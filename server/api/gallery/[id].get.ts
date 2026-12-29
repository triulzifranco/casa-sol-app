export default defineEventHandler(async event=>{
  const id=getRouterParam(event,'id')
  if(!validId(id) || !(await readGallery(event)).photos.includes(id)) throw createError({statusCode:404})
  const {data,error}=await database(event).storage.from('portal-gallery').download(id+'.jpg')
  if(error) throw createError({statusCode:502})
  setResponseHeader(event,'Content-Type','image/jpeg')
  setResponseHeader(event,'X-Content-Type-Options','nosniff')
  return Buffer.from(await data.arrayBuffer())
})
