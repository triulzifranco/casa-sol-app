import type {H3Event} from 'h3'

export async function readGallery(event:H3Event) {
  const {data,error}=await database(event).from('portal_gallery')
    .select('revision,photos').eq('id',1).single()
  if(error || !data) throw createError({statusCode:503,message:'No se pudo abrir la galería.'})
  return data as {revision:string,photos:string[]}
}
