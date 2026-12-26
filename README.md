# Casa Sol - Valeria del Mar

Primera versión de administración de alquileres temporarios. Nuxt 3, TypeScript, Supabase/PostgreSQL y despliegue previsto en Netlify. El sitio privado de demostración utiliza un conjunto de datos ficticios en memoria; al recargar se restablece y no acepta fotos de documentos.

## Desarrollo
Requisito: Node.js 24 LTS (la versión indicada en `.nvmrc`) y npm.

```sh
npm ci
npm run dev
```
Sin variables de Supabase se activa el modo demostración.

## Activar datos reales
1. Crear un proyecto privado en Supabase. Aplicar `supabase/migrations/001_initial.sql` en una base nueva a través de SQL Editor/supabase CLI.
2. Desactivar el registro público en Authentication y crear manualmente un usuario administrador; habilitar MFA según corresponda. No compartir credenciales.
3. Copiar `.env.example` a `.env`. Completar la URL del proyecto y la **publishable key** (no usar service_role ni claves secretas). Las reglas Row Level Security limitan el acceso al propietario autenticado. Probar las políticas con dos usuarios antes de cargar datos personales.
4. Ejecutar `npm run dev` e iniciar sesión. Crear la primera propiedad en Configuración.
5. Para Netlify, importar el repositorio y configurar las dos variables de entorno en el panel de Netlify. El archivo `netlify.toml` fija Node 24 y compila el sitio estático con `npm run generate`, publicando `.output/public`. Como esta versión usa Supabase desde el navegador y no tiene endpoints Nitro propios, no necesita un servidor Node dedicado. La URL y la publishable key se incorporan durante la compilación; volver a desplegar cuando cambien. Comprobar navegación, login y acceso a datos en la URL desplegada. Si luego agregás endpoints Nitro, habrá que adaptar la configuración de hosting.
6. Validar políticas de archivos, backups y borrado antes de almacenar DNI reales; informar al huésped sobre finalidad, plazo de conservación y derechos, y almacenar solamente documentación necesaria.
   
No exponer las tablas ni el bucket a visitantes anónimos. La ruta /portal expresa una etapa futura; no permite consultar ni modificar información. Se recomienda un endpoint independiente que entregue solamente intervalos ocupados y tokens de check-in de un solo uso con vencimiento. Nunca publicar nombres, documentos o datos de contacto.

## Reglas
- Una sola tabla reservations con tipo BOOKING, OWNER_USE, MAINTENANCE, BLOCKED, y estado independiente. Intervalos [ingreso,salida), de forma que se admite salida e ingreso el mismo día. Pending ocupa disponibilidad hasta cancelación. La exclusión GiST de PostgreSQL evita solapamientos incluso ante concurrencia.
- Las reservas no se eliminan: se cancelan y liberan disponibilidad. Los pagos quedan registrados como movimientos, se pueden eliminar manualmente. El saldo deriva de pagos, incluso cancelaciones conservan historial. Importes separados ARS/USD, sin conversión.
- Los indicadores mensuales muestran ocupación confirmada/finalizada (no incluyen pendientes ni uso propio), reservas que se solapan con el mes, cobros por fecha de pago y saldo global no cancelado.
- Para los DNI, bucket guest-documents privado y enlaces firmados por 60 segundos. En demo se deshabilita carga.
- WhatsApp semiautomático abre un enlace con texto prearmado; exige teléfono internacional y envío manual.
- No se han activado todavía automatizaciones por WhatsApp, pagos online, integración de canales externos, tarifas estacionales, fotos públicas, PWA offline ni check-in público.
- La demostración no sustituye la validación de Supabase y Netlify con una cuenta real.

## Identidad de marca y portal
La identidad de Casa Sol se inspira en el sello proporcionado: verde salvia, marfil cálido, dorado arena y tipografía editorial. La ruta /portal es una vista previa privada del futuro portal de huéspedes, accesible desde el panel. El formulario de fechas es una maqueta interactiva y no consulta la disponibilidad ni registra solicitudes. Se usará fotografía real del departamento cuando el propietario la proporcione.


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

El paquete contiene el código fuente y la migración SQL. No incluye credenciales,
`node_modules`, archivos compilados, metadatos de ChatGPT Sites ni el historial Git.
No subir el archivo `.env`. Usar las variables del panel de Netlify para el despliegue.

### Validaciones antes de producción
La autenticación, las políticas RLS y el bucket privado todavía deben probarse contra
un proyecto Supabase real. No ingresar datos de huéspedes ni fotografías de DNI
hasta validar el aislamiento por usuario y el proceso de eliminación de documentación.
La vista `/portal` no consulta disponibilidad real ni recibe solicitudes.
