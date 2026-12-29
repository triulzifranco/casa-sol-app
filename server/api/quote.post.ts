import {casaSolToday,type RateQuote} from '../../shared/rates'

function validDate(value:unknown):value is string{
  return typeof value==='string' && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0,10)===value
}

export default defineEventHandler(async (event):Promise<RateQuote>=>{
  const {checkIn,checkOut,people}=await readBody(event)||{}
  if(!validDate(checkIn)||!validDate(checkOut)||checkIn<casaSolToday()||checkOut<=checkIn)
    throw createError({statusCode:400,message:'Revisá las fechas de ingreso y salida.'})
  if(!Number.isSafeInteger(people)||people<1)
    throw createError({statusCode:400,message:'Revisá la cantidad de huéspedes.'})
  const first=Date.parse(checkIn),until=Date.parse(checkOut),day=86400000
  const nights=(until-first)/day
  const {data,error}=await database(event).from('reservations').select('check_in')
    .neq('status','CANCELLED').lt('check_in',checkOut).gt('check_out',checkIn).limit(1)
  if(error) throw createError({statusCode:503,message:'No se pudo verificar la disponibilidad.'})
  if(data.length)return {available:false,nights,totalUsd:null}

  let cents=0
  const prices=await ratePrices(event,periodForNight(first).start,periodForNight(until-day).start)
  for(let ms=first;ms<until;){
    const period=periodForNight(ms)
    const rate=prices.get(period.start)
    if(rate==null)return {available:true,nights,totalUsd:null}
    const end=Math.min(until,Date.parse(period.end)+day)
    cents+=rate*((end-ms)/day)
    ms=end
  }
  return {available:true,nights,totalUsd:cents/100}
})
