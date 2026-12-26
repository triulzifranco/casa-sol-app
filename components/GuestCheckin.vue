<script setup lang="ts">
import {MessageCircle,Copy,RefreshCw} from 'lucide-vue-next'
import type {Reservation} from '~/composables/useRental'
import {checkinLabel,type CheckinSummary,type Occupant} from '~/shared/checkin'

const emit=defineEmits<{manual:[]}>()
const props=defineProps<{reservation:Reservation,phone?:string,demo:boolean,profile?:boolean}>()
type Checkin=CheckinSummary & {available:boolean,expires:string|null,occupants:Occupant[]|null,token?:string}
const info=ref<Checkin|null>(null)
const link=ref('')
const busy=ref(false)
const message=ref('')
const phone=computed(()=>props.phone?.replace(/\D/g,'')||'')
const canSend=computed(()=>/^\d{10,15}$/.test(phone.value))
const share=computed(()=>{
  const n=props.reservation.people
  const text='¡Hola! Para preparar tu ingreso a Casa Sol, completá el nombre, apellido y DNI de '+
    (n===1?'la persona que se aloja':'las '+n+' personas de la reserva, incluido el titular')+
    '. No hace falta subir fotos. El enlace es privado y de un solo uso.\n'+link.value
  return 'https://wa.me/'+phone.value+'?text='+encodeURIComponent(text)
})
async function manage(action:'status'|'details'|'issue'|'revoke',send=false){
  if(busy.value||props.demo)return
  busy.value=true
  message.value=''
  const id=props.reservation.id
  try{
    const result=await $fetch<Checkin>('/api/admin/checkin',{
      method:'POST',body:{id,action},headers:{'x-casa-sol':'1'},retry:0
    })
    if(props.reservation.id!==id)return
    if(result.expires!==info.value?.expires||!result.expires)link.value=''
    const {token,...status}=result
    info.value=status
    if(token){
      link.value=window.location.origin+'/check-in#cs-'+token
      if(send)window.location.assign(share.value)
    }
  }catch(e:any){
    message.value=e.data?.message||'No se pudo consultar el registro. Volvé a intentar.'
  }finally{busy.value=false}
}
async function copy(){
  try{await navigator.clipboard.writeText(link.value);message.value='Enlace copiado.'}
  catch{message.value='Mantené pulsado el enlace para copiarlo.'}
}
const refresh=()=>manage(props.profile?'details':'status')
onMounted(refresh)
watch(()=>props.reservation,refresh)
</script>
<template>
  <section class="registration">
    <div class="title"><h3>{{profile?'Huéspedes registrados':'Check-in de huéspedes'}}</h3>
      <button v-if="!demo" class="icon-button" :disabled="busy" aria-label="Actualizar registro" @click="refresh"><RefreshCw :size="17"/></button>
    </div>
    <p v-if="demo">Los enlaces privados están deshabilitados en la demostración.</p>
    <p v-else-if="!info&&busy" role="status">Consultando el registro…</p>
    <button v-else-if="info&&reservation.status!=='CANCELLED'" class="btn primary" :disabled="busy" @click="emit('manual')">
      {{info?.submitted?'Editar datos de huéspedes':'Cargar huéspedes manualmente'}}
    </button>
    <template v-if="!demo&&info">
      <p v-if="info.submitted">{{checkinLabel(info,reservation.people)}} · {{info.count}} de {{reservation.people}} huéspedes</p>
      <p v-else>Sin completar · {{reservation.people}} {{reservation.people===1?'persona':'personas'}}. Se pide nombre, apellido y DNI.</p>
      <template v-if="info.submitted">
        <button class="btn secondary" v-if="!info.occupants" :disabled="busy" @click="manage('details')">Ver datos recibidos</button>
        <template v-else>
          <div v-for="(p,i) in info.occupants" :key="i" class="person">
            <b>{{p.firstName}} {{p.lastName}}</b><span>DNI {{p.dni}}</span>
          </div>
          <button class="btn secondary" @click="info.occupants=null">Ocultar datos</button>
        </template>
      </template>
      <template v-if="!profile && !info.submitted && info.available && !['CANCELLED','CHECKED_OUT'].includes(reservation.status)">
        <p v-if="info.expires">Enlace activo hasta el {{new Date(info.expires).toLocaleString('es-AR',{dateStyle:'short',timeStyle:'short'})}}. Generar otro anula el anterior.</p>
        <p v-else>El enlace vence en 7 días o al comenzar el día de salida, lo que ocurra primero.</p>

        <template v-if="link">
          <a v-if="canSend" class="btn whatsapp" :href="share" rel="noreferrer"><MessageCircle :size="18"/> Abrir WhatsApp</a>
          <input readonly :value="link" aria-label="Enlace privado" @focus="($event.target as HTMLInputElement).select()">
          <button class="btn secondary" @click="copy"><Copy :size="16"/> Copiar enlace</button>
        </template>
        <template v-else>
          <button v-if="canSend" class="btn whatsapp" :disabled="busy" @click="manage('issue',true)">
            <MessageCircle :size="17"/> {{info.expires?'Enviar nuevo enlace':'Enviar check-in por WhatsApp'}}
          </button>
          <p v-else>Para enviarlo por WhatsApp, cargá el teléfono con código de país en la ficha del titular.</p>
          <button class="btn secondary" :disabled="busy" @click="manage('issue')">{{info.expires?'Generar otro enlace':'Generar enlace para copiar'}}</button>
        </template>
        <button v-if="info.expires" class="btn danger" :disabled="busy" @click="manage('revoke')">Anular enlace</button>
      </template>
      <p v-else-if="!profile && !info.submitted">El enlace para huéspedes ya no está disponible.</p>
    </template>
    <p v-if="message" role="status">{{message}}</p>
  </section>
</template>
<style scoped>
.registration{background:#f3f5ee;border:1px solid var(--border);border-radius:14px;padding:16px;display:grid;gap:12px;grid-template-columns:minmax(0,1fr)}
.title,.person{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
.title h3{margin:0}.person{border-bottom:1px solid var(--border);padding-bottom:8px}
.registration p{font-size:14px;line-height:1.45;margin:0;color:#4c6255}
.registration input{width:100%;min-width:0;font-size:16px;border:1px solid var(--border);padding:10px;border-radius:8px}
.registration a{text-decoration:none}
</style>
