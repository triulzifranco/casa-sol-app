// node --env-file=.env scripts/check-005.mjs
// Solo lectura. No ejecuta la función de cobro ni consulta filas.
const env = process.env
const url = env.NUXT_SUPABASE_URL || env.NUXT_PUBLIC_SUPABASE_URL
const key = env.NUXT_SUPABASE_SECRET_KEY
if (!key || !url || new URL(url).origin !== 'https://izvuiishfpwemjfpnpbs.supabase.co') {
  throw new Error('Verificá el proyecto de Casa Sol y la clave del servidor en .env')
}
try {
  const headers = { apikey: key, Accept: 'application/openapi+json' }
  if (key.startsWith('eyJ')) headers.Authorization = 'Bearer ' + key
  const response = await fetch(new URL('/rest/v1/', url), {
    headers, redirect: 'error', signal: AbortSignal.timeout(12000)
  })
  if (!response.ok) throw new Error('HTTP ' + response.status)
  const {definitions, paths} = await response.json()
  if (!definitions?.payments?.properties?.id || !definitions?.expenses?.properties?.id ||
      !paths?.['/rpc/admin_session']) throw new Error('Catálogo incompleto o sin acceso de servidor')
  const checks = ['payments.received_amount','payments.received_currency','expenses.cash_account','expenses.notes']
  const missing = checks.filter(name => {
    const [table,column] = name.split('.')
    return !definitions[table].properties[column]
  })
  if (!paths['/rpc/record_payment']?.post) missing.push('record_payment')
  if (missing.length) {
    console.error('Faltan en la API de producción:', missing.join(', '))
    process.exitCode = 1
  } else console.log('005: las cuatro columnas y la función de cobro están disponibles.')
} catch (error) {
  console.error('No se pudo verificar la 005:', error.cause?.code || error.message)
  process.exitCode = 2
}
