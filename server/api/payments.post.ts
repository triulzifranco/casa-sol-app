import {validReceipt} from '../../shared/receipts'

export default defineEventHandler(async event=>{
  const admin=await requireAdmin(event)
  const {payment,booking}=await readBody(event)||{}
  if(!validReceipt(payment)||!validId(payment.id)||!validId(payment.reservation_id)
    ||!/^\d{4}-\d{2}-\d{2}$/.test(payment.date)
    ||(booking && (booking.type!=='BOOKING'||booking.currency!==payment.agreed_currency
      ||booking.id!==payment.reservation_id||booking.total<payment.amount)))
    throw createError({statusCode:400,message:'Revisá la reserva, el importe y el destino del pago.'})
  const {data,error}=await database(event).rpc('record_payment',{
    p_admin:admin.id,p_payment:payment,p_booking:booking??null
  })
  if(error){
    if(['P0001','22023','23505'].includes(error.code))
      throw createError({statusCode:409,message:'Revisá si el pago ya se registró, el saldo y la moneda de la reserva.'})
    return dbError(error)
  }
  return data
})
