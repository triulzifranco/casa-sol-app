import {test} from 'node:test'
import assert from 'node:assert/strict'
import {summarize} from '../shared/receipts.ts'

test('Las cajas separan cuentas y monedas y mantienen los centavos',()=>{
  const rows=[
    {account:'Mercado Pago',currency:'ARS',amount:140000},
    {account:'Mercado Pago',currency:'ARS',amount:-30000},
    {account:'Efectivo',currency:'ARS',amount:-500},
    {account:'Efectivo',currency:'USD',amount:0.1},
    {account:'Efectivo',currency:'USD',amount:0.2},
    {account:'',currency:'ARS',amount:100}
  ]
  assert.deepEqual(summarize(rows,'Mercado Pago','ARS'),{income:140000,expense:30000,balance:110000})
  assert.equal(summarize(rows,'Efectivo','ARS').balance,-500)
  assert.equal(summarize(rows,'Efectivo','USD').balance,0.3)
})
