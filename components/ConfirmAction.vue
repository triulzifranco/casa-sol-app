<script setup lang="ts">
defineOptions({inheritAttrs:false})
defineProps<{question:string,label:string,disabled:boolean}>()
const emit=defineEmits<{accept:[]}>()
const asking=ref(false)
</script>
<template>
  <button v-if="!asking" v-bind="$attrs" type="button" :disabled="disabled" :aria-label="label" @click="asking=true"><slot/></button>
  <div v-else class="confirm-inline" @keydown.esc="asking=false">
    <strong>{{question}}</strong>
    <button type="button" class="btn secondary" @click="asking=false">Volver</button>
    <button type="button" class="btn danger" :disabled="disabled" @click="asking=false;emit('accept')">Confirmar</button>
  </div>
</template>
