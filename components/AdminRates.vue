<script setup lang="ts">
import {ChevronLeft,ChevronRight} from 'lucide-vue-next'
import {casaSolToday,type RatePeriod} from '~/shared/rates'
const demo=String(useRuntimeConfig().public.demo)==='true'
const year=ref(Number(casaSolToday().slice(0,4)))
const periods=ref<RatePeriod[]>([])
const values=ref<Record<string,number|string>>({})
const busy=ref(false),message=ref(''),failed=ref(false)
const endpoint='/api/admin/rates'
const headers={'x-casa-sol':'1'}
const monthName=(i:number)=>new Intl.DateTimeFormat('es-AR',{month:'long'}).format(new Date(2020,i,1))
const months=computed(()=>[0,1,11,2,3,4,5,6,7,8,9,10].map(i=>({
  name:monthName(i),rows:periods.value.filter(p=>{
    const start=new Date(p.start)
    return (start.getUTCFullYear()<year.value?0:start.getUTCMonth())===i
  })
})))
const shortDate=(date:string)=>date.slice(8,10)+'/'+date.slice(5,7)
const range=(p:RatePeriod)=>{
  const departure=new Date(Date.parse(p.end)+86400000).toISOString()
  return shortDate(p.start)+' → '+shortDate(departure)
}
const changes=computed(()=>periods.value.map(({start})=>({
  start,usd:values.value[start]===''?null:Number(values.value[start])
})).filter((row,i)=>row.usd!==periods.value[i].usd))

async function load(target:number){
  if(busy.value||demo)return
  if(changes.value.length&&!window.confirm('¿Cambiar de año y descartar los cambios sin guardar?'))return
  busy.value=true
  message.value=''
  failed.value=false
  try{
    const rows=await $fetch<RatePeriod[]>(endpoint,{query:{year:target},headers,retry:0})
    values.value=Object.fromEntries(rows.map(p=>[p.start,p.usd??'']))
    periods.value=rows
    year.value=target
  }catch(e:any){
    failed.value=true
    message.value=e.data?.message||'No se pudieron cargar las tarifas.'
  }finally{busy.value=false}
}
onMounted(()=>load(year.value))
async function save(){
  if(busy.value||!changes.value.length)return
  busy.value=true
  message.value=''
  failed.value=false
  const rates=changes.value
  try{
    await $fetch(endpoint,{method:'POST',headers,body:{year:year.value,rates},retry:0})
    for(const row of rates)periods.value.find(p=>p.start===row.start)!.usd=row.usd
    message.value='Tarifas guardadas y disponibles en el portal.'
  }catch(e:any){
    failed.value=true
    message.value=e.data?.message||'No se pudieron guardar las tarifas.'
  }finally{busy.value=false}
}
</script>
<template>
<section>
  <div class="page-heading">
    <div>
      <p class="eyebrow">PORTAL DE HUÉSPEDES</p>
      <h1 tabindex="-1">Tarifas</h1>
      <p class="subtitle">Precio por noche en USD para toda la unidad. Dejá el campo vacío para quitar una tarifa.</p>
    </div>
    <div class="year">
      <button class="btn secondary" aria-label="Año anterior" :disabled="busy||demo||year<=1000" @click="load(year-1)"><ChevronLeft :size="18"/></button>
      <strong>{{year}}</strong>
      <button class="btn secondary" aria-label="Año siguiente" :disabled="busy||demo||year>=9999" @click="load(year+1)"><ChevronRight :size="18"/></button>
    </div>
  </div>
  <p v-if="demo">Iniciá sesión en el panel real para administrar los precios.</p>
  <form v-else @submit.prevent="save" @input="message='';failed=false">
    <p v-if="periods.length" class="hint">De diciembre a febrero, cargá de sábado a sábado (ingreso → salida). La noche de salida no se cobra. Si una semana cruza de mes, se carga una sola vez.</p>
    <div class="months">
      <section v-for="month in months.filter(m=>m.rows.length)" :key="month.name" class="panel" :class="{weekly:month.rows.length>1}">
        <h2>{{month.name}}</h2>
        <label v-for="p in month.rows" :key="p.start">
          <span>{{month.rows.length===1?'Todo el mes':range(p)}}</span>
          <span class="price">USD
            <input v-model="values[p.start]" type="number" inputmode="decimal" min="0.01" max="9999999.99" step="0.01" placeholder="—" :disabled="busy" :aria-label="month.name+' '+range(p)+' en USD'">
          </span>
        </label>
      </section>
    </div>
    <div class="save panel">
      <p role="status" :class="{failed}">{{busy?'Procesando…':changes.length&&!failed?'Cambios sin guardar':message}}</p>
      <button v-if="!periods.length&&failed" class="btn secondary" type="button" @click="load(year)">Reintentar</button>
      <button v-else class="btn primary" :disabled="busy||!changes.length">Guardar tarifas</button>
    </div>
  </form>
</section>
</template>
<style scoped>
.year,.save,label,.price{display:flex;align-items:center;gap:12px}
.year{font-size:21px}
.months{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px}
.months section,.save{padding:18px}
.hint{font-size:14px;line-height:1.5;margin-bottom:18px}
.weekly{border-top:3px solid #b98b43}
h2{font-size:19px;margin-bottom:14px;text-transform:capitalize}
label,.save{justify-content:space-between}
label{font-size:14px}
label+label{margin-top:9px}
.price{font-size:12px;color:#546b5e;gap:7px}
input{width:105px;min-width:0;padding:9px;border:1px solid var(--border);border-radius:7px;background:white;font-size:16px;text-align:right}
.save{position:sticky;bottom:10px;margin-top:18px;box-shadow:0 4px 20px #354f451a;flex-wrap:wrap;font-size:14px}
.failed{color:#a4362c}
@media(max-width:1240px){.months{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:680px){.months{grid-template-columns:1fr}.save{padding:12px}.save button{width:100%}}
@media(max-width:390px){label{flex-wrap:wrap}.months section{padding:12px}}
</style>
