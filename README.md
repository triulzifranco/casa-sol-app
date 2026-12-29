# Casa Sol - Valeria del Mar

Primera versión de administración de alquileres temporarios. Nuxt 3, TypeScript, Supabase/PostgreSQL y despliegue previsto en Netlify. El sitio privado de demostración utiliza un conjunto de datos ficticios en memoria; al recargar se restablece y no acepta fotos de documentos.

## Desarrollo
Requisito: Node.js 24 LTS (la versión indicada en `.nvmrc`) y npm.

```sh
npm ci
npm run dev
```
Para usar la demostración sin datos reales, definir NUXT_PUBLIC_DEMO=true. Por defecto el panel requiere sesión de Nitro.

## Administración desde Nitro

Las dos cuentas comparten las siete tablas. El navegador usa /api/auth y /api/admin. La cookie HttpOnly contiene un identificador aleatorio y vence a los siete días. PostgreSQL guarda su resumen SHA-256 y permite revocarlo. El cierre de sesión revoca la sesión actual. Ocho intentos fallidos bloquean el acceso a esa cuenta durante el resto de la ventana de 15 minutos.

## Migración de Casa Sol

1. La instancia existente ya tiene 001 y 002. Ejecutar 003_nitro.sql una vez desde el editor SQL de Supabase. Copia los UUID y hashes bcrypt de las dos cuentas confirmadas dentro de PostgreSQL. No vuelve a consultar auth.users durante el uso de la aplicación. En otra instancia, adaptar los dos UUID en 002 y 003 a las cuentas de origen antes de ejecutar las migraciones.
2. Configurar NUXT_SUPABASE_URL y NUXT_SUPABASE_SECRET_KEY en .env y en las variables de Functions de Netlify. El servidor también acepta la URL anterior NUXT_PUBLIC_SUPABASE_URL. La clave secreta nunca lleva prefijo PUBLIC. El cliente nuevo no usa NUXT_PUBLIC_SUPABASE_KEY.
3. Ejecutar npm run dev y probar ambas cuentas. Para Netlify usar npm run build y dist, como en netlify.toml. Se necesita la función de Nitro. Una exportación estática no incluye la API.
4. Antes del cambio definitivo, comprobar los dos accesos en el despliegue nuevo, lectura y edición compartidas, carga y lectura de documentos, y cierre de sesión. Ejecutar 004_nitro_only.sql con una sesión vigente. Esto corta el acceso de la versión anterior a tablas y archivos. Las cuentas antiguas de Supabase Auth quedan sin permisos sobre Casa Sol. No se borran las cuentas ni los archivos.
5. Para desactivar una cuenta propia, actualizar active en casa_sol.admins y eliminar sus sesiones de casa_sol.sessions dentro de la misma transacción. Los cambios de contraseña en Supabase Auth ya no afectan al panel.

## Prueba del backend en PowerShell

```powershell
$env:NITRO_PRESET = 'netlify'
npm run build
node --test tests/nitro.test.mjs
```

Las pruebas invocan la función compilada con un servicio simulado. No usan el proyecto de producción.

Mantener las tablas y los buckets privados. Nitro entrega las fotos publicadas y responde consultas de disponibilidad y precio sin exponer las reservas. Nunca publicar nombres, documentos o datos de contacto.

## Reglas
- Una sola tabla reservations con tipo BOOKING, OWNER_USE, MAINTENANCE, BLOCKED, y estado independiente. Intervalos [ingreso,salida), de forma que se admite salida e ingreso el mismo día. Pending ocupa disponibilidad hasta cancelación. La exclusión GiST de PostgreSQL evita solapamientos incluso ante concurrencia.
- Las reservas no se eliminan: se cancelan y liberan disponibilidad. Los pagos quedan registrados como movimientos, se pueden eliminar manualmente. El saldo deriva de pagos, incluso cancelaciones conservan historial. Los saldos de reserva se expresan en la moneda pactada.
- Los indicadores mensuales muestran ocupación confirmada/finalizada (no incluyen pendientes ni uso propio), reservas que se solapan con el mes, cobros por fecha de pago y saldo global no cancelado.
- Para los DNI, bucket guest-documents privado y enlaces firmados por 60 segundos. En demo se deshabilita carga.
- WhatsApp semiautomático abre un enlace con texto prearmado; exige teléfono internacional y envío manual.
- No se han activado todavía automatizaciones por WhatsApp, pagos online, integración de canales externos ni PWA offline.

## WhatsApp del portal

Aplicar manualmente `supabase/migrations/012_portal_contact.sql`. En Administración → Configuración → WhatsApp del portal guardar el número público con código de país. El enlace al final del portal permite consultas sin fechas. Las cotizaciones con disponibilidad y precio completo incluyen otro enlace con los datos de la estadía. Vaciar el número y guardar desactiva ambos enlaces en las próximas cargas. El visitante revisa y envía el mensaje desde WhatsApp. La consulta no crea una reserva.

## Tarifas y consultas

Aplicar manualmente `supabase/migrations/011_portal_rates.sql` antes de desplegar. En Administración → Tarifas elegir el año, ingresar el precio por noche en USD para la unidad completa y guardar. Vaciar un importe y guardar retira esa tarifa. Los cambios no modifican reservas existentes.

De marzo a noviembre rige un precio por mes. De diciembre a febrero el precio cambia cada sábado. La semana que cruza de año se puede editar desde ambos años y comparte un único importe. El primer tramo empieza el 1 de diciembre y el último termina con la salida del 1 de marzo.

La consulta supone una sola unidad. Nitro verifica las fechas contra todas las ocupaciones salvo las canceladas, suma las noches en centavos y omite el total si falta alguna tarifa. La fecha de salida no se cobra. Para probar con persistencia simulada, compilar para Netlify y ejecutar `node --test tests/rates.test.mjs`.
- La demostración no sustituye la validación de Supabase y Netlify con una cuenta real.

## Galería del portal

Aplicar manualmente supabase/migrations/010_gallery.sql antes de desplegar. Crea la lista ordenada y un bucket privado separado de los documentos. En Administración → Galería, seleccionar una o varias fotos. Las fotos quedan visibles públicamente de inmediato en /portal y /api/gallery. La primera es la portada. Al vaciar la lista reaparece la ilustración de la costa.

El navegador reduce cada imagen a un máximo de 1920 px por lado. Nitro valida y recodifica el JPEG sin conservar los metadatos. La descarga entrega la copia publicada. Conservar los originales aparte. La edición requiere sesión y está desactivada en demo.

Prueba local después de compilar para Netlify con almacenamiento simulado mediante node --test tests/gallery.test.mjs.

## Identidad de marca y portal
La identidad de Casa Sol se inspira en el sello proporcionado: verde salvia, marfil cálido, dorado arena y tipografía editorial. El portal público es la página de inicio (/). Los enlaces a /portal siguen funcionando. El enlace Ingreso del pie lleva a /admin.


## Subir a GitHub

1. Descomprimir el ZIP en una carpeta nueva (por ejemplo, `casa-sol`).
2. Crear un repositorio privado y vacío en GitHub, sin README inicial.
3. Desde la carpeta del proyecto ejecutar:

```sh
git init -b main
git add .
git commit -m "Initial commit - Casa Sol"
git remote add origin https://github.com/TU_USUARIO/casa-sol.git
git push -u origin main
```

El paquete contiene el código fuente y las migraciones SQL. No incluye credenciales,
`node_modules`, archivos compilados, metadatos de ChatGPT Sites ni el historial Git.
No subir el archivo `.env`. Usar las variables del panel de Netlify para el despliegue.

### Validaciones antes de producción
El login de Nitro, los permisos y el bucket privado todavía deben probarse contra
un proyecto Supabase real. No ingresar datos de huéspedes ni fotografías de DNI
hasta validar el acceso compartido, el bloqueo de terceros y el proceso de eliminación de documentación.
La consulta pública de fechas requiere el servidor configurado y no genera reservas.

## Cobros y cajas

Aplicar una vez `005_payment_receipts.sql` después de 004 y antes de desplegar el código nuevo. La función record_payment registra en una transacción el ingreso y, cuando corresponde, la nueva reserva y el huésped.

En Finanzas, cada caja empieza en cero y suma todos los movimientos registrados de la propiedad seleccionada. Los gastos restan de la caja elegida y pueden dejarla en negativo. Las señas y pagos se cuentan una sola vez. Si cambia la moneda, indicar el equivalente acordado en la moneda de la reserva. No se consulta una cotización externa. Los movimientos históricos sin caja identificable se listan como «Sin caja».

## Arquitectura para los cambios nuevos

Implementar la lógica de negocio y los controles de aplicación en el servidor Nitro. Supabase se usa para almacenar datos y archivos. Mantener las migraciones nuevas libres de procedimientos, funciones de negocio y triggers. Las migraciones históricas 001 a 005 tienen dependencias previas de autenticación, pagos y validaciones de reservas que siguen en uso.

## Check-in por WhatsApp o carga administrativa

La migración de almacenamiento es `supabase/migrations/009_checkin_storage.sql`. Requiere la versión 005. Los borradores 006, 007 y 008 fueron retirados. No ejecutarlos.

- Para una instalación con 001 a 005, ejecutar solo 009 y desplegar Nitro.
- Si ya se ejecutó algún borrador del 006 al 008, aplicar 009, desplegar la versión nueva y ejecutar una sola vez `supabase/legacy/import_checkins_after_009.sql` sin altas concurrentes durante el cambio. El script traspasa los datos anteriores, conserva la tabla privada como respaldo y retira las funciones y el trigger de check-in. No utilizar este script si no existe la tabla anterior. Evitar usar el servidor anterior con los nuevos campos cargados porque su consulta de reservas pide todas las columnas.

En la reserva, elegir Enviar check-in por WhatsApp o generar un enlace para copiar. Si el huésped no completa el formulario, cualquier administrador puede usar Cargar huéspedes manualmente. Las dos vías usan los mismos campos de la reserva y requieren nombre, apellido y DNI de 7 u 8 dígitos por persona. No requieren fotos. La cantidad incluye al titular.

Nitro genera y comprueba los enlaces, valida la reserva y la nómina, y controla el vencimiento a los siete días o al inicio del día de salida en Argentina. El enlace es privado y no acredita identidad. Generar otro anula el anterior. Los cambios de titular, propiedad, fechas, tipo o cantidad y las cancelaciones o finalizaciones invalidan enlaces activos.

Una vez completado el registro, el enlace vigente solo confirma la recepción. El huésped nunca recibe la nómina. Solo un administrador puede corregirla. La escritura condicional evita sobrescribir un envío concurrente. El origen de la primera carga se conserva tras las ediciones y el check-in no cambia el estado de la reserva. Si el cupo cambia, revisar los datos desde la ficha. El vencimiento del enlace no elimina los datos recibidos.
