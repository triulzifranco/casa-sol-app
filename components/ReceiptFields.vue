<script setup lang="ts">
import {destinations} from '~/shared/receipts'
const props=defineProps<{form:any,agreed:string,due:number,money:(n:number,c:string)=>string}>()
const destination=computed(()=>destinations[props.form.box])
const mixed=computed(()=>destination.value.currency!==props.agreed)
const remaining=computed(()=>Math.round((props.due-Number((mixed.value?props.form.credit:props.form.received)||0))*100)/100)
</script>
<template>
  <div class="receipt">
    <div class="two">
      <label>Caja de ingreso<select v-model="form.box" @change="form.credit='';form.received=''">
        <option v-for="(d,i) in destinations" :key="i" :value="i">{{d.method}} · {{d.currency}}</option>
      </select></label>
      <label>Recibido ({{destination.currency}})<input v-model.number="form.received" type="number" required min="0.01" step="0.01" placeholder="0,00"></label>
    </div>
    <div class="two">
      <label>Fecha del cobro<input v-model="form.paymentDate" type="date" required></label>
      <label v-if="mixed">Equivalente en {{agreed}}<input v-model.number="form.credit" type="number" step="0.01" min="0.01" :max="due" required placeholder="A descontar del saldo"></label>
    </div>
    <label>Observaciones del cobro<input v-model="form.paymentNotes" placeholder="Seña, referencia de transferencia…"></label>
    <strong v-if="remaining<0" class="error">El pago supera el saldo.</strong>
    <strong v-else>Saldo pendiente · {{money(remaining,agreed)}}</strong>
  </div>
</template>
<style scoped>
.receipt{display:grid;gap:13px;background:#f2f6f3;border-radius:12px;padding:14px;min-width:0}
.receipt strong{font-size:14px}.receipt select{min-width:0;width:100%}
.receipt label{min-width:0}
.receipt .two:first-child{grid-template-columns:minmax(0,1.8fr) minmax(0,1fr)}
@media(max-width:600px){.receipt .two,.receipt .two:first-child{grid-template-columns:minmax(0,1fr)}}
</style>
