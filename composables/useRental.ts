import {createClient, type SupabaseClient} from '@supabase/supabase-js'
export type Guest={id:string,name:string,phone:string,email:string,notes:string}
export type Property={id:string,name:string,location:string}
export type Reservation={id:string,property_id:string,guest_id:string|null,check_in:string,check_out:string,type:string,status:string,people:number,total:number,currency:string,notes:string}
export type Payment={id:string,reservation_id:string,amount:number,date:string,method:string,notes:string}
export type DocumentRecord={id:string,guest_id:string,path:string,name:string,created_at:string}
export type Expense={id:string,property_id:string,date:string,description:string,amount:number,currency:string,category:string}
export const dateKey=(d:Date)=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')
export const parseDate=(d:string)=>new Date(d+'T12:00:00')
export const addDays=(d:Date,n:number)=>{const t=new Date(d);t.setDate(t.getDate()+n);return t}
export const nights=(a:string,b:string)=>Math.round((Date.parse(b)-Date.parse(a))/86400000)
const today=new Date()
const monthDate=(n:number)=>dateKey(new Date(today.getFullYear(),today.getMonth(),n,12))
const seed={
properties:[{id:'p1',name:'Casa Sol',location:'Valeria del Mar, Buenos Aires'}],
guests:[{id:'g1',name:'Martina Rodríguez',phone:'',email:'',notes:'Datos ficticios de demostración'},{id:'g2',name:'Pablo Fernández',phone:'',email:'',notes:''},{id:'g3',name:'Lucía Méndez',phone:'',email:'',notes:''}],
reservations:[
{id:'r1',property_id:'p1',guest_id:'g1',check_in:monthDate(3),check_out:monthDate(9),type:'BOOKING',status:'CHECKED_OUT',people:3,total:480000,currency:'ARS',notes:'Reserva de ejemplo'},
{id:'r2',property_id:'p1',guest_id:'g2',check_in:monthDate(12),check_out:monthDate(17),type:'BOOKING',status:'CONFIRMED',people:2,total:400000,currency:'ARS',notes:''},
{id:'r3',property_id:'p1',guest_id:null,check_in:monthDate(19),check_out:monthDate(22),type:'OWNER_USE',status:'CONFIRMED',people:0,total:0,currency:'ARS',notes:'Uso familiar'},
{id:'r4',property_id:'p1',guest_id:'g3',check_in:monthDate(24),check_out:monthDate(28),type:'BOOKING',status:'PENDING',people:4,total:360000,currency:'ARS',notes:'Pendiente de seña'},
{id:'r5',property_id:'p1',guest_id:null,check_in:monthDate(29),check_out:monthDate(30),type:'MAINTENANCE',status:'CONFIRMED',people:0,total:0,currency:'ARS',notes:'Limpieza y mantenimiento'}],
payments:[{id:'pa1',reservation_id:'r1',amount:480000,date:monthDate(3),method:'Transferencia',notes:''},{id:'pa2',reservation_id:'r2',amount:200000,date:monthDate(10),method:'Transferencia',notes:''}],
documents:[],expenses:[{id:'e1',property_id:'p1',date:monthDate(8),description:'Limpieza del departamento',amount:35000,currency:'ARS',category:'Limpieza'}],reservation_guests:[]
}
let client:SupabaseClient|null=null
export function useRental(){
 const config=useRuntimeConfig();const demo=!config.public.supabaseUrl||!config.public.supabaseKey
 if(!demo&&!client)client=createClient(String(config.public.supabaseUrl),String(config.public.supabaseKey))
 const db=client
 const data=reactive<{properties:Property[],guests:Guest[],reservations:Reservation[],payments:Payment[],documents:DocumentRecord[],expenses:Expense[],reservation_guests:{id:string,reservation_id:string,guest_id:string}[]}>(demo?JSON.parse(JSON.stringify(seed)):{properties:[],guests:[],reservations:[],payments:[],documents:[],expenses:[],reservation_guests:[]})
 const user=ref<any>(null),ready=ref(demo)
 const err=(e:any)=>{if(e)throw new Error(e.code==='23P01'?'Las fechas se superponen con otra reserva activa.':e.message||String(e))}
 const refresh=async()=>{
  if(!db||!user.value)return
  const tables=Object.keys(data) as (keyof typeof data)[]
  const results=await Promise.all(tables.map(t=>db.from(t).select('*')))
  results.forEach((r,i)=>{err(r.error);(data as any)[tables[i]]=r.data||[]})
 }
 const init=async()=>{if(!db)return;try{const {data:s,error}=await db.auth.getSession();err(error);user.value=s.session?.user||null;if(user.value)await refresh()}finally{ready.value=true}}
 const login=async(email:string,password:string)=>{if(!db)return;const r=await db.auth.signInWithPassword({email,password});err(r.error);user.value=r.data.user;await refresh()}
 const logout=async()=>{if(db){await db.auth.signOut();user.value=null;for(const k of Object.keys(data))(data as any)[k]=[]}}
 const save=async(table:keyof typeof data,record:any)=>{
   const row={...record,id:record.id||crypto.randomUUID()}
   if(db){const r=await db.from(table).upsert(row).select().single();err(r.error);await refresh();return r.data}
   const rows=(data as any)[table];const ix=rows.findIndex((r:any)=>r.id===row.id);if(ix>=0)rows[ix]=row;else rows.push(row);return row
 }
 const remove=async(table:keyof typeof data,id:string)=>{
  if(db){const r=await db.from(table).delete().eq('id',id);err(r.error);await refresh()}
  else{(data as any)[table]=(data as any)[table].filter((x:any)=>x.id!==id)}
 }
 const upload=async(guest_id:string,file:File)=>{
  if(demo)throw new Error('La carga de documentos reales está deshabilitada en la demostración.')
  if(!db||!user.value)throw new Error('Iniciá sesión')
  if(!['image/jpeg','image/png','image/webp','application/pdf'].includes(file.type)||file.size>8*1024*1024)throw new Error('Usá JPG, PNG, WEBP o PDF de hasta 8 MB.')
  const id=crypto.randomUUID(),path=user.value.id+'/'+guest_id+'/'+id
  const up=await db.storage.from('guest-documents').upload(path,file,{contentType:file.type});err(up.error)
  try{return await save('documents',{id,guest_id,path,name:file.type==='application/pdf'?'Documento PDF':'Imagen de documento'})}catch(e){await db.storage.from('guest-documents').remove([path]);throw e}
 }
 const viewDocument=async(doc:DocumentRecord)=>{if(!db)return;const r=await db.storage.from('guest-documents').createSignedUrl(doc.path,60);err(r.error);window.location.assign(r.data!.signedUrl)}
 const deleteDocument=async(doc:DocumentRecord)=>{if(db){const r=await db.storage.from('guest-documents').remove([doc.path]);err(r.error)}await remove('documents',doc.id)}
 return {data,demo,user,ready,init,login,logout,save,remove,upload,viewDocument,deleteDocument}
}
