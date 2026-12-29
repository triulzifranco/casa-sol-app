import type {H3Event} from 'h3'

export async function readGallery(event:H3Event, admin=false) {
  const {data,error}=await database(event).from('portal_gallery')
    .select('revision,photos').eq('id',1).single()
  if(admin && error?.code==='PGRST205') throw createError({
    statusCode:503,
    message:'La galería aún no está configurada. Aplicá la migración 010_gallery.sql en Supabase y luego tocá Reintentar.'
  })
  if(error || !data) throw createError({statusCode:503,message:'No se pudo abrir la galería.'})
  return data as {revision:string,photos:string[]}
}
