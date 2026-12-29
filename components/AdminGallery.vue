<script setup lang="ts">
import {ArrowUp,ArrowDown,Download,ImagePlus,RefreshCw,Trash2} from 'lucide-vue-next'
const demo=String(useRuntimeConfig().public.demo)==='true'
type Gallery={photos:string[],revision:string,warning?:string}
const gallery=ref<Gallery>()
const picker=ref<HTMLInputElement>()
const replacing=ref('')
const progress=ref(''),message=ref('')
const endpoint='/api/admin/gallery'
const headers={'x-casa-sol':'1'}
async function refresh(){
  try{gallery.value=await $fetch<Gallery>(endpoint,{headers})}
  catch(e:any){
    gallery.value=undefined
    message.value=e.statusCode===401?'Tu sesión venció. Volvé a iniciar sesión.':
      e.data?.message||'No se pudo cargar la galería. Revisá la conexión y volvé a intentar.'
  }
}
onMounted(()=>{if(!demo)refresh()})

async function compress(file:File){
  const img=new Image()
  img.src=URL.createObjectURL(file)
  try{
    await img.decode()
    const ratio=Math.min(1,1920/Math.max(img.naturalWidth,img.naturalHeight))
    const canvas=document.createElement('canvas')
    canvas.width=Math.max(1,Math.round(img.naturalWidth*ratio))
    canvas.height=Math.max(1,Math.round(img.naturalHeight*ratio))
    canvas.getContext('2d')!.drawImage(img,0,0,canvas.width,canvas.height)
    return await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(),'image/jpeg',.92))
  }finally{URL.revokeObjectURL(img.src)}
}
function choose(id=''){
  replacing.value=id
  picker.value!.multiple=!id
  picker.value!.click()
}
function upload(){
  const files=Array.from(picker.value!.files||[])
  picker.value!.value=''
  if(files.length) save(replacing.value?'replace':'add',replacing.value,files)
}
async function save(action:string,id:string,files:File[]=[]){
  if(progress.value||!gallery.value)return
  if(action==='delete'&&!window.confirm('¿Eliminar esta foto del portal?'))return
  message.value=''
  let done=0
  try{
    do{
      progress.value=files.length?'Subiendo '+(done+1)+' de '+files.length+'…':'Guardando…'
      const body=files.length?await compress(files[done]):undefined
      const result:Gallery=await $fetch<Gallery>(endpoint,{method:'POST',body,retry:0,
        headers:{...headers,'x-action':action,'x-photo':id,'x-revision':gallery.value.revision,
          ...(body?{'content-type':'image/jpeg'}:{})}})
      gallery.value=result
      message.value=result.warning||''
      done++
    }while(done<files.length)
  }catch(e:any){
    message.value=(done?'Se guardaron '+done+' fotos. ':'')+(e.data?.message||'No se pudo guardar. Revisá el archivo y volvé a intentar.')
    await refresh()
  }finally{progress.value=''}
}
</script>
<template>
<section>
  <div class="page-heading">
    <div><p class="eyebrow">PORTAL DE HUÉSPEDES</p><h1 tabindex="-1">Galería</h1>
      <p class="subtitle">Subí solo fotos de la unidad 5. Evitá mostrar espacios comunes, incluso por las ventanas.</p>
      <p class="subtitle">Las fotos se publican al subirlas. La primera es la portada.</p>
    </div>
    <input ref="picker" hidden type="file" accept="image/jpeg,image/png,image/webp" @change="upload">
    <button class="btn primary" :disabled="!gallery||!!progress" @click="choose()"><ImagePlus :size="18"/> Subir fotos</button>
  </div>
  <p v-if="demo" class="inline-note">La galería requiere una sesión de administración.</p>
  <p role="status">{{progress||message}}</p>
  <button v-if="message&&!gallery" class="btn secondary" @click="message='';refresh()">Reintentar</button>
  <template v-if="gallery">
    <p v-if="!gallery.photos.length" class="inline-note">Todavía no hay fotos. Elegí una o varias imágenes JPG, PNG o WebP.</p>
    <div class="photos">
      <article v-for="(id,i) in gallery.photos" :key="id" class="panel">
        <img :src="'/api/gallery/'+id" :alt="'Foto '+(i+1)" loading="lazy">
        <span>{{i?i+1:'Portada'}}</span>
        <div class="tools">
          <button title="Subir posición" :disabled="!i||!!progress" @click="save('up',id)"><ArrowUp/></button>
          <button title="Bajar posición" :disabled="i===gallery.photos.length-1||!!progress" @click="save('down',id)"><ArrowDown/></button>
          <button title="Reemplazar" :disabled="!!progress" @click="choose(id)"><RefreshCw/></button>
          <a title="Descargar" :href="'/api/gallery/'+id" :download="'casa-sol-'+(i+1)+'.jpg'"><Download/></a>
          <button title="Eliminar" :disabled="!!progress" @click="save('delete',id)"><Trash2/></button>
        </div>
      </article>
    </div>
  </template>
</section>
</template>
<style scoped>
.photos{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,245px),1fr));gap:18px;margin-top:18px}
article.panel{position:relative;overflow:hidden;padding:0}
img{display:block;width:100%;aspect-ratio:4/3;object-fit:cover}
span{position:absolute;top:12px;left:12px;background:#213d37df;color:white;border-radius:20px;padding:5px 11px;font-size:13px}
.tools{display:flex;justify-content:space-evenly;padding:6px 0}
.tools>*{display:grid;place-items:center;width:44px;height:44px;background:none;border:none;color:#375c51;border-radius:12px}
.tools>*:hover{background:#eef3ef}
.tools>:last-child{color:#aa4640}
.tools :deep(svg){width:19px}
button:disabled{opacity:.35;cursor:default}
input[hidden]{display:none}
</style>
