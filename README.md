# Luxwave Express

Tienda virtual estática de tecnología para Panamá Oeste. El proyecto publica sus páginas HTML/CSS/JavaScript en Netlify y usa Supabase para autenticación, catálogo, pedidos, inventario y archivos.

## Estado de instalación

El esquema de Supabase y la función `luxwave-api` están en `supabase_setup/` y `supabase/`. Antes de usar el sitio, completa `js/supabase-config.js`, crea el proyecto con `supabase_setup/schema.sql`, despliega la Edge Function y crea tu primer usuario administrador. La base nueva no incluye productos, clientes ni pedidos; el catálogo se agrega desde el panel.

Consulta `supabase_setup/README-SUPABASE.md` para los pasos de configuración y publicación. La clave `service_role` se configura solo como secreto de Supabase Edge Functions; nunca se incluye en el frontend.

## Publicar en Netlify

- Build command: vacío (sitio estático, no requiere compilación).
- Publish directory: raíz de esta carpeta (`.`).
- Antes de publicar, cambia canonical, Open Graph, sitemap y manifest con `python tools/apply-head.py --site-url https://TU-SITIO.netlify.app/`.
- En Supabase Auth agrega el dominio de Netlify como Site URL y URL de redirección.

## Desarrollo local

Sirve esta carpeta con un servidor HTTP local; no abras los HTML como `file://`, porque el módulo de Supabase requiere HTTP/HTTPS.
