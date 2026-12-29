<script setup lang="ts">
import {ChevronLeft,ChevronRight,X,Images} from 'lucide-vue-next'
const props=defineProps<{photos:string[]}>()
const viewer=ref<HTMLDialogElement>()
const current=ref(0)
function open(i:number){current.value=i;viewer.value?.showModal()}
function move(d:number){current.value=(current.value+d+props.photos.length)%props.photos.length}
let start=0
function swipe(e:TouchEvent){
  const dx=e.changedTouches[0].clientX-start
  if(Math.abs(dx)>55) move(dx<0?1:-1)
}
</script>
<template>
<section aria-label="Fotos de Casa Sol">
  <div class="mosaic" :class="'count-'+Math.min(photos.length,5)">
    <button v-for="(id,i) in photos.slice(0,5)" :key="id" @click="open(i)">
      <img :src="'/api/gallery/'+id" loading="lazy" :alt="'Ampliar foto '+(i+1)+' de Casa Sol'">
    </button>
  </div>
  <button class="all" @click="open(0)"><Images :size="17"/> Ver {{photos.length===1?'foto':'las '+photos.length+' fotos'}}</button>
  <dialog ref="viewer" aria-label="Galería de Casa Sol" @keydown.left="move(-1)" @keydown.right="move(1)"
    @touchstart="start=$event.touches[0].clientX" @touchend="swipe">
    <button class="close" aria-label="Cerrar" @click="viewer?.close()"><X/></button>
    <img :src="'/api/gallery/'+photos[current]" :alt="'Casa Sol, foto '+(current+1)">
    <div v-if="photos.length>1" class="controls">
      <button aria-label="Anterior" @click="move(-1)"><ChevronLeft/></button>
      <span aria-live="polite">{{current+1}} / {{photos.length}}</span>
      <button aria-label="Siguiente" @click="move(1)"><ChevronRight/></button>
    </div>
  </dialog>
</section>
</template>
<style scoped>
section{position:relative;margin-bottom:clamp(42px,6vw,86px)}
.mosaic{display:grid;grid-template-columns:2fr 1fr 1fr;grid-template-rows:1fr 1fr;gap:8px;height:clamp(310px,38vw,510px);border-radius:8px;overflow:hidden}
button{border:none;padding:0;min-width:0;min-height:0;background:transparent;color:inherit;cursor:pointer}
.mosaic button{overflow:hidden}
.mosaic button:first-child{grid-row:span 2}
.count-1,.count-2,.count-3{grid-template-columns:2fr 1fr}
.count-1 button,.count-4 button:nth-child(2){grid-column:span 2}
.count-2 button{grid-row:span 2}
img{display:block;width:100%;height:100%;object-fit:cover}
.all,.controls,dialog button{display:flex;align-items:center;justify-content:center;gap:10px}
.all{position:absolute;right:14px;bottom:14px;padding:12px 16px;background:#fffdf7;color:#365348;border-radius:5px;box-shadow:0 2px 15px #0002;font-weight:600}
dialog{background:#14231f;color:white;margin:auto;border:none;width:100%;height:100dvh;max-width:none;max-height:none;padding:52px 12px 66px}
dialog img{object-fit:contain}
dialog button{width:48px;height:48px}
.close{position:absolute;right:8px;top:3px}
.controls{margin-top:6px;gap:22px}
@media(max-width:700px){.mosaic{display:block;height:300px}.mosaic button{display:none}.mosaic button:first-child{display:block;width:100%;height:100%}}
</style>
