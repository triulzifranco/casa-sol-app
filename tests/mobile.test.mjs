import {createSSRApp,ref,reactive,computed,watch,onMounted} from 'vue'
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
Object.assign(globalThis,{ref,reactive,computed,watch,onMounted,useRoute:()=>route,useRouter:()=>({}),useHead:()=>{},useRuntimeConfig:()=>({public:{demo:true}})})
function bundle(source,name){
 buildSync({stdin:{contents:source,loader:'ts',resolveDir:process.cwd()},alias:{'~':process.cwd()},format:'esm',platform:'node',bundle:true,external:['vue','lucide-vue-next'],outfile:dir+'/'+name+'.mjs'})
}
bundle(readFileSync('composables/useRental.ts','utf8'),'rental')
globalThis.useRental=(await load('rental')).useRental
const components={}
for(const name of ['AdminDashboard','ReceiptFields','ConfirmAction','CashFlow']){
 const {descriptor}=parse(readFileSync('components/'+name+'.vue','utf8'))
 bundle(compileScript(descriptor,{id:name,inlineTemplate:true}).content,name)
 components[name]=(await load(name)).default
}
for(const [path,expected] of Object.entries({'':'Calendario de reservas','/reservas':'Buscar huésped','/reservas/nueva/2027-02-05':'2027-02-05','/reservas/r2':'Detalle de estadía','/reservas/r2/editar':'Editar registro','/huespedes':'Contactos'.toUpperCase(),'/huespedes/nuevo':'Nuevo huésped','/huespedes/g1':'Ficha del huésped','/huespedes/g1/editar':'Editar huésped','/finanzas':'Movimientos','/finanzas/cobro/r2':'Caja de ingreso','/finanzas/gasto':'Caja de salida','/configuracion':'Propiedades','/configuracion/p1/editar':'Casa Sol','/configuracion/nueva':'Ubicación','/reservas/incorrecta':'Registro no encontrado'})){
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
 console.log(route.path,'OK')
}
