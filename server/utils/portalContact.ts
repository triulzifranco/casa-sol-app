import type {H3Event} from 'h3'

export function contactNumber(value:unknown){
  if(typeof value!=='string'||value.length>40)return null
  const phone=value.replace(/[\s()-]/g,'').replace(/^\+/,'')
  return /^[1-9]\d{7,14}$/.test(phone)?phone:null
}

export async function readPortalContact(event:H3Event,admin=false){
  const {data,error}=await database(event).from('portal_contact').select('whatsapp').eq('id',1).single()
  if(error && admin)throw createError({statusCode:503,message:error.code==='PGRST205'?
    'Aplicá la migración 012_portal_contact.sql para configurar WhatsApp.':
    'No se pudo cargar el teléfono de contacto.'})
  // La falta de configuración no impide consultar precios.
  return contactNumber(data?.whatsapp)
}

export function portalWhatsAppUrl(phone:string,text:string){
  return 'https://wa.me/'+phone+'?text='+encodeURIComponent(text)
}

export function quoteWhatsApp(phone:string,checkIn:string,checkOut:string,nights:number,totalUsd:number){
  const date=(iso:string)=>iso.split('-').reverse().join('/')
  const total=totalUsd.toLocaleString('es-AR',{minimumFractionDigits:2,maximumFractionDigits:2})
  const text=[
    '¡Hola! Me interesa reservar la unidad 5 de Casa Sol en Valeria del Mar.',
    '',
    'Ingreso: '+date(checkIn),
    'Salida: '+date(checkOut),
    'Estadía: '+nights+(nights===1?' noche':' noches'),
    'Total en el portal: USD '+total,
    '',
    '¿Me confirman la disponibilidad y cómo puedo reservar? ¡Gracias!'
  ].join('\n')
  return portalWhatsAppUrl(phone,text)
}
