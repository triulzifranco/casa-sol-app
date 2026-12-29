import {validMoney} from '../../../shared/receipts'

export default defineEventHandler(async event=>{
  await requireAdmin(event)
  const body=await readBody(event)
  const year=rateYear(body?.year)
  const periods=yearPeriods(year)
  const rates=body?.rates
  const invalid=()=>createError({statusCode:400,message:'Revisá los períodos y los importes en USD.'})
  if(!Array.isArray(rates)||!rates.length||rates.length>periods.length) throw invalid()
  const allowed=new Set(periods.map(p=>p.start))
  const rows=rates.map(rate=>{
    if(!allowed.delete(rate?.start)) throw invalid()
    const usd=rate.usd
    if(usd!==null && (!validMoney(usd)||usd>9999999.99)) throw invalid()
    return {period_start:rate.start,usd_cents:usd===null?null:Math.round(usd*100)}
  })
  const {error}=await database(event).from('portal_rates').upsert(rows,{onConflict:'period_start'})
  if(error) return dbError(error)
  return {ok:true}
})
