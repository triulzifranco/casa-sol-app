<script setup lang="ts">
import {Trash2} from 'lucide-vue-next'
import type {Payment,Expense,Reservation} from '~/composables/useRental'
import {destinations, summarize} from '~/shared/receipts'

const props=defineProps<{
  busy:boolean,payments:Payment[],expenses:Expense[],reservations:Reservation[],
  nameOf:(r:Reservation)=>string,money:(n:number,c:string)=>string,
  simpleDate:(date:string)=>string
}>()
const emit=defineEmits<{remove:[table:'payments'|'expenses',id:string]}>()
const filter=ref('')
const movements=computed(()=>{
  const bookings=new Map(props.reservations.map(r=>[r.id,r]))
  return [
    ...props.payments.map(p=>{
      const r=bookings.get(p.reservation_id)!
      const currency=p.received_currency||r.currency
      const account=p.method==='Efectivo'?'Efectivo':
        currency==='ARS' && ['Mercado Pago','Transferencia a Mercado Pago'].includes(p.method)?'Mercado Pago':''
      return {table:'payments' as const,id:p.id,date:p.date,account,currency,
        amount:Number(p.received_amount??p.amount),title:props.nameOf(r),
        detail:p.method+(currency!==r.currency?' · Aplicado '+props.money(p.amount,r.currency):''),notes:p.notes}
    }),
    ...props.expenses.map(e=>({table:'expenses' as const,id:e.id,date:e.date,
      account:e.cash_account||'',currency:e.currency,amount:-Number(e.amount),
      title:e.description,detail:e.category,notes:e.notes}))
  ].sort((a,b)=>b.date.localeCompare(a.date))
})
const boxes=computed(()=>destinations.map(d=>{
  const account=d.method==='Efectivo'?'Efectivo':'Mercado Pago'
  return {account,currency:d.currency,...summarize(movements.value,account,d.currency)}
}))
const visible=computed(()=>movements.value.filter(m=>!filter.value ||
  (m.account?m.account+m.currency:'unknown')===filter.value))
</script>
<template>
  <div class="metrics financial-metrics">
    <div class="metric" v-for="b in boxes" :key="b.account+b.currency">
      <span>{{b.account}} · {{b.currency}}</span>
      <strong class="money" :class="{out:b.balance<0}">{{money(b.balance,b.currency)}}</strong>
      <small>Ingresos {{money(b.income,b.currency)}}</small>
      <small>Gastos {{money(b.expense,b.currency)}}</small>
    </div>
  </div>
  <p v-if="movements.some(m=>!m.account)" class="inline-note">Los movimientos anteriores sin caja se muestran en el listado y quedan fuera de los saldos por caja.</p>
  <div class="panel finance-table">
    <div class="panel-head"><h2>Movimientos</h2>
      <select v-model="filter" aria-label="Filtrar por caja">
        <option value="">Todas las cajas</option>
        <option v-for="b in boxes" :key="b.account+b.currency" :value="b.account+b.currency">{{b.account}} · {{b.currency}}</option>
        <option value="unknown">Sin caja</option>
      </select>
    </div>
    <div class="table-scroll mobile-list"><table>
      <thead><tr><th>Fecha</th><th>Concepto</th><th>Caja</th><th>Observaciones</th><th>Importe</th><th></th></tr></thead>
      <tbody>
        <tr v-for="m in visible" :key="m.table+m.id">
          <td data-label="Fecha">{{simpleDate(m.date)}}</td><td data-label="Concepto">{{m.title}}<small>{{m.detail}}</small></td>
          <td data-label="Caja">{{m.account||'Sin caja'}} · {{m.currency}}</td><td data-label="Observaciones" class="notes">{{m.notes||'—'}}</td>
          <td data-label="Importe" :class="m.amount<0?'out':'income'">{{m.amount>0?'+':''}}{{money(m.amount,m.currency)}}</td>
          <td data-label=""><ConfirmAction question="¿Eliminar el movimiento y recalcular el saldo?" class="icon-button" label="Eliminar movimiento" :disabled="busy" @accept="emit('remove',m.table,m.id)"><Trash2 :size="17"/></ConfirmAction></td>
        </tr>
        <tr v-if="!visible.length"><td colspan="6" class="empty">No hay movimientos en esta selección.</td></tr>
      </tbody>
    </table></div>
  </div>
</template>
<style scoped>
.income{color:#18664e}.out{color:#ac4236}.notes{white-space:normal;overflow-wrap:anywhere;min-width:130px;max-width:270px}
.panel-head{flex-wrap:wrap;gap:10px}.panel-head select{width:auto}.metric small{display:block}
.panel-head select{font:inherit;font-size:14px;color:inherit;border:1px solid var(--border);border-radius:8px;padding:8px}
.metric strong.money{overflow-wrap:anywhere}
@media(max-width:600px){.metrics.financial-metrics{grid-template-columns:1fr}}
</style>
