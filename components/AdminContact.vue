<script setup lang="ts">
import {MessageCircle} from 'lucide-vue-next'
const endpoint='/api/admin/contact'
const headers={'x-casa-sol':'1'}
const phone=ref(''),saved=ref(''),message=ref('')
const ready=ref(false),busy=ref(false),failed=ref(false)

async function request(save=false){
  if(busy.value)return
  busy.value=true
  failed.value=false
  message.value=''
  try{
    const result=await $fetch<{phone:string|null}>(endpoint,{
      headers,retry:0,method:save?'POST':'GET',body:save?{phone:phone.value.trim()}:undefined
    })
    saved.value=phone.value=result.phone?'+'+result.phone:''
    ready.value=true
    if(save)message.value=result.phone?'WhatsApp actualizado en el portal.':'Botón de WhatsApp desactivado.'
  }catch(e:any){
    failed.value=true
    message.value=e.data?.message||'No se pudo acceder al contacto. Volvé a intentar.'
  }finally{busy.value=false}
}
onMounted(()=>request())
</script>
<template>
  <section class="panel contact">
    <h2><MessageCircle :size="21" aria-hidden="true"/> WhatsApp del portal</h2>
    <p>Este número será público al final del portal y en las cotizaciones con disponibilidad. Dejá el campo vacío y guardá para ocultar ambos botones.</p>
    <form v-if="ready" @submit.prevent="request(true)">
      <label>Teléfono de contacto con código de país
        <input v-model="phone" type="tel" maxlength="40" placeholder="+54 9 11 1234 5678" :disabled="busy" @input="message=''">
      </label>
      <button class="btn primary" :disabled="busy||phone.trim()===saved">{{busy?'Guardando…':'Guardar teléfono'}}</button>
    </form>
    <p v-if="message" role="status" :class="{failed}">{{message}}</p>
    <button v-if="!ready&&failed" class="btn secondary" @click="request()">Reintentar</button>
  </section>
</template>
<style scoped>
.contact{display:grid;gap:12px;padding:clamp(16px,3vw,26px);margin-bottom:20px}
h2,form{display:flex;gap:10px;align-items:center}
form{align-items:end;flex-wrap:wrap}
label{display:grid;gap:7px;flex:1 1 260px;max-width:400px;min-width:0;font-size:14px;font-weight:600}
input{width:100%;min-width:0;border:1px solid var(--border);border-radius:9px;padding:11px 12px;font-size:16px}
p{font-size:14px;line-height:1.5;color:#53685c}
.failed{color:#a4362c}
button{justify-self:start}
</style>
