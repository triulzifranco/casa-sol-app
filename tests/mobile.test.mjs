import {createRenderer,nextTick,createSSRApp,ref,reactive,computed,watch,onBeforeUnmount,onMounted} from 'vue'
import {renderToString} from 'vue/server-renderer'
import {parse,compileScript} from 'vue/compiler-sfc'
import {readFileSync,mkdtempSync,rmSync} from 'node:fs'
import {buildSync} from 'esbuild'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
const dir=mkdtempSync('./.test-admin-')
process.on('exit',()=>rmSync(dir,{recursive:true,force:true}))
const load=name=>import(pathToFileURL(dir+'/'+name+'.mjs').href)
import {createMemoryHistory,createRouter} from 'vue-router'
const page=readFileSync('pages/admin/index.vue','utf8')
const adminPath=page.match(/path: '([^']+)'/)[1]
const router=createRouter({history:createMemoryHistory(),routes:[{path:adminPath,name:'admin',component:{}}]})
const route={path:'/admin'}
Object.assign(globalThis,{ref,reactive,computed,watch,onBeforeUnmount,onMounted,useRoute:()=>route,useRouter:()=>({}),useHead:()=>{},useRuntimeConfig:()=>({public:{demo:true}})})
function bundle(source,name){
 buildSync({stdin:{contents:source,loader:'ts',resolveDir:process.cwd()},alias:{'~':process.cwd()},format:'esm',platform:'node',bundle:true,external:['vue','lucide-vue-next'],outfile:dir+'/'+name+'.mjs'})
}
bundle(readFileSync('composables/useRental.ts','utf8'),'rental')
globalThis.useRental=(await load('rental')).useRental
const components={}
for(const name of ['AdminDashboard','AdminGallery','AdminContact','AdminRates','ReceiptFields','ConfirmAction','CashFlow','GuestCheckin','AdminCheckin','OccupantFields']){
 const {descriptor}=parse(readFileSync('components/'+name+'.vue','utf8'))
 bundle(compileScript(descriptor,{id:name,inlineTemplate:true}).content,name)
 components[name]=(await load(name)).default
}
for(const [path,expected] of Object.entries({'':'Calendario de reservas','/reservas':'Buscar huésped','/reservas/nueva/2027-02-05':'2027-02-05','/reservas/r2':'Detalle de estadía','/reservas/r2/huesped':'Huéspedes registrados','/reservas/r2/editar':'Editar registro','/reservas/r2/check-in':'Registro de huéspedes','/huespedes':'Contactos'.toUpperCase(),'/huespedes/nuevo':'Nuevo huésped','/huespedes/g1':'Ficha del huésped','/huespedes/g1/editar':'Editar huésped','/finanzas':'Movimientos','/finanzas/cobro/r2':'Caja de ingreso','/finanzas/gasto':'Caja de salida','/tarifas':'Tarifas','/galeria':'Subir fotos','/configuracion':'Propiedades','/configuracion/p1/editar':'Casa Sol','/configuracion/nueva':'Ubicación','/reservas/incorrecta':'Registro no encontrado'})){
 route.path='/admin'+path
 assert.equal(router.resolve(route.path).name,'admin')
 const app=createSSRApp(components.AdminDashboard)
 for(const [n,c] of Object.entries(components))app.component(n,c)
 app.component('NuxtLink',{render:()=>null})
 const html=await renderToString(app)
 assert.ok(html.includes(expected),path+': '+expected)
 assert.ok(!html.includes('role="dialog"'))
 assert.match(html,/aria-expanded="false" aria-controls="admin-menu" aria-label="Abrir menú"/)
 assert.match(html,/<nav[^>]*id="admin-menu"[^>]*display:none/)
 assert.ok(!html.includes('mobile-tabs'))
 if(path==='/reservas/r2')assert.ok(html.includes('Check-in de huéspedes'))
 console.log(route.path,'OK')
}

const example=Array.from({length:3},()=>({firstName:'',lastName:'',dni:''}))
for(const requiredCount of [undefined,3,2]){
 const html=await renderToString(createSSRApp(components.OccupantFields,{people:example,sending:false,requiredCount}))
 assert.equal(html.match(/<fieldset/g)?.length,3)
 assert.equal(html.match(/<input/g)?.length,9)
 assert.equal(html.match(/inputmode="numeric"/g)?.length,3)
 assert.equal(html.includes('Quitar de esta estadía'),requiredCount===2)
 assert.ok(!html.includes('type="file"'))
}

bundle(readFileSync('shared/checkin.ts','utf8'),'checkin')
const {checkinLabel}=await load('checkin')
const completed={submitted:'2026-12-26',count:2}
assert.equal(checkinLabel(undefined,2),'Check-in pendiente')
assert.equal(checkinLabel({...completed,completed_by:'GUEST'},2),'Check-in completado por el huésped')
assert.equal(checkinLabel({...completed,completed_by:'ADMIN'},2),'Check-in completado por administración')
assert.equal(checkinLabel(completed,2),'Check-in completado')
assert.equal(checkinLabel(completed,3),'Check-in a revisar')

// Montar la ficha sin navegador y comprobar que pide la nómina de la estadía elegida.
const makeNode=(text='')=>({text,children:[],addEventListener(){}})
const renderer=createRenderer({
  createElement:()=>makeNode(),createText:makeNode,createComment:()=>makeNode(),
  insert(node,parent){node.parent=parent;parent.children.push(node)},
  remove(node){node.parent.children=node.parent.children.filter(child=>child!==node)},
  setText(node,text){node.text=text},setElementText(node,text){node.text=text;node.children=[]},
  parentNode:node=>node.parent,nextSibling:()=>null,patchProp(){}
})
const textOf=node=>node.text+node.children.map(textOf).join(' ')
const requests=[]
globalThis.$fetch=async(path,{body})=>{
  requests.push({path,...body})
  return {submitted:'2026-12-26',completed_by:'ADMIN',count:2,occupants:[
    {firstName:'Ana',lastName:'Ejemplo',dni:'11111111'},
    {firstName:'Leo',lastName:'Prueba',dni:'22222222'}
  ]}
}
const root=makeNode()
const profile=renderer.createApp(components.GuestCheckin,{profile:true,demo:false,reservation:{id:'r2',people:2,status:'CONFIRMED'}})
profile.mount(root)
await nextTick()
await nextTick()
assert.deepEqual(requests,[{path:'/api/admin/checkin',id:'r2',action:'details'}])
for(const value of ['Ana Ejemplo','11111111','Leo Prueba','22222222','Editar datos de huéspedes']){
  assert.ok(textOf(root).includes(value),value)
}
profile.unmount()

// Las filas semanales muestran ingreso y salida. Las mensuales tienen un único campo.
globalThis.useRuntimeConfig=()=>({public:{demo:false}})
globalThis.$fetch=async(path,{query})=>{
  assert.equal(path,'/api/admin/rates')
  const y=query.year
  return [
    {start:y+'-01-02',end:y+'-01-08',usd:100},
    {start:y+'-01-09',end:y+'-01-15',usd:null},
    {start:y+'-03-01',end:y+'-03-31',usd:75}
  ]
}
const priceRoot=makeNode()
const ratesApp=renderer.createApp(components.AdminRates)
ratesApp.mount(priceRoot)
await nextTick()
await nextTick()
assert.match(textOf(priceRoot),/02\/01 → 09\/01/)
assert.match(textOf(priceRoot),/Todo el mes/)
ratesApp.unmount()
