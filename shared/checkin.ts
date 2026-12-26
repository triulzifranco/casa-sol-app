export type Occupant={firstName:string,lastName:string,dni:string}

export function cleanOccupants(input:unknown):Occupant[]{
  if(!Array.isArray(input)||!input.length)throw new Error('Completá los datos de todas las personas.')
  const seen=new Set<string>()
  const name=(s:unknown)=>typeof s==='string'?s.trim().replace(/\s+/g,' '):''
  return input.map((row,i)=>{
    const firstName=name(row?.firstName),lastName=name(row?.lastName)
    const dni=typeof row?.dni==='string'?row.dni.replace(/[.\s]/g,''):''
    if(![firstName,lastName].every(s=>s.length<=100 && /\p{L}/u.test(s) && /^[\p{L}\p{M} .’'\-]+$/u.test(s)))
      throw new Error('Revisá el nombre y el apellido del huésped '+(i+1)+'.')
    if(!/^\d{7,8}$/.test(dni)||/^0+$/.test(dni))
      throw new Error('El DNI del huésped '+(i+1)+' debe tener 7 u 8 dígitos.')
    const key=String(Number(dni))
    if(seen.has(key))throw new Error('El DNI del huésped '+(i+1)+' ya figura en el formulario.')
    seen.add(key)
    return {firstName,lastName,dni}
  })
}

export type CheckinSummary={submitted:string|null,completed_by:'ADMIN'|'GUEST'|null,count:number}

export function checkinLabel(info:CheckinSummary|undefined,people:number){
  if(!info?.submitted)return 'Check-in pendiente'
  if(info.count!==people)return 'Check-in a revisar'
  const source=info.completed_by==='ADMIN'?' por administración':info.completed_by==='GUEST'?' por el huésped':''
  return 'Check-in completado'+source
}
