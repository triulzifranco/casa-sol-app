<script setup lang="ts">
import {CheckCircle2, LockKeyhole} from 'lucide-vue-next'
import {cleanOccupants,type Occupant} from '~/shared/checkin'

useHead({title:'Registro de huéspedes · Casa Sol',meta:[
  {name:'robots',content:'noindex,nofollow,noarchive'},
  {name:'referrer',content:'no-referrer'}
]})
const state=ref<'loading'|'form'|'done'|'completed'|'unavailable'|'retry'>('loading')
const people=ref<Occupant[]>([])
const error=ref('')
const sending=ref(false)
let token=''
const request=(action:'open'|'submit',rows?:Occupant[])=>$fetch<{count:number,completed?:boolean}>('/api/checkin',{
  method:'POST',body:{action,token,people:rows},headers:{'x-casa-sol':'1'},retry:0
})
function reset(){
  people.value=[]
  error.value=''
}
async function open(){
  reset()
  state.value='loading'
  const key=window.location.hash.replace(/^#cs-/,'')
  token=key
  if(!/^[a-f0-9]{64}$/.test(key)){state.value='unavailable';return}
  try{
    const {count,completed}=await request('open')
    if(key!==token)return
    if(completed){state.value='completed';return}
    people.value=Array.from({length:count},()=>({firstName:'',lastName:'',dni:''}))
    state.value='form'
  }catch(e:any){
    if(key===token)state.value=e.status===410?'unavailable':'retry'
  }
}
async function submit(){
  if(sending.value)return
  const key=token
  sending.value=true
  error.value=''
  try{
    const rows=cleanOccupants(people.value)
    await request('submit',rows)
    if(key!==token)return
    reset()
    token=''
    state.value='done'
    window.scrollTo(0,0)
  }catch(e:any){
    if(key!==token)return
    if(e.status===409){reset();state.value='completed'}
    else if(e.status===410){reset();state.value='unavailable'}
    else if(e.status===400)error.value=e.data?.message
    else if(e.name==='Error')error.value=e.message
    else error.value='No pudimos confirmar el envío. Revisá tu conexión y volvé a intentar.'
  }finally{sending.value=false}
}
onMounted(()=>{open();window.addEventListener('hashchange',open)})
onBeforeUnmount(()=>{token='';reset();window.removeEventListener('hashchange',open)})
</script>

<template>
  <main class="guest-registration">
    <header><img src="/brand/casa-sol-seal.png" width="60" height="60" alt=""><div>Casa Sol<small>VALERIA DEL MAR</small></div></header>
    <section v-if="state==='done'" class="message" role="status">
      <CheckCircle2 :size="38"/><h1>¡Recibimos los datos!</h1>
      <p>Gracias por completar el registro. Si necesitás corregir algo, escribinos por WhatsApp.</p>
    </section>
    <section v-else-if="state==='completed'" class="message" role="status">
      <CheckCircle2 :size="38"/><h1>Los datos de los huéspedes ya fueron registrados</h1>
      <p>¡Gracias! Si necesitás corregir algo, escribinos por WhatsApp.</p>
    </section>
    <section v-else-if="state==='unavailable'" class="message">
      <h1>Enlace no disponible</h1><p>Puede haber vencido o ya estar usado. Si todavía necesitás completar el registro, pedinos un enlace nuevo por WhatsApp.</p>
    </section>
    <section v-else-if="state==='retry'" class="message"><h1>No pudimos abrir el registro</h1>
      <button class="btn primary" @click="open">Reintentar</button>
    </section>
    <p v-else-if="state==='loading'" role="status">Verificando el enlace…</p>
    <template v-else>
      <h1>Registro de huéspedes</h1>
      <p>Completá los datos de {{people.length===1?'la persona que se aloja':'las '+people.length+' personas que se alojan, incluido el titular'}}. Escribilos como figuran en el DNI.</p>
      <form class="form" autocomplete="off" @submit.prevent="submit">
        <OccupantFields :people="people" :sending="sending"/>
        <p class="privacy"><LockKeyhole :size="18"/>Casa Sol usará estos datos para registrar la estadía. Solo sus administradores podrán consultarlos. Revisalos antes de enviar, el enlace es de un solo uso.</p>
        <p v-if="error" role="alert" class="error">{{error}}</p>
        <button class="btn primary" :disabled="sending">{{sending?'Enviando…':'Enviar datos'}}</button>
      </form>
    </template>
  </main>
</template>

<style scoped>
.guest-registration{max-width:540px;margin:auto;padding:26px 18px calc(38px + env(safe-area-inset-bottom));color:var(--ink)}
header{display:flex;align-items:center;gap:12px;font:26px Georgia,serif;margin-bottom:32px}
header small{display:block;font:600 10px system-ui;letter-spacing:2px;margin-top:4px}
h1{font:normal 32px/1.15 Georgia,serif;margin:12px 0}
p{line-height:1.55;color:#54665b}
form{margin-top:24px}
.message{min-width:0;background:var(--surface);padding:18px;border:1px solid var(--border);border-radius:16px;margin:0}
.form input,.btn{min-height:48px;font-size:16px}
.privacy{display:flex;gap:8px;font-size:13px}.privacy svg{flex:none}
</style>
