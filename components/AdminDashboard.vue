<script setup lang="ts">
import {CalendarDays,LayoutDashboard,Users,Wallet,Settings,MapPin,ChevronLeft,ChevronRight,Plus,ArrowUpRight,CheckCircle2,Clock,LogIn,LogOut,Menu,X,Search,CalendarCheck,CalendarRange,Home,Wrench,LockKeyhole,MessageCircle,FileText,Trash2,Edit3,Receipt,ExternalLink,ImagePlus,AlertCircle,PanelLeftClose,Filter,MoreHorizontal,Info,Sun} from 'lucide-vue-next'
import {checkinLabel,type CheckinSummary} from '~/shared/checkin'
import {destinations,validReceipt} from '~/shared/receipts'
import {dateKey,parseDate,addDays,nights,type Reservation,type Guest} from '~/composables/useRental'
const {data,demo,user,ready,init,login,logout,save,recordPayment,remove,upload,viewDocument,deleteDocument}=useRental()
const property=ref(''),period=ref(new Date(new Date().getFullYear(),new Date().getMonth(),1,12)),query=ref(''),statusFilter=ref('ALL'),screen=ref(''),selected=ref(''),error=ref(''),notice=ref(''),busy=ref(false),currency=ref('ARS'),email=ref(''),password=ref('')
const form=reactive<any>({})
const nav=[{name:'Calendario',icon:CalendarDays},{name:'Reservas',icon:CalendarCheck},{name:'Huéspedes',icon:Users},{name:'Finanzas',icon:Wallet},{name:'Galería',icon:ImagePlus},{name:'Configuración',icon:Settings}]
const types:any={BOOKING:'Reserva',OWNER_USE:'Uso propio',MAINTENANCE:'Mantenimiento',BLOCKED:'Bloqueo'}
const statuses:any={PENDING:'Pendiente',CONFIRMED:'Confirmada',CHECKED_IN:'En alojamiento',CHECKED_OUT:'Finalizada',CANCELLED:'Cancelada'}
const router=useRouter()
const route=useRoute()
const sections=['','reservas','huespedes','finanzas','galeria','configuracion']
const section=computed(()=>route.path.split('/')[2]||'')
const tab=computed(()=>nav[sections.indexOf(section.value)]?.name||nav[0].name)
const base=(slug:string)=>slug?'/admin/'+slug:'/admin'
const go=(path:string)=>router.push({path:'/admin/'+path,state:{fromAdmin:route.fullPath}})
const searchByTab=new Map<string,string>()
watch(tab,(next,prev)=>{
 searchByTab.set(prev,query.value)
 query.value=searchByTab.get(next)||''
})
const close=()=>{
 const state=window.history.state
 if(state?.fromAdmin && state.fromAdmin===state.back)router.back()
 else if(screen.value==='guest-detail'&&section.value==='reservas')router.replace('/admin/reservas/'+route.path.split('/')[3])
 else if(screen.value==='reservation-checkin')router.replace('/admin/reservas/'+selected.value)
 else router.replace(base(section.value))
}
const today=dateKey(new Date())
const activeProperty=computed(()=>data.properties.find(x=>x.id===property.value)||data.properties[0])
watch(()=>data.properties.length,()=>{if(!property.value||!data.properties.some(x=>x.id===property.value))property.value=data.properties[0]?.id||''},{immediate:true})
const reservations=computed(()=>data.reservations.filter(x=>x.property_id===activeProperty.value?.id))
const active=computed(()=>reservations.value.filter(x=>x.status!=='CANCELLED'))
const guest=(id:string|null)=>data.guests.find(x=>x.id===id)
const nameOf=(r:Reservation)=>r.type==='BOOKING'?(guest(r.guest_id)?.name||'Sin huésped'):types[r.type]
const registrations=ref<Record<string,CheckinSummary>|null>(demo?{}:null)
let requestNumber=0
async function refreshRegistrations(){
  const request=++requestNumber
  if(demo)return
  if(!user.value){registrations.value=null;return}
  if(screen.value||!['Calendario','Reservas'].includes(tab.value))return
  try{
    const summary=await $fetch<Record<string,CheckinSummary>>('/api/admin/checkin',{
      method:'POST',body:{action:'summary'},headers:{'x-casa-sol':'1'},retry:0
    })
    if(request===requestNumber)registrations.value=summary
  }catch{if(request===requestNumber)registrations.value=null}
}
const registrationText=(r:Reservation)=>registrations.value
  ?checkinLabel(registrations.value[r.id],r.people):'Check-in sin verificar'
const registered=(r:Reservation)=>{
  const info=registrations.value?.[r.id]
  return !!info?.submitted && info.count===r.people
}
watch([user,()=>route.path,()=>data.reservations],refreshRegistrations,{flush:'post'})
onMounted(()=>window.addEventListener('focus',refreshRegistrations))
onBeforeUnmount(()=>{requestNumber++;window.removeEventListener('focus',refreshRegistrations)})
const firstName=(r:Reservation)=>r.type==='BOOKING'?(guest(r.guest_id)?.name.split(' ')[0]||'Reserva'):types[r.type]
const colorOf=(r:Reservation)=>r.status==='CANCELLED'?'cancelled':r.type==='OWNER_USE'?'owner':r.type==='MAINTENANCE'||r.type==='BLOCKED'?'blocked':r.status==='PENDING'?'pending':r.status==='CHECKED_OUT'?'complete':'confirmed'
const paid=(id:string)=>data.payments.filter(x=>x.reservation_id===id).reduce((s,x)=>s+Math.round(Number(x.amount)*100),0)/100
const money=(v:number,c='ARS')=>new Intl.NumberFormat('es-AR',{style:'currency',currency:c,currencyDisplay:'code',minimumFractionDigits:0,maximumFractionDigits:2}).format(v)
const simpleDate=(d:string)=>parseDate(d).toLocaleDateString('es-AR',{day:'numeric',month:'short'}).replace('.','')
const shortRange=(r:Reservation)=>simpleDate(r.check_in)+' – '+simpleDate(r.check_out)
const monthName=computed(()=>period.value.toLocaleDateString('es-AR',{month:'long',year:'numeric'}))
const first=computed(()=>dateKey(period.value))
const next=computed(()=>dateKey(new Date(period.value.getFullYear(),period.value.getMonth()+1,1,12)))
const monthDays=computed(()=>nights(first.value,next.value))
const days=computed(()=>{
 const offset=(period.value.getDay()+6)%7,start=addDays(period.value,-offset),count=Math.ceil((offset+monthDays.value)/7)*7
 return Array.from({length:count},(_,i)=>{const date=addDays(start,i),key=dateKey(date);return{key,day:date.getDate(),outside:date.getMonth()!==period.value.getMonth(),events:active.value.filter(r=>r.check_in<=key&&r.check_out>key),turnover:active.value.some(r=>r.check_out===key)}})
})
const monthReservations=computed(()=>active.value.filter(r=>r.check_in<next.value&&r.check_out>first.value))
const bookingMonth=computed(()=>monthReservations.value.filter(r=>r.type==='BOOKING'))
const bookedNights=computed(()=>bookingMonth.value.filter(r=>r.status!=='PENDING').reduce((s,r)=>s+nights(r.check_in>first.value?r.check_in:first.value,r.check_out<next.value?r.check_out:next.value),0))
const rate=computed(()=>Math.round(bookedNights.value/monthDays.value*100))
const collected=computed(()=>data.payments.filter(p=>p.date>=first.value&&p.date<next.value&&reservations.value.some(r=>r.id===p.reservation_id&&(p.received_currency||r.currency)===currency.value)).reduce((s,p)=>s+Number(p.received_amount??p.amount),0))
const balance=computed(()=>active.value.filter(r=>r.type==='BOOKING'&&r.currency===currency.value&&r.status!=='CANCELLED').reduce((s,r)=>s+Math.max(0,Number(r.total)-paid(r.id)),0))
const upcoming=computed(()=>active.value.filter(r=>r.type==='BOOKING'&&r.check_out>=today).sort((a,b)=>a.check_in.localeCompare(b.check_in)).slice(0,4))
const list=computed(()=>reservations.value.filter(r=>(statusFilter.value==='ALL'||r.status===statusFilter.value)&&[nameOf(r),r.notes,r.check_in,types[r.type]].join(' ').toLowerCase().includes(query.value.toLowerCase())).sort((a,b)=>b.check_in.localeCompare(a.check_in)))
const guestsList=computed(()=>data.guests.filter(g=>[g.name,g.phone,g.email].join(' ').toLowerCase().includes(query.value.toLowerCase())))
const paymentList=computed(()=>data.payments.filter(p=>reservations.value.some(r=>r.id===p.reservation_id)).sort((a,b)=>b.date.localeCompare(a.date)))
const expensesList=computed(()=>data.expenses.filter(e=>e.property_id===activeProperty.value?.id).sort((a,b)=>b.date.localeCompare(a.date)))
const currentReservation=computed(()=>data.reservations.find(r=>r.id===selected.value))
const currentGuest=computed(()=>data.guests.find(g=>g.id===selected.value))
const profileStays=computed(()=>data.reservations
  .filter(r=>r.type==='BOOKING'&&r.guest_id===currentGuest.value?.id)
  .sort((a,b)=>b.check_in.localeCompare(a.check_in)))
const profileStay=computed(()=>profileStays.value.find(r=>r.id===form.stayId))
const stayLabel=(r:Reservation)=>[data.properties.find(p=>p.id===r.property_id)?.name,
  shortRange(r),r.check_out.slice(0,4)].filter(Boolean).join(' · ')
const paymentReservation=computed(()=>data.reservations.find(r=>r.id===form.reservation_id))
const menuOpen=ref(false)
const menuButton=ref<HTMLButtonElement|null>(null)
const dismissMenu=()=>{
 if(!menuOpen.value)return
 menuOpen.value=false
 menuButton.value?.focus()
}
const switchTab=(t:string)=>router.push(base(sections[nav.findIndex(n=>n.name===t)]))
const move=(n:number)=>period.value=new Date(period.value.getFullYear(),period.value.getMonth()+n,1,12)
const display=(name:string,fields:any={})=>{
  for(const key of Object.keys(form))delete form[key]
  Object.assign(form,fields)
  screen.value=name
}

const flash=(msg:string)=>{notice.value=msg;setTimeout(()=>{if(notice.value===msg)notice.value=''},3500)}
const guard=async(fn:()=>Promise<void>)=>{
 if(busy.value)return
 error.value=''
 busy.value=true
 try{await fn()}
 catch(e:any){
   error.value=e.message||String(e)
   await nextTick()
   document.querySelector('.inner-page [role=alert]')?.scrollIntoView({block:'nearest'})
 }finally{busy.value=false}
}
const paymentDefaults=(c='ARS')=>({box:c==='USD'?2:0,received:'',credit:'',paymentDate:dateKey(new Date()),paymentNotes:'',paymentId:crypto.randomUUID()})
const buildReceipt=(reservation_id:string,agreed_currency:string,due:number)=>{
 const d=destinations[form.box]
 const payment={id:form.paymentId,reservation_id,agreed_currency,method:d.method,
   received_currency:d.currency,received_amount:Number(form.received),date:form.paymentDate,
   amount:Number(d.currency===agreed_currency?form.received:form.credit),notes:form.paymentNotes}
 if(!validReceipt(payment)||payment.amount>Math.round(due*100)/100)
   throw new Error('Revisá el importe recibido y el saldo de la reserva.')
 return payment
}
const deleteMovement=(table:'payments'|'expenses',id:string)=>{
 guard(async()=>{
   await remove(table,id);flash('Movimiento eliminado')
 })
}
const newReservation=(date=today)=>go('reservas/nueva/'+date)
const editReservation=(r:Reservation)=>go('reservas/'+r.id+'/editar')
const showReservation=(r:Reservation)=>go('reservas/'+r.id)
const showGuest=(g:Guest)=>go('huespedes/'+g.id)
const openGuest=(g?:Guest)=>go('huespedes/'+(g?g.id+'/editar':'nuevo'))
const openPayment=(id:string)=>go('finanzas/cobro'+(id?'/'+id:''))
const openExpense=()=>go('finanzas/gasto')
const openProperty=(p?:{id:string})=>go('configuracion/'+(p?p.id+'/editar':'nueva'))
const prepareReservation=(date=today)=>display('reservation',{...paymentDefaults(),initial:false,bookingId:crypto.randomUUID(),id:'',type:'BOOKING',status:'PENDING',property_id:activeProperty.value?.id||'',guest_id:'',guest_name:'',guest_phone:'',check_in:date,check_out:dateKey(addDays(parseDate(date),1)),people:2,total:0,currency:'ARS',notes:''})



const saveReservation=()=>guard(async()=>{
 if(!form.property_id)throw new Error('Primero creá una propiedad.')
 if(form.check_out<=form.check_in)throw new Error('La salida debe ser posterior al ingreso.')
 if(form.status!=='CANCELLED'&&data.reservations.some(r=>r.property_id===form.property_id&&r.id!==form.id&&r.status!=='CANCELLED'&&r.check_in<form.check_out&&r.check_out>form.check_in))throw new Error('Ya existe una reserva o bloqueo en esas fechas.')
 if(form.type==='BOOKING'&&!form.guest_id&&!form.guest_name?.trim())throw new Error('Seleccioná o ingresá un huésped.')
 if(form.type!=='BOOKING'&&form.id&&paid(form.id)>0)throw new Error('No se puede convertir una reserva con pagos a un bloqueo.')
 if(form.id&&paid(form.id)>Number(form.total)&&form.type==='BOOKING')throw new Error('El importe total no puede ser menor que los pagos registrados.')
 const old=form.id?data.reservations.find(r=>r.id===form.id):null
 if(old&&paid(old.id)>0&&old.currency!==form.currency)throw new Error('No se puede cambiar la moneda de una reserva con pagos.')
 if(!form.id&&form.type==='BOOKING'&&form.status!=='CANCELLED'&&form.initial){
   const {bookingId,property_id,guest_id,guest_name,guest_phone,check_in,check_out,type,status,people,total,currency,notes}=form
   await recordPayment(buildReceipt(bookingId,currency,total),{id:bookingId,property_id,guest_id,guest_name,guest_phone,check_in,check_out,type,status,people,total,currency,notes})
 }else{
   let gid=form.type==='BOOKING'?form.guest_id:null
   if(form.type==='BOOKING'&&!gid){const g=await save('guests',{name:form.guest_name.trim(),phone:form.guest_phone||'',email:'',notes:''});gid=g.id}
   const {id,property_id,check_in,check_out,type,status,people,total,currency,notes}=form
   await save('reservations',{id,property_id,guest_id:gid,check_in,check_out,type,status:type==='BOOKING'?status:(status==='CANCELLED'?'CANCELLED':'CONFIRMED'),people:type==='BOOKING'?Number(people):0,total:type==='BOOKING'?Number(total):0,currency,notes})
 }
 const {id,check_in}=form
 period.value=new Date(parseDate(check_in).getFullYear(),parseDate(check_in).getMonth(),1,12);close();flash(id?'Reserva actualizada':'Registro creado')
})

const saveGuest=()=>guard(async()=>{await save('guests',{...form,name:form.name.trim()});close();flash('Huésped guardado')})
const preparePayment=(id:string)=>{
 const r=data.reservations.find(x=>x.id===id)
 display('payment',{...paymentDefaults(r?.currency),reservation_id:id,
   received:r?Math.round((r.total-paid(id))*100)/100:''})
}
const savePayment=()=>guard(async()=>{
 const r=paymentReservation.value
 if(!r||r.type!=='BOOKING'||r.status==='CANCELLED')throw new Error('Seleccioná una reserva activa.')
 await recordPayment(buildReceipt(r.id,r.currency,r.total-paid(r.id)))
 close();flash('Pago registrado')
})

const saveExpense=()=>guard(async()=>{
 const {property_id,description,category,date,amount,box,notes}=form
 if(!property_id||Number(amount)<=0)throw new Error('Ingresá una propiedad e importe válido.')
 await save('expenses',{property_id,description,category,date,amount,notes,currency:destinations[box].currency,cash_account:box===0?'Mercado Pago':'Efectivo'})
 close();flash('Gasto registrado')
})


const saveProperty=()=>guard(async()=>{await save('properties',{...form});close();flash('Propiedad guardada')})
const uploadFile=async(e:Event)=>{const input=e.target as HTMLInputElement,file=input.files?.[0];if(!file||!currentGuest.value)return;await guard(async()=>{await upload(currentGuest.value!.id,file);flash('Documento cargado')});input.value=''}
const removeDoc=(d:any)=>guard(async()=>{await deleteDocument(d);flash('Documento eliminado')})
const cancelReservation=(r:Reservation)=>guard(async()=>{await save('reservations',{...r,status:'CANCELLED'});flash('Reserva cancelada')})
const addCompanion=(r:Reservation)=>guard(async()=>{if(!form.companion)throw new Error('Elegí un huésped.');if(form.companion===r.guest_id||data.reservation_guests.some(x=>x.reservation_id===r.id&&x.guest_id===form.companion))throw new Error('El huésped ya está incluido.');await save('reservation_guests',{reservation_id:r.id,guest_id:form.companion});form.companion='';flash('Acompañante agregado')})
const wa=(r:Reservation,kind:string)=>{
 const g=guest(r.guest_id),phone=g?.phone.replace(/[^0-9]/g,'')||''
 if(!phone||phone.length<10){error.value='Ingresá el teléfono del huésped en formato internacional (ej. +54 9 ...).';return}
 const txt=kind==='payment'?'Hola '+g?.name+', te recordamos que el saldo de tu reserva es '+money(Number(r.total)-paid(r.id),r.currency)+'. Gracias.':kind==='checkin'?'Hola '+g?.name+', te esperamos en '+activeProperty.value?.name+' el '+simpleDate(r.check_in)+'. Coordinemos el horario de ingreso.':'Hola '+g?.name+', te compartimos los datos de tu reserva en '+activeProperty.value?.name+': ingreso '+simpleDate(r.check_in)+' y salida '+simpleDate(r.check_out)+'. Importe total '+money(Number(r.total),r.currency)+'. ¡Gracias!'
 window.open('https://wa.me/'+phone+'?text='+encodeURIComponent(txt),'_blank','noopener,noreferrer')
}
const loaded=ref(demo)
const initialize=async(fn:()=>Promise<void>)=>{
 loaded.value=false
 await fn()
 loaded.value=true
}
onMounted(()=>{if(!demo)guard(()=>initialize(init))})
watch(user,u=>{if(!u){menuOpen.value=false;loaded.value=false;display('');query.value='';searchByTab.clear()}})

function resolveScreen(){
 if(!loaded.value||(!demo&&!user.value))return
 const [, ,area,id,action,...extra]=route.path.replace(/\/+$/,'').split('/')
 error.value=''
 selected.value=''
 display('')
 if(!id && sections.includes(area||''))return
 if(extra.length)return display('missing')
 if(area==='reservas'){
   if(id==='nueva'&&(!action||(/^\d{4}-\d{2}-\d{2}$/.test(action)&&dateKey(parseDate(action))===action)))
     return prepareReservation(action||today)
   const r=data.reservations.find(x=>x.id===id)
   if(r){
     selected.value=r.id
     if(!action)return display('reservation-detail')
     if(action==='huesped'&&r.type==='BOOKING'&&r.guest_id&&guest(r.guest_id)){
       selected.value=r.guest_id
       return display('guest-detail',{stayId:r.id})
     }
     if(action==='check-in'&&r.type==='BOOKING'&&r.status!=='CANCELLED')return display('reservation-checkin')
     if(action==='editar')return display('reservation',{...r,guest_id:r.guest_id||'',guest_name:'',guest_phone:''})
   }
 }
 if(area==='huespedes'){
   if(id==='nuevo'&&!action)return display('guest',{name:'',phone:'',email:'',notes:''})
   const g=guest(id)
   if(g){
     selected.value=g.id
     if(!action)return display('guest-detail',{stayId:profileStays.value.length===1?profileStays.value[0].id:''})
     if(action==='editar')return display('guest',{...g})
   }
 }
 if(area==='finanzas'){
   if(id==='gasto'&&!action)return display('expense',{property_id:activeProperty.value?.id,description:'',category:'Limpieza',date:dateKey(new Date()),amount:'',box:0,notes:''})
   if(id==='cobro'&&(!action||data.reservations.some(r=>r.id===action)))return preparePayment(action||'')
 }
 if(area==='configuracion'){
   if(id==='nueva'&&!action)return display('property',{name:'',location:'Valeria del Mar, Buenos Aires'})
   const p=data.properties.find(x=>x.id===id)
   if(p&&action==='editar')return display('property',{...p})
 }
 display('missing')
}
watch([()=>route.path,loaded],resolveScreen,{immediate:true})
watch(()=>route.path,async()=>{
 menuOpen.value=false
 await nextTick()
 document.querySelector<HTMLElement>('.inner-head h1, .main-content .page-heading h1')?.focus({preventScroll:true})
})
useHead({title:()=>tab.value+' · Casa Sol'})
</script>
<template>
<div v-if="!ready" class="login-screen"><div class="login-card">Cargando administración…</div></div>
<div v-else-if="!demo&&!user" class="login-screen"><form class="login-card" @submit.prevent="guard(async()=>{try{await initialize(()=>login(email,password))}finally{password=''}})"><div class="brandmark"><img src="/brand/casa-sol-seal.png" alt="" width="48" height="48"></div><h1>Bienvenido a Casa Sol</h1><p>Acceso privado a la administración.</p><label>Correo electrónico<input v-model="email" type="email" required autocomplete="username"></label><label>Contraseña<input v-model="password" required type="password" autocomplete="current-password"></label><p v-if="error" class="error">{{error}}</p><button class="btn primary" :disabled="busy">Ingresar</button></form></div>
<div v-else-if="!loaded" class="login-screen">{{error||"Cargando administración…"}}<button v-if="error" class="btn secondary" @click="guard(()=>initialize(init))">Reintentar</button></div>
<div v-else class="app-shell" :class="{internal:screen}">
  <aside class="sidebar">
    <div class="brand"><div class="brandmark"><img src="/brand/casa-sol-seal.png" alt="" width="48" height="48"></div><div><strong>Casa Sol</strong><small>VALERIA DEL MAR</small></div></div>
    <div class="property-card"><div class="property-icon"><Home :size="19"/></div><div><span>Tu alojamiento</span><select v-model="property" aria-label="Propiedad"><option v-if="!data.properties.length" value="">Sin propiedad</option><option v-for="p in data.properties" :key="p.id" :value="p.id">{{p.name}}</option></select></div></div>
    <p class="nav-label">ADMINISTRACIÓN</p>
    <nav><button v-for="n in nav" :key="n.name" :class="{active:tab===n.name}" @click="switchTab(n.name)"><component :is="n.icon" :size="19" stroke-width="1.8"/><span>{{n.name}}</span><span v-if="tab===n.name" class="nav-dot"></span></button></nav>
    <div class="sidebar-bottom"><NuxtLink to="/portal" class="portal-link"><div class="portal-icon"><ExternalLink :size="19"/></div><div><b>Portal de huéspedes</b><span>Vista previa</span></div></NuxtLink><div class="profile"><div class="avatar">{{demo?'F':user?.email?.[0]?.toUpperCase()||'A'}}</div><div><b>Administrador</b><small>{{demo?'Modo demostración':user?.email}}</small></div><button v-if="!demo" class="icon-button" aria-label="Cerrar sesión" @click="guard(logout)"><LogOut :size="18"/></button></div></div>
  </aside>
  <main class="main" @keydown.esc="dismissMenu">
    <header class="mobile-header">
      <div class="mobile-bar">
        <button ref="menuButton" type="button" class="menu-toggle" :aria-expanded="menuOpen"
          aria-controls="admin-menu" :aria-label="menuOpen?'Cerrar menú':'Abrir menú'" @click="menuOpen=!menuOpen">
          <X v-if="menuOpen" :size="23"/><Menu v-else :size="23"/>
        </button>
        <select v-if="!screen&&data.properties.length>1" v-model="property" aria-label="Propiedad" @change="menuOpen=false">
          <option v-for="p in data.properties" :key="p.id" :value="p.id">{{p.name}}</option>
        </select>
        <strong v-else>{{screen?tab:activeProperty?.name||'Casa Sol'}}</strong>
        <button v-if="screen" class="back-link" @click="close"><ChevronLeft :size="19"/> Volver</button>
        <button v-else class="btn primary top-new" @click="newReservation()"><Plus :size="17"/> Nueva reserva</button>
      </div>
      <nav v-show="menuOpen" id="admin-menu" aria-label="Secciones">
        <button v-for="n in nav" :key="n.name" :aria-current="tab===n.name?'page':undefined"
          @click="dismissMenu();switchTab(n.name)">
          <component :is="n.icon" :size="20"/>{{n.name}}<ChevronRight :size="17"/>
        </button>
        <NuxtLink to="/portal"><ExternalLink :size="20"/> Portal de huéspedes</NuxtLink>
        <button v-if="!demo" :disabled="busy" @click="dismissMenu();guard(logout)"><LogOut :size="20"/> Cerrar sesión</button>
      </nav>
    </header>
    <header class="topbar" v-if="!screen"><div class="crumb"><span><MapPin :size="15"/> Valeria del Mar</span><span class="slash">/</span><b>{{tab}}</b></div><div class="top-actions"><span class="private-label"><LockKeyhole :size="14"/> Privado</span><button class="btn primary top-new" @click="newReservation()"><Plus :size="19"/> Nueva reserva</button></div></header>
    <div class="main-content" @click.capture="menuOpen=false">
      <div class="demo-banner" v-if="demo"><Info :size="17"/><span><b>Modo demostración.</b> Datos ficticios, cambios temporales. No cargues datos ni documentos reales.</span></div>
      <div v-if="notice" class="toast"><CheckCircle2 :size="20"/>{{notice}}<button class="icon-button" @click="notice=''"><X :size="16"/></button></div>
      <template v-if="!screen">
      <p v-if="error" class="error">{{error}}</p>
      <section v-if="tab==='Calendario'">
        <div class="page-heading"><div><p class="eyebrow">TU ESPACIO EN LA COSTA</p><h1 tabindex="-1">Calendario de reservas</h1><p class="subtitle">Organizá tus estadías y consultá la disponibilidad de un vistazo.</p></div><div class="header-date"><CalendarDays :size="17"/> {{new Date().toLocaleDateString('es-AR',{weekday:'long',day:'numeric',month:'long'})}}</div></div>
        <div class="metrics">
          <div class="metric"><div class="metric-top"><span>Ocupación del mes</span><div class="metric-icon teal"><CalendarRange :size="19"/></div></div><strong>{{rate}}<small>%</small></strong><div class="metric-bottom"><div class="progress"><i :style="{width:rate+'%'}"></i></div><span>{{bookedNights}} de {{monthDays}} noches</span></div></div>
          <div class="metric"><div class="metric-top"><span>Reservas del mes</span><div class="metric-icon blue"><CalendarCheck :size="19"/></div></div><strong>{{bookingMonth.length}}</strong><div class="metric-bottom"><span class="tiny-dot teal-dot"></span>{{bookingMonth.filter(r=>r.status==='CONFIRMED'||r.status==='CHECKED_IN').length}} confirmadas · {{bookingMonth.filter(r=>r.status==='PENDING').length}} pendientes</div></div>
          <div class="metric"><div class="metric-top"><span>Cobrado este mes</span><div class="metric-icon teal"><Wallet :size="19"/></div></div><strong class="money">{{money(collected,currency)}}</strong><div class="metric-bottom"><select v-model="currency" aria-label="Moneda de indicadores"><option>ARS</option><option>USD</option></select><span>Pagos registrados</span></div></div>
          <div class="metric"><div class="metric-top"><span>Saldo por cobrar</span><div class="metric-icon amber"><Receipt :size="19"/></div></div><strong class="money">{{money(balance,currency)}}</strong><div class="metric-bottom"><Clock :size="14"/><span>Reservas activas · {{currency}}</span></div></div>
        </div>
        <div class="calendar-layout">
          <section class="panel calendar-panel">
            <div class="panel-head calendar-header"><div><h2>{{monthName}}</h2><p>Disponibilidad de {{activeProperty?.name||'tu propiedad'}}</p></div><div class="calendar-controls"><button class="btn secondary today-btn" @click="period=new Date(new Date().getFullYear(),new Date().getMonth(),1,12)">Hoy</button><button class="icon-button outlined" aria-label="Mes anterior" @click="move(-1)"><ChevronLeft :size="19"/></button><button class="icon-button outlined" aria-label="Mes siguiente" @click="move(1)"><ChevronRight :size="19"/></button></div></div>
            <div class="calendar-scroll"><div class="calendar-grid"><div v-for="day in ['Lun','Mar','Mié','Jue','Vie','Sáb','Dom']" :key="day" class="weekday">{{day}}</div><div v-for="d in days" :key="d.key" class="day" :class="{outside:d.outside,today:d.key===today}" @click="newReservation(d.key)" tabindex="0" @keydown.enter.self="newReservation(d.key)" :aria-label="'Crear reserva '+d.key"><div class="day-top"><span :class="{todaynum:d.key===today}">{{d.day}}</span><CheckCircle2 v-if="d.events.some(r=>r.type==='BOOKING'&&registered(r))" class="checkin-tick" :size="14" aria-label="Check-in completado"/><span v-if="d.turnover" class="turnover" title="Salida de una estadía"><LogOut :size="12"/></span><Plus class="add-day" :size="13"/></div><button v-for="r in d.events" :key="r.id" class="event" :class="[colorOf(r),{'event-start':d.key===r.check_in,'event-end':dateKey(addDays(parseDate(d.key),1))===r.check_out}]" @click.stop="showReservation(r)" :title="nameOf(r)+' · '+shortRange(r)+(r.type==='BOOKING'?' · '+registrationText(r):'')"><span v-if="d.key===r.check_in||parseDate(d.key).getDay()===1||d.key===first" class="event-label">{{firstName(r)}}</span><span v-else class="event-label continuation">·</span></button></div></div></div>
            <div class="legend"><span><CheckCircle2 class="checkin-tick" :size="14"/> Check-in completado</span><span><i class="confirmed"></i>Confirmada</span><span><i class="pending"></i>Pendiente</span><span><i class="owner"></i>Uso propio</span><span><i class="blocked"></i>Bloqueado</span><span><i class="complete"></i>Finalizada</span></div>
            <div class="calendar-note"><Info :size="15"/> Seleccioná un día libre para crear una reserva o bloqueo. El día de salida queda disponible.</div>
          </section>
          <aside class="panel upcoming-panel"><div class="panel-head"><div><h2>Próximas estadías</h2><p>Ingresos y salidas</p></div><span class="round-icon"><CalendarDays :size="20"/></span></div><div v-if="!upcoming.length" class="empty">No hay estadías próximas.</div><button v-for="r in upcoming" :key="r.id" class="upcoming-item" @click="showReservation(r)"><div class="date-box"><strong>{{parseDate(r.check_in).getDate()}}</strong><span>{{parseDate(r.check_in).toLocaleDateString('es-AR',{month:'short'}).replace('.','')}}</span></div><div class="upcoming-info"><b>{{nameOf(r)}}</b><span>{{nights(r.check_in,r.check_out)}} noches · {{r.people}} huéspedes</span><span class="status" :class="colorOf(r)">{{statuses[r.status]}}</span></div><ChevronRight :size="17" class="muted"/></button><button class="view-all" @click="switchTab('Reservas')">Ver todas las reservas <ArrowUpRight :size="16"/></button>
            <div class="upcoming-tip"><div class="tip-icon"><MessageCircle :size="20"/></div><div><b>Todo listo para recibir</b><p>Desde cada reserva podés preparar mensajes de WhatsApp y registrar los pagos.</p></div></div>
          </aside>
        </div>
      </section>
      <section v-else-if="tab==='Reservas'">
        <div class="page-heading"><div><p class="eyebrow">ESTADÍAS</p><h1 tabindex="-1">Reservas</h1><p class="subtitle">Consultá, modificá y gestioná todas las estadías y bloqueos.</p></div><button class="btn primary" @click="newReservation()"><Plus :size="18"/> Nueva reserva</button></div>
        <div class="panel"><div class="table-tools"><div class="search"><Search :size="18"/><input v-model="query" placeholder="Buscar huésped, fecha o reserva…"></div><select v-model="statusFilter"><option value="ALL">Todos los estados</option><option v-for="(v,k) in statuses" :value="k">{{v}}</option></select></div><div class="table-scroll mobile-list"><table><thead><tr><th>Huésped / Tipo</th><th>Ingreso</th><th>Salida</th><th>Noches</th><th>Estado</th><th>Total</th><th>Saldo</th><th></th></tr></thead><tbody><tr v-for="r in list" :key="r.id" @click="showReservation(r)" tabindex="0" @keydown.enter="showReservation(r)"><td data-label="Huésped / Tipo"><b>{{nameOf(r)}}</b><small>{{types[r.type]}}</small><small v-if="r.type==='BOOKING'" class="checkin-label" :class="{registered:registered(r)}">{{registrationText(r)}}</small></td><td data-label="Ingreso">{{simpleDate(r.check_in)}}</td><td data-label="Salida">{{simpleDate(r.check_out)}}</td><td data-label="Noches">{{nights(r.check_in,r.check_out)}}</td><td data-label="Estado"><span class="status" :class="colorOf(r)">{{statuses[r.status]}}</span></td><td data-label="Total">{{r.type==='BOOKING'?money(r.total,r.currency):'—'}}</td><td data-label="Saldo">{{r.type==='BOOKING'?money(r.total-paid(r.id),r.currency):'—'}}</td><td data-label=""><ChevronRight :size="17"/></td></tr><tr v-if="!list.length"><td colspan="8" class="empty">No hay registros que coincidan.</td></tr></tbody></table></div></div>
      </section>
      <section v-else-if="tab==='Huéspedes'">
        <div class="page-heading"><div><p class="eyebrow">CONTACTOS</p><h1 tabindex="-1">Huéspedes</h1><p class="subtitle">Administrá los datos y la documentación de tus huéspedes.</p></div><button class="btn primary" @click="openGuest()"><Plus :size="18"/> Nuevo huésped</button></div><div class="panel"><div class="table-tools"><div class="search"><Search :size="18"/><input v-model="query" placeholder="Buscar nombre, teléfono o correo…"></div></div><div class="table-scroll mobile-list"><table><thead><tr><th>Nombre</th><th>Teléfono</th><th>Correo</th><th>Reservas</th><th>Documentación</th><th></th></tr></thead><tbody><tr v-for="g in guestsList" :key="g.id" @click="showGuest(g)" tabindex="0" @keydown.enter="showGuest(g)"><td data-label="Nombre"><div class="guest-cell"><div class="avatar">{{g.name.charAt(0)}}</div><b>{{g.name}}</b></div></td><td data-label="Teléfono">{{g.phone||'—'}}</td><td data-label="Correo">{{g.email||'—'}}</td><td data-label="Reservas">{{data.reservations.filter(r=>r.guest_id===g.id).length}}</td><td data-label="Documentación">{{data.documents.filter(d=>d.guest_id===g.id).length}} archivos</td><td data-label=""><ChevronRight :size="17"/></td></tr><tr v-if="!guestsList.length"><td colspan="6" class="empty">No hay huéspedes.</td></tr></tbody></table></div></div>
      </section>
      <section v-else-if="tab==='Finanzas'">
        <div class="page-heading"><div><p class="eyebrow">CONTROL ECONÓMICO</p><h1 tabindex="-1">Finanzas</h1><p class="subtitle">Saldos por caja desde el primer movimiento de la propiedad.</p></div><div class="actions"><button class="btn secondary" @click="openExpense()"><Plus :size="18"/> Gasto</button><button class="btn primary" @click="openPayment('')"><Plus :size="18"/> Ingreso por reserva</button></div></div>
        <CashFlow :busy="busy" :payments="paymentList" :expenses="expensesList" :reservations="reservations" :name-of="nameOf" :money="money" :simple-date="simpleDate" @remove="deleteMovement"/>
        <div class="inline-note">Pendiente de cobro · {{money(balance,currency)}} <select v-model="currency" aria-label="Moneda del saldo"><option>ARS</option><option>USD</option></select></div>
      </section>
      <AdminGallery v-else-if="tab==='Galería'"/>
      <section v-else><div class="page-heading"><div><p class="eyebrow">TU ALOJAMIENTO</p><h1 tabindex="-1">Configuración</h1><p class="subtitle">Gestioná las propiedades que administrás.</p></div><button class="btn primary" @click="openProperty()"><Plus :size="18"/> Nueva propiedad</button></div><div class="panel"><div class="panel-head"><h2>Propiedades</h2></div><div v-for="p in data.properties" :key="p.id" class="property-row"><div class="property-icon"><Home :size="24"/></div><div><b>{{p.name}}</b><small>{{p.location}}</small></div><button class="btn secondary" @click="openProperty(p)"><Edit3 :size="17"/> Editar</button></div><div v-if="!data.properties.length" class="empty">Creá tu primera propiedad para comenzar.</div></div><div class="panel settings-card"><LockKeyhole :size="24"/><div><h2>Acceso y documentación</h2><p>{{demo?'La carga de documentos está deshabilitada durante la demostración. Iniciá sesión en la versión privada para cargar documentos.':'Los documentos se guardan en un bucket privado, con enlaces temporales de acceso.'}}</p></div></div></section>




      </template>
      <section v-else class="inner-page" :key="route.path">
        <button class="back-link" @click="close"><ChevronLeft :size="20"/> Volver</button>
        <h1 v-if="screen==='missing'">Registro no encontrado</h1>
        <header v-else class="inner-head"><div><p class="eyebrow">{{screen.includes('reservation')?'ESTADÍA':screen.includes('guest')?'HUÉSPED':'ADMINISTRACIÓN'}}</p><h1 tabindex="-1">{{screen==='reservation-checkin'?'Registro de huéspedes':screen==='reservation'?(form.id?'Editar registro':'Nueva reserva o bloqueo'):screen==='reservation-detail'?'Detalle de estadía':screen==='guest'?(form.id?'Editar huésped':'Nuevo huésped'):screen==='guest-detail'?'Ficha del huésped':screen==='payment'?'Registrar pago':screen==='expense'?'Registrar gasto':'Propiedad'}}</h1></div></header>
      <p v-if="error" role="alert" class="error"><AlertCircle :size="17"/>{{error}}</p>
      <template v-if="screen==='reservation-checkin'&&currentReservation">
        <p class="inline-note">{{nameOf(currentReservation)}} · {{shortRange(currentReservation)}} · {{currentReservation.people}} huéspedes</p>
        <AdminCheckin :reservation="currentReservation" :demo="demo" @cancel="close" @saved="close();flash('Datos de huéspedes guardados')"/>
      </template>
      <form v-else-if="screen==='reservation'" class="form" @submit.prevent="saveReservation">
        <div class="two"><label>Tipo<select v-model="form.type" required><option v-for="(v,k) in types" :value="k">{{v}}</option></select></label><label>Propiedad<select v-model="form.property_id" required><option v-for="p in data.properties" :value="p.id">{{p.name}}</option></select></label></div>
        <div class="two"><label>Ingreso<input v-model="form.check_in" type="date" required></label><label>Salida<input v-model="form.check_out" type="date" required :min="form.check_in"></label></div>
        <div v-if="form.check_in&&form.check_out&&form.check_out>form.check_in" class="inline-note"><CalendarDays :size="16"/> {{nights(form.check_in,form.check_out)}} noches</div>
        <template v-if="form.type==='BOOKING'"><label>Huésped<select v-model="form.guest_id"><option value="">Crear un nuevo huésped</option><option v-for="g in data.guests" :value="g.id">{{g.name}}</option></select></label><div v-if="!form.guest_id" class="two"><label>Nombre completo<input v-model="form.guest_name" required placeholder="Nombre y apellido"></label><label>WhatsApp<input v-model="form.guest_phone" placeholder="+54 9 …" type="tel"></label></div><div class="two"><label>Estado<select v-model="form.status"><option v-for="(v,k) in statuses" :value="k">{{v}}</option></select></label><label>Huéspedes<input v-model.number="form.people" type="number" min="1" required></label></div><div class="two"><label>Precio pactado<input v-model.number="form.total" type="number" min="0" step="0.01" required></label><label>Moneda pactada<select v-model="form.currency" @change="Object.assign(form,paymentDefaults(form.currency))"><option>ARS</option><option>USD</option></select></label></div>
        <template v-if="!form.id&&form.status!=='CANCELLED'">
          <label style="display:flex;align-items:center;gap:8px;flex-direction:row"><input type="checkbox" style="width:auto;height:auto" v-model="form.initial"> Registrar una seña o el pago total</label>
          <ReceiptFields v-if="form.initial" :form="form" :agreed="form.currency" :due="Number(form.total)" :money="money"/>
        </template></template>
        <label>Observaciones<textarea v-model="form.notes" rows="3" placeholder="Detalles de la estadía o bloqueo"></textarea></label><div class="page-actions"><button type="button" class="btn secondary" @click="close">Cancelar</button><button class="btn primary" :disabled="busy">Guardar</button></div>
      </form>
      <div v-else-if="screen==='reservation-detail'&&currentReservation" class="detail-body"><div class="detail-title"><div><h3>{{nameOf(currentReservation)}}</h3><p>{{types[currentReservation.type]}}</p></div><span class="status" :class="colorOf(currentReservation)">{{statuses[currentReservation.status]}}</span></div><div class="detail-grid"><div><small>Ingreso</small><b>{{simpleDate(currentReservation.check_in)}}</b></div><div><small>Salida</small><b>{{simpleDate(currentReservation.check_out)}}</b></div><div><small>Noches</small><b>{{nights(currentReservation.check_in,currentReservation.check_out)}}</b></div><div><small>Huéspedes</small><b>{{currentReservation.people}}</b></div></div><p v-if="currentReservation.notes" class="inline-note">{{currentReservation.notes}}</p><template v-if="currentReservation.type==='BOOKING'"><div class="detail-grid payment-summary"><div><small>Total</small><b>{{money(currentReservation.total,currentReservation.currency)}}</b></div><div><small>Cobrado</small><b>{{money(paid(currentReservation.id),currentReservation.currency)}}</b></div><div><small>Saldo</small><b>{{money(currentReservation.total-paid(currentReservation.id),currentReservation.currency)}}</b></div></div>
        <div class="document-row" v-for="p in data.payments.filter(x=>x.reservation_id===currentReservation!.id)" :key="p.id">
          <span>{{simpleDate(p.date)}} · {{p.method}}<small>{{p.notes}}</small></span>
          <b>{{money(p.received_amount??p.amount,p.received_currency||currentReservation.currency)}}</b>
        </div><div class="actions"><button class="btn secondary" :disabled="currentReservation.status==='CANCELLED'||currentReservation.total<=paid(currentReservation.id)" @click="openPayment(currentReservation.id)"><Plus :size="17"/> Registrar pago</button><button class="btn secondary" v-if="guest(currentReservation.guest_id)" @click="go('reservas/'+currentReservation.id+'/huesped')"><Users :size="17"/> Ficha del huésped</button></div><h3>Acompañantes</h3><div v-for="a in data.reservation_guests.filter(x=>x.reservation_id===currentReservation.id)" :key="a.id" class="document-row"><span>{{guest(a.guest_id)?.name}}</span><button class="icon-button" @click="guard(async()=>{await remove('reservation_guests',a.id)})" aria-label="Quitar acompañante"><Trash2 :size="17"/></button></div><div class="actions"><select v-model="form.companion"><option value="">Seleccionar huésped</option><option v-for="g in data.guests.filter(x=>x.id!==currentReservation!.guest_id)" :value="g.id">{{g.name}}</option></select><button class="btn secondary" @click="addCompanion(currentReservation)">Agregar</button></div><h3>Mensajes por WhatsApp</h3><div class="actions wrap"><button class="btn whatsapp" @click="wa(currentReservation,'confirm')"><MessageCircle :size="17"/> Datos de reserva</button><button class="btn whatsapp" @click="wa(currentReservation,'payment')">Recordar saldo</button><button class="btn whatsapp" @click="wa(currentReservation,'checkin')">Coordinar ingreso</button></div>
        <GuestCheckin @manual="go('reservas/'+currentReservation.id+'/check-in')" :key="currentReservation.id" :reservation="currentReservation" :phone="guest(currentReservation.guest_id)?.phone" :demo="demo"/>
      </template><div class="page-actions"><ConfirmAction question="¿Cancelar la reserva y liberar las fechas?" label="Cancelar estadía" :disabled="busy" v-if="currentReservation.status!=='CANCELLED'" class="btn danger" @accept="cancelReservation(currentReservation)">Cancelar estadía</ConfirmAction><button class="btn primary" @click="editReservation(currentReservation)"><Edit3 :size="17"/> Editar</button></div></div>
      <form v-else-if="screen==='guest'" class="form" @submit.prevent="saveGuest"><label>Nombre y apellido<input v-model="form.name" required></label><label>Teléfono con código internacional<input v-model="form.phone" type="tel" placeholder="+54 9 …"></label><label>Correo electrónico<input v-model="form.email" type="email"></label><label>Observaciones<textarea v-model="form.notes" rows="3"></textarea></label><div class="page-actions"><button type="button" class="btn secondary" @click="close">Cancelar</button><button class="btn primary" :disabled="busy">Guardar</button></div></form>
      <div v-else-if="screen==='guest-detail'&&currentGuest" class="detail-body"><div class="detail-title"><div class="guest-cell"><div class="avatar big">{{currentGuest.name[0]}}</div><div><h3>{{currentGuest.name}}</h3><p>{{currentGuest.phone||'Sin teléfono'}} · {{currentGuest.email||'Sin correo'}}</p></div></div></div><p v-if="currentGuest.notes">{{currentGuest.notes}}</p>
        <template v-if="profileStays.length">
          <label v-if="profileStays.length>1" class="stay-picker">Estadía del check-in
            <select v-model="form.stayId" @change="form.stayId && router.replace('/admin/reservas/'+form.stayId+'/huesped')">
              <option disabled value="">Elegí una reserva para ver los huéspedes</option>
              <option v-for="stay in profileStays" :key="stay.id" :value="stay.id">{{stayLabel(stay)}}</option>
            </select>
          </label>
          <p class="inline-note" v-else-if="profileStay">{{stayLabel(profileStay)}}</p>
          <GuestCheckin v-if="profileStay" :key="profileStay.id" :reservation="profileStay" :demo="demo"
            profile @manual="go('reservas/'+profileStay.id+'/check-in')"/>
        </template>
        <h3>Documentos</h3><p class="muted">Cargá únicamente documentación necesaria y autorizada.</p><div v-for="d in data.documents.filter(x=>x.guest_id===currentGuest!.id)" :key="d.id" class="document-row"><FileText :size="20"/><span>{{d.name}}</span><button class="btn secondary" @click="guard(async()=>{await viewDocument(d)})">Ver</button><ConfirmAction question="¿Eliminar definitivamente el archivo?" class="icon-button" label="Eliminar archivo" :disabled="busy" @accept="removeDoc(d)"><Trash2 :size="18"/></ConfirmAction></div><label class="upload" :class="{disabled:demo||busy}"><ImagePlus :size="25"/><b>{{demo?'Carga deshabilitada en demo':'Subir foto o documento'}}</b><small>{{demo?'Disponible únicamente en la versión privada.':'JPG, PNG, WEBP o PDF · hasta 8 MB'}}</small><input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" :disabled="demo||busy" @change="uploadFile"></label><h3>Estadías</h3><button v-for="r in data.reservations.filter(r=>r.guest_id===currentGuest!.id||data.reservation_guests.some(a=>a.guest_id===currentGuest!.id&&a.reservation_id===r.id))" :key="r.id" class="document-row full" @click="showReservation(r)"><CalendarDays :size="18"/>{{shortRange(r)}}<ChevronRight :size="16"/></button><div class="page-actions"><button class="btn primary" @click="openGuest(currentGuest)"><Edit3 :size="17"/> Editar huésped</button></div></div>
      <form v-else-if="screen==='payment'" class="form" @submit.prevent="savePayment"><label>Reserva<select v-model="form.reservation_id" @change="Object.assign(form,paymentDefaults(paymentReservation?.currency))" required><option value="">Elegir reserva</option><option v-for="r in data.reservations.filter(r=>(r.property_id===activeProperty?.id||r.id===form.reservation_id)&&r.type==='BOOKING'&&r.status!=='CANCELLED'&&r.total>paid(r.id))" :value="r.id">{{nameOf(r)}} · {{shortRange(r)}} · {{money(r.total-paid(r.id),r.currency)}}</option></select></label><ReceiptFields v-if="paymentReservation" :form="form" :agreed="paymentReservation.currency" :due="Math.round((paymentReservation.total-paid(paymentReservation.id))*100)/100" :money="money"/><div class="page-actions"><button class="btn secondary" type="button" @click="close">Cancelar</button><button class="btn primary" :disabled="busy">Registrar pago</button></div></form>
      <form v-else-if="screen==='expense'" class="form" @submit.prevent="saveExpense"><label>Concepto<input v-model="form.description" required></label><label>Categoría<select v-model="form.category"><option>Limpieza</option><option>Mantenimiento</option><option>Servicios</option><option>Expensas</option><option>Otros</option></select></label><div class="two"><label>Importe<input v-model.number="form.amount" type="number" min=".01" step=".01" required></label><label>Caja de salida<select v-model="form.box"><option v-for="(d,i) in destinations" :key="i" :value="i">{{i===0?'Mercado Pago':'Efectivo'}} · {{d.currency}}</option></select></label></div><label>Fecha<input v-model="form.date" type="date" required></label><label>Observaciones<textarea v-model="form.notes" rows="2"></textarea></label><div class="page-actions"><button type="button" class="btn secondary" @click="close">Cancelar</button><button class="btn primary" :disabled="busy">Guardar gasto</button></div></form>
      <form v-else-if="screen==='property'" class="form" @submit.prevent="saveProperty"><label>Nombre<input v-model="form.name" required></label><label>Ubicación<input v-model="form.location" required></label><div class="page-actions"><button class="btn secondary" type="button" @click="close">Cancelar</button><button class="btn primary" :disabled="busy">Guardar</button></div></form>
      </section>
    </div>
  </main>

</div>
</template>
