export const destinations = [
  {method:'Transferencia a Mercado Pago', currency:'ARS'},
  {method:'Efectivo', currency:'ARS'},
  {method:'Efectivo', currency:'USD'}
]

export function validMoney(n:unknown): n is number {
  return typeof n==='number' && n>0 && n<1e12 && Number(n.toFixed(2))===n
}

export function validReceipt(p:any) {
  return validMoney(p?.amount) && validMoney(p.received_amount)
    && ['ARS','USD'].includes(p.agreed_currency)
    && destinations.some(d=>d.currency===p.received_currency && d.method===p.method)
    && (p.received_currency!==p.agreed_currency || p.amount===p.received_amount)
}

export function summarize(rows:{account:string,currency:string,amount:number}[],account:string,currency:string){
  let incoming=0,outgoing=0
  for(const r of rows){
    if(r.account!==account||r.currency!==currency) continue
    const cents=Math.round(Math.abs(r.amount)*100)
    if(r.amount>0) incoming+=cents
    else outgoing+=cents
  }
  return {income:incoming/100,expense:outgoing/100,balance:(incoming-outgoing)/100}
}
