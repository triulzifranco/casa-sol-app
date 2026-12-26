<script setup lang="ts">
import {cleanOccupants,type Occupant} from '~/shared/checkin'
import type {Reservation} from '~/composables/useRental'

const props=defineProps<{reservation:Reservation,demo:boolean}>()
const emit=defineEmits<{saved:[],cancel:[]}>()
const people=ref<Occupant[]>([])
const previous=ref<string|null>(null)
const loading=ref(true)
const saving=ref(false)
const error=ref('')
const conflict=ref(false)

async function load(){
  loading.value=true
  error.value=''
  conflict.value=false
  try{
    const result=await $fetch<{submitted:string|null,occupants:Occupant[]|null}>('/api/admin/checkin',{
      method:'POST',body:{id:props.reservation.id,action:'details'},headers:{'x-casa-sol':'1'},retry:0
    })
    previous.value=result.submitted
    const rows=result.occupants||[]
    while(rows.length<props.reservation.people)rows.push({firstName:'',lastName:'',dni:''})
    people.value=rows
  }catch(e:any){error.value=e.data?.message||'No se pudo leer el registro.'}
  finally{loading.value=false}
}

async function save(){
  if(saving.value||conflict.value||people.value.length!==props.reservation.people)return
  error.value=''
  saving.value=true
  try{
    const rows=cleanOccupants(people.value)
    await $fetch('/api/admin/checkin',{
      method:'POST',headers:{'x-casa-sol':'1'},retry:0,
      body:{action:'save',id:props.reservation.id,previous:previous.value,people:rows}
    })
    emit('saved')
  }catch(e:any){
    conflict.value=e.status===409
    error.value=e.data?.message||(e.name==='Error'?e.message:'No se pudieron guardar los datos.')
  }finally{saving.value=false}
}
onMounted(()=>{if(!props.demo)load()})
</script>
<template>
  <p v-if="demo">La carga de DNI está deshabilitada en la demostración.</p>
  <p v-else-if="loading" role="status">Consultando el registro…</p>
  <div v-else-if="!people.length">
    <p class="error" role="alert">{{error}}</p>
    <button class="btn secondary" @click="load">Reintentar</button>
  </div>
  <form v-else class="form" autocomplete="off" @submit.prevent="save">
    <p>Completá los datos de toda la reserva, incluido el titular. Al guardar se anula cualquier enlace de check-in activo.</p>
    <p v-if="people.length>reservation.people" class="inline-note">
      La reserva ahora es para {{reservation.people}}. Quitá las personas que ya no se alojan antes de guardar.
    </p>
    <OccupantFields :people="people" :sending="saving" :required-count="reservation.people" @remove="people.splice($event,1)"/>
    <p v-if="error" role="alert" class="error">{{error}}</p>
    <button v-if="conflict" class="btn secondary" type="button" @click="load">Descartar mis cambios y volver a leer los datos</button>
    <div class="page-actions">
      <button class="btn secondary" type="button" :disabled="saving" @click="emit('cancel')">Cancelar</button>
      <button class="btn primary" :disabled="saving||conflict||people.length!==reservation.people">{{saving?'Guardando…':'Guardar datos'}}</button>
    </div>
  </form>
</template>
