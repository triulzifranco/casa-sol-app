<script setup lang="ts">
import type {Occupant} from '~/shared/checkin'
defineProps<{people:Occupant[],sending:boolean,requiredCount?:number}>()
const emit=defineEmits<{remove:[index:number]}>()
</script>
<template>
  <fieldset v-for="(p,i) in people" :key="i" :disabled="sending">
    <legend>Huésped {{i+1}} de {{people.length}}</legend>
    <label>Nombre<input v-model="p.firstName" required maxlength="100" autocapitalize="words"></label>
    <label>Apellido<input v-model="p.lastName" required maxlength="100" autocapitalize="words"></label>
    <label>Número de DNI<input v-model="p.dni" required type="text" inputmode="numeric" maxlength="12" placeholder="7 u 8 dígitos"></label>
    <button v-if="requiredCount!==undefined&&people.length>requiredCount" type="button" class="btn danger" @click="emit('remove',i)">Quitar de esta estadía</button>
  </fieldset>
</template>
<style scoped>
fieldset{min-width:0;background:var(--surface);padding:18px;border:1px solid var(--border);border-radius:16px;margin:0;display:grid;gap:14px}
legend{background:var(--sidebar);color:white;padding:6px 12px;border-radius:16px;font-size:14px}
.form input{min-height:48px;font-size:16px}
</style>
