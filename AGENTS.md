# Casa Sol

- Implementar las reglas de negocio, permisos de aplicación, validaciones autoritativas y flujos nuevos en Nuxt Nitro, dentro de server/. Los formularios pueden reutilizar validadores compartidos para dar respuesta inmediata.
- Usar Supabase únicamente para persistencia y almacenamiento. Las migraciones nuevas se limitan a esquema, índices, permisos, integridad referencial y traspasos de datos. No agregar funciones SQL, RPC de negocio, triggers, Edge Functions ni políticas con reglas de negocio.
- Mantener claves privadas y datos sensibles fuera del cliente y de las respuestas generales. Probar los permisos y las escrituras concurrentes en Nitro.
- Las migraciones se aplican manualmente. No usar el navegador para administrar la base.
