export default defineEventHandler(async event=>{
  await requireAdmin(event)
  const year=rateYear(Number(getQuery(event).year))
  const periods=yearPeriods(year)
  const prices=await ratePrices(event,periods[0].start,periods[periods.length-1].start,true)
  for(const period of periods){
    const cents=prices.get(period.start)
    if(cents!=null)period.usd=cents/100
  }
  return periods
})
