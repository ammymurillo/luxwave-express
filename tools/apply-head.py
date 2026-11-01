#!/usr/bin/env python3
"""
Luxwave Express · aplica en TODAS las páginas el bloque <head> de SEO y seguridad
y regenera sitemap.xml, robots.txt y site.webmanifest.

Uso (desde la carpeta del proyecto):
    python3 tools/apply-head.py                       # usa la URL guardada
    python3 tools/apply-head.py --site-url https://tudominio.com/   # cambia la URL del sitio

Es idempotente: se puede ejecutar cuantas veces quieras. El bloque queda entre
<!-- lux:head:start --> y <!-- lux:head:end -->; no lo edites a mano (edita este script).
"""
import argparse, html, json, os, re, sys
from datetime import date
from urllib.parse import urlparse

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
URL_FILE = os.path.join(ROOT, 'tools', 'site-url.txt')
DEFAULT_URL = 'https://ammymurillo.github.io/LuxWaveExpress/'

# Datos de contacto (los mismos que js/commerce.js → contact)
PHONE = '+50769775333'
EMAIL = 'luxwaveexpress@gmail.com'

# Política de seguridad de contenido (CSP). Solo se permiten los orígenes que el sitio usa.
CSP = "; ".join([
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline' https://esm.sh",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src https://fonts.gstatic.com",
    "img-src 'self' data: blob: https:",
    "connect-src 'self' https://*.supabase.co https://*.storage.supabase.co",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-src 'none'",
])

SITE_NAME = 'Luxwave Express'
THEME = '#050d1c'

# file → (ruta pública, título, descripción) ; descripción None = página privada (noindex)
PAGES = {
    'index.html': ('', 'Luxwave Express Panamá | Tecnología de última generación',
                   'Luxwave Express Panamá: tecnología de última generación al alcance de tu mano. Celulares, laptops, tablets, monitores y accesorios con garantía oficial. Tienda virtual en Panamá Oeste.'),
    'pages/productos.html': ('pages/productos.html', 'Catálogo de productos | Luxwave Express',
                   'Catálogo completo de Luxwave Express: celulares, laptops, tablets, monitores y accesorios. Filtra por categoría y encuentra el equipo perfecto para ti.'),
    'pages/contacto.html': ('pages/contacto.html', 'Contacto y cotizaciones | Luxwave Express',
                   'Contáctanos por WhatsApp o llamada y recibe respuesta rápida. Tienda virtual en Panamá Oeste, Panamá. Solicita tu cotización.'),
    'pages/acceso.html': ('', 'Iniciar sesión | Luxwave Express', None),
    'pages/registro.html': ('', 'Crear cuenta | Luxwave Express', None),
    'pages/perfil.html': ('', 'Mi perfil | Luxwave Express', None),
    'pages/pagos.html': ('', 'Mis pedidos | Luxwave Express', None),
    'pages/compra.html': ('', 'Mi carrito | Luxwave Express', None),
    'pages/checkout.html': ('', 'Finalizar compra | Luxwave Express', None),
    'pages/admin.html': ('', 'Panel de administración | Luxwave Express', None),
    'pages/restablecer.html': ('', 'Restablecer contraseña | Luxwave Express', None),
}
PRIVATE_DISALLOW = ['pages/acceso.html', 'pages/registro.html', 'pages/perfil.html', 'pages/pagos.html',
                    'pages/compra.html', 'pages/checkout.html', 'pages/admin.html', 'pages/restablecer.html']

START, END = '<!-- lux:head:start (generado por tools/apply-head.py: no editar a mano) -->', '<!-- lux:head:end -->'


def q(s):
    # valores dentro de atributos con comillas dobles: las comillas simples no necesitan escape
    return html.escape(s, quote=False).replace('"', '&quot;')


def head_block(file, site, prefix):
    path, title, desc = PAGES[file]
    og = site + 'assets/og-image.jpg'
    lines = [START,
             f'<meta http-equiv="Content-Security-Policy" content="{q(CSP)}">',
             f'<meta name="theme-color" content="{THEME}">']
    if desc:
        canon = site + path
        lines += [
            f'<meta name="description" content="{q(desc)}">',
            f'<link rel="canonical" href="{q(canon)}">',
            '<meta name="robots" content="index,follow,max-image-preview:large">',
            '<meta property="og:type" content="website">',
            f'<meta property="og:site_name" content="{SITE_NAME}">',
            '<meta property="og:locale" content="es_PA">',
            f'<meta property="og:title" content="{q(title)}">',
            f'<meta property="og:description" content="{q(desc)}">',
            f'<meta property="og:url" content="{q(canon)}">',
            f'<meta property="og:image" content="{q(og)}">',
            '<meta property="og:image:width" content="1200">',
            '<meta property="og:image:height" content="630">',
            '<meta property="og:image:alt" content="Luxwave Express — tecnología en Panamá">',
            '<meta name="twitter:card" content="summary_large_image">',
            f'<meta name="twitter:title" content="{q(title)}">',
            f'<meta name="twitter:description" content="{q(desc)}">',
            f'<meta name="twitter:image" content="{q(og)}">',
        ]
    else:
        lines.append('<meta name="robots" content="noindex,nofollow">')
    lines += [
        f'<link rel="icon" href="{prefix}favicon.ico" sizes="any">',
        f'<link rel="icon" type="image/png" sizes="32x32" href="{prefix}assets/favicon-32.png">',
        f'<link rel="apple-touch-icon" href="{prefix}assets/apple-touch-icon.png">',
        f'<link rel="manifest" href="{prefix}site.webmanifest">',
        '<link rel="preconnect" href="https://fonts.googleapis.com">',
        '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>',
    ]
    if file == 'index.html':
        ld = {
            '@context': 'https://schema.org', '@type': 'OnlineStore', 'name': SITE_NAME, 'url': site,
            'logo': site + 'assets/icon-512.png', 'image': og, 'description': desc,
            'telephone': PHONE, 'email': EMAIL,
            'address': {'@type': 'PostalAddress', 'addressRegion': 'Panamá Oeste', 'addressCountry': 'PA'},
            'areaServed': {'@type': 'AdministrativeArea', 'name': 'Panamá Oeste'},
            'contactPoint': {'@type': 'ContactPoint', 'telephone': PHONE, 'contactType': 'customer service', 'availableLanguage': 'es'},
        }
        lines.append('<script type="application/ld+json">' + json.dumps(ld, ensure_ascii=False).replace('</', '<\\/') + '</script>')
    lines.append(END)
    return '\n'.join(lines)


def apply(file, site):
    path = os.path.join(ROOT, file)
    s = open(path, encoding='utf-8').read()
    prefix = '../' if file.startswith('pages/') else ''
    _, title, _ = PAGES[file]

    s = re.sub(re.escape(START) + r'.*?' + re.escape(END) + r'\n?', '', s, flags=re.S)   # quitar bloque previo
    head_end = s.index('</head>')
    head = s[:head_end]
    # limpiar etiquetas que ahora gestiona el bloque
    # favicon antiguo (SVG incrustado, contiene ">"): se quita completo, y cualquier resto suyo
    head = re.sub(r'\s*<link rel="icon"[^>]*?href="data:image/svg\+xml,.*?</svg>">', '', head, flags=re.S)
    head = re.sub(r"<text[^>]*>[^<]*</text></svg>\">", '', head)
    head = re.sub(r'\s*<link rel="icon"[^>]*>', '', head)
    head = re.sub(r'\s*<meta name="(?:description|robots|theme-color)"[^>]*>', '', head)
    head = re.sub(r'\s*<link rel="preconnect"[^>]*>', '', head)
    head = re.sub(r'\s*<meta http-equiv="Content-Security-Policy"[^>]*>', '', head)
    head = re.sub(r'<title>.*?</title>', f'<title>{q(title)}</title>', head, flags=re.S)
    if '<title>' not in head:
        head += f'<title>{q(title)}</title>'
    # el bloque va justo después del charset (la CSP debe cargarse antes que cualquier recurso)
    m = re.search(r'<meta charset=["\']?utf-8["\']?\s*/?>', head, flags=re.I)
    assert m, f'{file}: no encontré <meta charset>'
    head = head[:m.end()] + '\n' + head_block(file, site, prefix) + '\n' + head[m.end():]
    s = head + s[head_end:]
    if not re.search(r'<html[^>]*\blang=', s):
        s = s.replace('<html', '<html lang="es"', 1)
    open(path, 'w', encoding='utf-8').write(s)


def write_extras(site):
    today = date.today().isoformat()
    urls = [p[0] for f, p in PAGES.items() if p[2]]
    sm = ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
    for u in urls:
        pr = '1.0' if u == '' else '0.8'
        sm.append(f'  <url><loc>{q(site + u)}</loc><lastmod>{today}</lastmod><priority>{pr}</priority></url>')
    sm.append('</urlset>')
    open(os.path.join(ROOT, 'sitemap.xml'), 'w', encoding='utf-8').write('\n'.join(sm) + '\n')

    base = urlparse(site).path or '/'          # ej. /LuxWaveExpress/
    rb = ['User-agent: *', 'Allow: /']
    rb += [f'Disallow: {base}{p}' for p in PRIVATE_DISALLOW]
    rb += ['', f'Sitemap: {site}sitemap.xml']
    open(os.path.join(ROOT, 'robots.txt'), 'w', encoding='utf-8').write('\n'.join(rb) + '\n')

    manifest = {
        'name': SITE_NAME, 'short_name': 'Luxwave', 'lang': 'es', 'start_url': './index.html', 'scope': './',
        'display': 'standalone', 'background_color': THEME, 'theme_color': THEME,
        'description': 'Tecnología de última generación al alcance de tu mano.',
        'icons': [
            {'src': 'assets/icon-192.png', 'sizes': '192x192', 'type': 'image/png'},
            {'src': 'assets/icon-512.png', 'sizes': '512x512', 'type': 'image/png'},
            {'src': 'assets/icon-maskable-512.png', 'sizes': '512x512', 'type': 'image/png', 'purpose': 'maskable'},
        ],
    }
    open(os.path.join(ROOT, 'site.webmanifest'), 'w', encoding='utf-8').write(json.dumps(manifest, ensure_ascii=False, indent=2) + '\n')


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--site-url', help='URL pública del sitio, con "/" final (ej. https://tudominio.com/)')
    a = ap.parse_args()
    site = a.site_url
    if not site:
        site = open(URL_FILE).read().strip() if os.path.exists(URL_FILE) else DEFAULT_URL
    if not re.match(r'^https://[^\s]+/$', site):
        sys.exit('La URL debe empezar con https:// y terminar con "/" (ej. https://tudominio.com/)')
    open(URL_FILE, 'w').write(site + '\n')
    for f in PAGES:
        apply(f, site)
    write_extras(site)
    print(f'✔ {len(PAGES)} páginas actualizadas · sitemap.xml · robots.txt · site.webmanifest  →  {site}')


if __name__ == '__main__':
    main()



