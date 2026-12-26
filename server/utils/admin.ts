import {createClient} from '@supabase/supabase-js'
import {createHash,randomBytes} from 'node:crypto'
import type {H3Event} from 'h3'

export function database(event:H3Event) {
  const config=useRuntimeConfig(event)
  const url=config.supabaseUrl || config.public.supabaseUrl
  if (!url || !config.supabaseSecretKey || String(config.public.demo)==='true')
    throw createError({statusCode:503,message:'Falta configurar el servidor de Casa Sol.'})
  return createClient(String(url),String(config.supabaseSecretKey),{
    auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}
  })
}

const cookie='casa_sol_session'
const digest=(token:string)=>createHash('sha256').update(token).digest('hex')
const options={path:'/',httpOnly:true,sameSite:'lax' as const,secure:!import.meta.dev}
export function dbError(error:{code?:string}) {
  const overlap=error.code==='23P01'
  throw createError({statusCode:overlap?409:500,message:overlap?
    'Las fechas se superponen con otra reserva activa.':'No se pudo completar la operación.'})
}

export async function session(event:H3Event) {
  const token=getCookie(event,cookie)
  if(!token || !/^[a-f0-9]{64}$/.test(token)) return null
  const {data,error}=await database(event).rpc('admin_session',{p_digest:digest(token)})
  if(error) dbError(error)
  return data as {id:string,email:string}|null
}

export async function signIn(event:H3Event) {
  const credentials=await readBody(event)
  const email=credentials?.email, password=credentials?.password
  const invalid=()=>createError({statusCode:401,message:'Correo o contraseña incorrectos, o demasiados intentos.'})
  if(typeof email!=='string'||!email.trim()||email.length>254||typeof password!=='string'||
    !password||Buffer.byteLength(password)>72) throw invalid()
  const token=randomBytes(32).toString('hex')
  const {data,error}=await database(event).rpc('admin_login',{
    p_email:email.trim(),p_password:password,p_digest:digest(token)
  })
  if(error) dbError(error)
  if(!data?.id) throw invalid()
  setCookie(event,cookie,token,{...options,maxAge:7*86400})
  return data
}

export async function signOut(event:H3Event) {
  const token=getCookie(event,cookie)
  if(token) {
    const {error}=await database(event).rpc('admin_logout',{p_digest:digest(token)})
    if(error) dbError(error)
  }
  deleteCookie(event,cookie,options)
  return {ok:true}
}

export async function requireAdmin(event:H3Event) {
  const admin=await session(event)
  if(!admin?.id) throw createError({statusCode:401,message:'Iniciá sesión para continuar.'})
  return admin
}
