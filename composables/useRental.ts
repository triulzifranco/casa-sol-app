export type Guest={id:string,name:string,phone:string,email:string,notes:string}
export type Property={id:string,name:string,location:string}
export type Reservation={id:string,property_id:string,guest_id:string|null,check_in:string,check_out:string,type:string,status:string,people:number,total:number,currency:string,notes:string}
export type Payment={id:string,reservation_id:string,amount:number,date:string,method:string,notes:string,received_amount?:number,received_currency?:string}
export type DocumentRecord={id:string,guest_id:string,path:string,name:string,created_at:string}
export type Expense={id:string,property_id:string,date:string,description:string,amount:number,currency:string,category:string,cash_account?:string,notes?:string}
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
export function useRental(){
 const demo=String(useRuntimeConfig().public.demo)==='true'
 const data=reactive<{properties:Property[],guests:Guest[],reservations:Reservation[],payments:Payment[],documents:DocumentRecord[],expenses:Expense[],reservation_guests:{id:string,reservation_id:string,guest_id:string}[]}>(demo?JSON.parse(JSON.stringify(seed)):{properties:[],guests:[],reservations:[],payments:[],documents:[],expenses:[],reservation_guests:[]})

 const user=ref<{id:string,email:string}|null>(null),ready=ref(demo)
 const clear=()=>{
   user.value=null
   for(const key of Object.keys(data)) (data as any)[key]=[]
 }
 async function api(path:string,body?:object):Promise<any>{
   try{
     return await $fetch('/api/'+path,{method:body?'POST':'GET',body,headers:{'x-casa-sol':'1'},retry:0})
   }catch(e:any){
     if(e.status===401) clear()
     throw new Error(e.data?.message || 'No se pudo contactar al servidor.')
   }
 }
 const refresh=async()=>{
   if(!demo && user.value) Object.assign(data,await api('admin'))
 }
 const init=async()=>{
   if(demo)return
   try{user.value=(await api('auth/session')).user;await refresh()}finally{ready.value=true}
 }
 const login=async(email:string,password:string)=>{
   user.value=await api('auth/login',{email,password})
   await refresh()
 }
 const logout=async()=>{await api('auth/logout',{});clear()}
 const save=async(table:keyof typeof data,record:any)=>{
   const row={...record,id:record.id||crypto.randomUUID()}
   if(!demo){
     const result=await api('admin',{action:'save',table,record:row})
     await refresh()
     return result
   }
   const rows=(data as any)[table]
   const ix=rows.findIndex((r:any)=>r.id===row.id)
   if(ix>=0)rows[ix]=row
   else rows.push(row)
   return row
 }
 const remove=async(table:keyof typeof data,id:string)=>{
   if(!demo){await api('admin',{action:'remove',table,record:{id}});await refresh()}
   else (data as any)[table]=(data as any)[table].filter((x:any)=>x.id!==id)
 }
 const recordPayment=async(payment:Payment,booking?:any)=>{
   if(!demo){
     await api('payments',{payment,booking})
     await refresh()
     return
   }
   if(booking){
     const {guest_name,guest_phone,...row}=booking
     if(!row.guest_id)row.guest_id=(await save('guests',{name:guest_name,phone:guest_phone,email:'',notes:''})).id
     await save('reservations',row)
   }
   await save('payments',payment)
 }
 const upload=async(guest_id:string,file:File)=>{
   if(demo)throw new Error('La carga de archivos está deshabilitada en la demostración.')
   if(!['image/jpeg','image/png','image/webp','application/pdf'].includes(file.type)||file.size>8*1024*1024)
     throw new Error('Usá JPG, PNG, WEBP o PDF de hasta 8 MB.')
   const {id,url}=await api('documents',{action:'upload',guest_id})
   const response=await fetch(url,{method:'PUT',body:file,headers:{'Content-Type':file.type}})
   if(!response.ok)throw new Error('No se pudo subir el documento.')
   await api('documents',{action:'complete',guest_id,id})
   await refresh()
 }
 const viewDocument=async(doc:DocumentRecord)=>{
   if(!demo) window.location.assign((await api('documents',{action:'view',id:doc.id})).url)
 }
 const deleteDocument=async(doc:DocumentRecord)=>{
   if(!demo){await api('documents',{action:'delete',id:doc.id});await refresh()}
 }
 return {data,demo,user,ready,init,login,logout,save,recordPayment,remove,upload,viewDocument,deleteDocument}
}
