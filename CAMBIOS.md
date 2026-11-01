# Cambios recientes: conexión preparada para Supabase

- Quitada la lectura pública CSV y la escritura vía Apps Script de las páginas.
- Catálogo, edición de productos e imágenes conectados a PostgreSQL y Storage de Supabase.
- Añadido Auth para registro/inicio de sesión por correo, perfil, recuperación/cambio de contraseña y roles administradores.
- Añadida Edge Function para pedidos, seguimiento, comprobantes privados, gestión de pedidos/usuarios y configuración de checkout.
- Añadido checkout SQL transaccional: recalcula el total con los precios actuales, bloquea productos al reservar stock, y devuelve el stock una sola vez al cancelar.
- Añadidas reglas RLS, límites básicos para acciones públicas y configuración Netlify sin build.
- Catálogo nuevo vacío. El primer admin se asigna manualmente desde SQL; ningún registro público puede autoasignarse permisos.
- Falta ingresar URL/clave publicable, ejecutar el esquema, desplegar Edge Function y configurar el dominio final de Netlify. La guía está en `supabase_setup/README-SUPABASE.md`.

No se ha conectado a una instancia real ni desplegado en Netlify porque aún no se han proporcionado credenciales del proyecto. No ejecutar el SQL en una base con datos: este esquema se diseñó para un proyecto Supabase nuevo y vacío.
