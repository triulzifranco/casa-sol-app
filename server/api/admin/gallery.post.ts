import {randomUUID} from 'node:crypto'
import jpeg from 'jpeg-js'

function sanitize(raw:Buffer|undefined){
  if(!raw || raw.length>4194304) throw createError({statusCode:413,message:'La foto supera los 4 MB.'})
  try{
    const {width,height,data}=jpeg.decode(raw,{maxResolutionInMP:4,maxMemoryUsageInMB:128,tolerantDecoding:false})
    if(width>1920 || height>1920) throw new Error()
    return jpeg.encode({width,height,data},86).data
  }catch{
    throw createError({statusCode:400,message:'La imagen no es válida.'})
  }
}

export default defineEventHandler(async event=>{
  await requireAdmin(event)
  const {photos,revision}=await readGallery(event)
  const conflict=()=>createError({statusCode:409,message:'La galería cambió. Revisá el nuevo orden e intentá de nuevo.'})
  if(getHeader(event,'x-revision')!==revision) throw conflict()
  const db=database(event)
  const bucket=db.storage.from('portal-gallery')
  const action=getHeader(event,'x-action')
  const id=getHeader(event,'x-photo')
  const index=id?photos.indexOf(id):-1
  const invalid=()=>createError({statusCode:400,message:'Operación de galería inválida.'})
  if(action!=='add' && index<0) throw invalid()
  let added:string|undefined, removed:string|undefined
  if(action==='add'||action==='replace'){
    if(getHeader(event,'content-type')!=='image/jpeg') throw invalid()
    if(Number(getHeader(event,'content-length'))>4194304) throw createError({statusCode:413})
    const bytes=sanitize(await readRawBody(event,false))
    added=randomUUID()
    const {error}=await bucket.upload(added+'.jpg',bytes,{contentType:'image/jpeg'})
    if(error) return dbError({})
    if(action==='replace') removed=photos.splice(index,1,added)[0]
    else photos.push(added)
  }else if(action==='delete'){
    removed=photos.splice(index,1)[0]
  }else if(action==='up'||action==='down'){
    const target=index+(action==='up'?-1:1)
    if(!photos[target]) throw invalid()
    photos.splice(target,0,photos.splice(index,1)[0])
  }else throw invalid()

  // Sólo una escritura sobre la misma revisión puede ganar.
  const next={photos,revision:randomUUID()}
  const {data,error}=await db.from('portal_gallery').update(next)
    .eq('id',1).eq('revision',revision).select('id')
  // Ante un error de red la escritura podría haberse confirmado.
  if(error) return dbError(error)
  if(!data.length){
    if(added) await bucket.remove([added+'.jpg'])
    throw conflict()
  }
  if(removed){
    const result=await bucket.remove([removed+'.jpg'])
    if(result.error) return {...next,warning:'Se actualizó el portal, pero quedó una copia privada en Storage.'}
  }
  return next
})
