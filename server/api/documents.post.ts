import {randomUUID} from 'node:crypto'

export default defineEventHandler(async event=>{
  const admin=await requireAdmin(event)
  const {action,id,guest_id}=await readBody(event)||{}
  const db=database(event)
  const bucket=db.storage.from('guest-documents')
  if(action==='upload' || action==='complete'){
    if(!validId(guest_id)) throw createError({statusCode:400})
    const guest=await db.from('guests').select('id').eq('id',guest_id).single()
    if(!guest.data) throw createError({statusCode:404})
    const key=action==='upload'?randomUUID():id
    if(!validId(key)) throw createError({statusCode:400})
    const path=[admin.id,guest_id,key].join('/')
    if(action==='upload'){
      const {data,error}=await bucket.createSignedUploadUrl(path)
      if(error) return dbError({})
      return {id:key,url:data.signedUrl}
    }
    const file=await bucket.info(path)
    if(!file.data) throw createError({statusCode:400,message:'No se encontró el archivo subido.'})
    const name=file.data.contentType==='application/pdf'?'Documento PDF':'Imagen de documento'
    const {data,error}=await db.from('documents').upsert({
      id:key,owner_id:admin.id,guest_id,path,name
    }).select().single()
    if(error) dbError(error)
    return data
  }
  if(!validId(id)) throw createError({statusCode:400})
  const doc=await db.from('documents').select('path').eq('id',id).single()
  if(!doc.data) throw createError({statusCode:404})
  const path=doc.data.path
  if(action==='view'){
    const {data,error}=await bucket.createSignedUrl(path,60)
    if(error) return dbError({})
    return {url:data.signedUrl}
  }
  if(action!=='delete') throw createError({statusCode:400})
  const removed=await bucket.remove([path])
  if(removed.error) dbError({})
  const {error}=await db.from('documents').delete().eq('id',id)
  if(error) dbError(error)
  return {ok:true}
})
