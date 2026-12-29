export const casaSolToday=()=>new Intl.DateTimeFormat('sv-SE',{
  timeZone:'America/Argentina/Buenos_Aires'
}).format(new Date())

export type RatePeriod={start:string,end:string,usd:number|null}
export type RateQuote={
  nights:number
  available:boolean
} & (
  | {totalUsd:null}
  | {totalUsd:number,nightlyRates:{nights:number,usd:number}[],whatsappUrl?:string}
)
