import type {H3Event} from 'h3'
import type {RatePeriod} from '../../shared/rates'

export function rateYear(value:unknown){
  if(typeof value!=='number'||!Number.isInteger(value)||value<1000||value>9999)
    throw createError({statusCode:400,message:'Año inválido.'})
  return value
}

const dayMs=86400000
const iso=(ms:number)=>new Date(ms).toISOString().slice(0,10)

// El sábado de ingreso define la tarifa. Los extremos del verano se recortan
// para que ninguna noche de noviembre o marzo use el precio semanal.
export function periodForNight(ms:number):RatePeriod{
  const date=new Date(ms)
  const year=date.getUTCFullYear(),month=date.getUTCMonth()
  if(month>=2&&month<=10)return {
    start:iso(Date.UTC(year,month,1)),end:iso(Date.UTC(year,month+1,0)),usd:null
  }
  const summer=month===11?year:year-1
  const saturday=ms-((date.getUTCDay()+1)%7)*dayMs
  return {
    start:iso(Math.max(saturday,Date.UTC(summer,11,1))),
    end:iso(Math.min(saturday+6*dayMs,Date.UTC(summer+1,2,0))),
    usd:null
  }
}

export function yearPeriods(year:number){
  const periods:RatePeriod[]=[]
  for(let ms=Date.UTC(year,0,1);ms<Date.UTC(year+1,0,1);){
    const period=periodForNight(ms)
    periods.push(period)
    ms=Date.parse(period.end)+dayMs
  }
  return periods
}

export async function ratePrices(event:H3Event,start:string,end:string,admin=false){
  const {data,error}=await database(event).from('portal_rates').select('period_start,usd_cents')
    .gte('period_start',start).lte('period_start',end)
  if(error) throw createError({statusCode:503,message:admin&&error.code==='PGRST205'?
    'Aplicá la migración 011_portal_rates.sql y volvé a intentar.':'No se pudieron consultar las tarifas.'})
  return new Map<string,number|null>(data.map(row=>[row.period_start,row.usd_cents]))
}
