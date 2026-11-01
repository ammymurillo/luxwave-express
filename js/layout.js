// ═══════════════════════════════════════════════════════════
// LUXWAVE EXPRESS · Layout compartido
// Navbar + menú móvil + mini-carrito (drawer) + footer.
// Uso en cada página:
//   <body data-page="inicio|productos|contacto|carrito|cuenta">
//   <div id="site-nav"></div> ... <div id="site-footer"></div>
// ═══════════════════════════════════════════════════════════
(function () {
  const C = LuxCommerce;
  const esc = C.esc.bind(C);
  const ROOT = document.currentScript.src.replace(/js\/layout\.js.*$/, '');
  const url = path => ROOT + path;
  const page = document.body.dataset.page || '';

  // ── Navbar ──
  function navHTML() {
    const session = C.session();
    const admin = C.isAdmin();
    const links = [
      ['inicio', 'index.html', 'INICIO'],
      ['productos', 'pages/productos.html', 'PRODUCTOS'],
      ['contacto', 'pages/contacto.html', 'CONTACTO']
    ];
    if (admin) links.push(['admin', 'pages/admin.html', 'PANEL ADMIN']);

    const li = links.map(([key, href, label]) =>
      `<li><a href="${url(href)}" class="${page === key ? 'active' : ''}" ${page === key ? 'aria-current="page"' : ''}>${label}</a></li>`
    ).join('');

    let accLabel = 'Ingresar';
    let accHref = url('pages/acceso.html?next=perfil.html');
    if (session && admin) { accLabel = 'Panel admin'; accHref = url('pages/admin.html'); }
    else if (session) { accLabel = 'Mi cuenta'; accHref = url('pages/perfil.html'); }

    const mobileLinks = links.map(([key, href, label]) =>
      `<a href="${url(href)}" class="${page === key ? 'active' : ''}">${label}</a>`
    ).join('');

    return `
    <nav class="navbar" aria-label="Principal">
      <a href="${url('index.html')}" class="nav-logo">
        <div class="nav-logo-wave"><img class="brand-logo" src="${url('assets/luxwave-logo-circle.png')}" alt="Luxwave Express" width="34" height="34"></div>
        <span class="nav-logo-text">Luxwave <span>Express</span></span>
      </a>
      <ul class="nav-links">${li}</ul>
      <div class="nav-cta">
        <button class="nav-icon-btn" id="cartBtn" type="button" aria-label="Abrir carrito">
          <span data-icon="cart"></span><span class="cart-badge" id="cartBadge" hidden>0</span>
        </button>
        <a class="btn btn-primary btn-sm nav-account" href="${accHref}">${accLabel}</a>
        <button class="nav-icon-btn nav-burger" id="burgerBtn" type="button" aria-label="Abrir menú" aria-expanded="false" aria-controls="mobileMenu">
          <span data-icon="menu"></span>
        </button>
      </div>
    </nav>
    <div class="mobile-menu" id="mobileMenu">
      ${mobileLinks}
      <a href="${url('pages/compra.html')}" class="${page === 'carrito' ? 'active' : ''}">CARRITO</a>
      <a href="${accHref}" class="mobile-menu-account">${accLabel.toUpperCase()}</a>
      <a href="https://wa.me/${C.contact.whatsapp}" target="_blank" rel="noopener" class="mobile-menu-wa">ESCRIBIR POR WHATSAPP</a>
    </div>`;
  }

  // ── Footer ──
  function footerHTML() {
    const c = C.contact;
    return `
    <footer class="footer site-footer">
      <div class="container">
        <div class="footer-grid">
          <div class="footer-brand">
            <a href="${url('index.html')}" class="nav-logo footer-logo">
              <img class="brand-logo" src="${url('assets/luxwave-logo-circle.png')}" alt="Luxwave Express" width="34" height="34">
              <span class="nav-logo-text">Luxwave <span>Express</span></span>
            </a>
            <p>Tecnología de última generación al alcance de tu mano. Tienda virtual de Panamá Oeste con atención directa por WhatsApp.</p>
          </div>
          <div class="footer-col">
            <h4>Tienda</h4>
            <ul>
              <li><a href="${url('index.html')}">Inicio</a></li>
              <li><a href="${url('pages/productos.html')}">Productos</a></li>
              <li><a href="${url('pages/contacto.html')}">Cotizaciones</a></li>
              <li><a href="${url('pages/compra.html')}">Mi carrito</a></li>
              <li><a href="${url('pages/pagos.html')}">Mis pedidos</a></li>
              <li><a href="${url('pages/perfil.html')}">Mi cuenta</a></li>
            </ul>
          </div>
          <div class="footer-col">
            <h4>Contacto</h4>
            <ul class="footer-contact">
              <li><a href="https://wa.me/${c.whatsapp}" target="_blank" rel="noopener"><span data-icon="message-circle"></span>WhatsApp</a></li>
              <li><a href="tel:${esc(c.phone.replace(/[^+\d]/g, ''))}"><span data-icon="phone"></span>${esc(c.phone)}</a></li>
              <li><a href="mailto:${esc(c.email)}"><span data-icon="mail"></span>${esc(c.email)}</a></li>
              <li><span><span data-icon="clock"></span>${esc(c.hours)}</span></li>
            </ul>
          </div>
        </div>
        <div class="footer-bottom">
          <span>© ${new Date().getFullYear()} Luxwave Express Panamá. Todos los derechos reservados.</span>
        </div>
      </div>
    </footer>`;
  }

  // ── Mini-carrito ──
  function drawerHTML() {
    return `
    <div class="drawer-overlay" id="drawerOverlay"></div>
    <aside class="cart-drawer" id="cartDrawer" role="dialog" aria-modal="true" aria-label="Carrito de compras" aria-hidden="true">
      <header class="drawer-header">
        <h3>Tu carrito</h3>
        <button type="button" class="drawer-close" id="drawerClose" aria-label="Cerrar carrito"><span data-icon="x"></span></button>
      </header>
      <div class="drawer-body" id="drawerBody"></div>
      <footer class="drawer-footer" id="drawerFooter"></footer>
    </aside>`;
  }

  function drawerItem(p) {
    const img = p.image ? `<img src="${esc(p.image)}" alt="" loading="lazy">` : esc(p.emoji || '📦');
    const atMax = p.stock > 0 && p.qty >= p.stock;
    return `
    <div class="drawer-item" data-id="${p.id}">
      <div class="drawer-img">${img}</div>
      <div class="drawer-info">
        <div class="drawer-name">${esc(p.name)}</div>
        <div class="drawer-price">${C.money(p.price)}</div>
        <div class="drawer-qty">
          <button type="button" data-act="dec" aria-label="Menos"><span data-icon="minus"></span></button>
          <b>${p.qty}</b>
          <button type="button" data-act="inc" aria-label="Más" ${atMax ? 'disabled' : ''}><span data-icon="plus"></span></button>
        </div>
      </div>
      <button type="button" class="drawer-remove" data-act="del" aria-label="Quitar ${esc(p.name)}"><span data-icon="trash"></span></button>
    </div>`;
  }

  function renderDrawer() {
    const body = document.getElementById('drawerBody');
    const footer = document.getElementById('drawerFooter');
    if (!body) return;
    const cart = C.cart();
    if (!cart.length) {
      body.innerHTML = `<div class="drawer-empty"><span data-icon="cart"></span><p>Tu carrito está vacío</p><a class="btn btn-primary btn-sm" href="${url('pages/productos.html')}">Ver productos</a></div>`;
      footer.innerHTML = '';
      footer.hidden = true;
    } else {
      body.innerHTML = cart.map(drawerItem).join('');
      footer.hidden = false;
      footer.innerHTML = `
        <div class="drawer-total"><span>Subtotal</span><strong>${C.money(C.cartTotal())}</strong></div>
        <a class="btn btn-primary" href="${url('pages/checkout.html')}">Proceder al pago</a>
        <a class="btn btn-ghost" href="${url('pages/compra.html')}">Ver carrito completo</a>`;
    }
    LuxIcons.hydrate(body);
  }

  function updateBadge() {
    const badge = document.getElementById('cartBadge');
    if (!badge) return;
    const n = C.cartCount();
    badge.textContent = n > 99 ? '99+' : n;
    badge.hidden = n === 0;
  }

  // ── Abrir / cerrar ──
  function openCart() {
    renderDrawer();
    document.getElementById('cartDrawer').classList.add('open');
    document.getElementById('drawerOverlay').classList.add('open');
    document.getElementById('cartDrawer').setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    closeMenu();
    const close = document.getElementById('drawerClose');
    if (close) close.focus();
  }
  function closeCart() {
    const d = document.getElementById('cartDrawer');
    if (!d || !d.classList.contains('open')) return;
    d.classList.remove('open');
    document.getElementById('drawerOverlay').classList.remove('open');
    d.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
  }
  function closeMenu() {
    const m = document.getElementById('mobileMenu');
    const b = document.getElementById('burgerBtn');
    if (m) m.classList.remove('open');
    if (b) { b.setAttribute('aria-expanded', 'false'); b.innerHTML = LuxIcons.svg('menu'); }
  }
  function toggleMenu() {
    const m = document.getElementById('mobileMenu');
    const b = document.getElementById('burgerBtn');
    const open = !m.classList.contains('open');
    m.classList.toggle('open', open);
    b.setAttribute('aria-expanded', String(open));
    b.innerHTML = LuxIcons.svg(open ? 'x' : 'menu');
  }

  // ── Montaje ──
  function mount(id, html) {
    const el = document.getElementById(id);
    if (el) el.outerHTML = html;
  }

  function init() {
    mount('site-nav', navHTML());
    mount('site-footer', footerHTML());
    document.body.insertAdjacentHTML('beforeend', drawerHTML());
    LuxIcons.hydrate(document);
    updateBadge();

    const nav = document.querySelector('.navbar');
    const onScroll = () => nav && nav.classList.toggle('scrolled', window.scrollY > 40);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    document.getElementById('cartBtn').addEventListener('click', openCart);
    document.getElementById('burgerBtn').addEventListener('click', toggleMenu);
    document.getElementById('drawerClose').addEventListener('click', closeCart);
    document.getElementById('drawerOverlay').addEventListener('click', closeCart);
    document.getElementById('mobileMenu').addEventListener('click', e => { if (e.target.closest('a')) closeMenu(); });

    document.getElementById('drawerBody').addEventListener('click', e => {
      const btn = e.target.closest('[data-act]');
      if (!btn) return;
      const row = btn.closest('.drawer-item');
      const id = Number(row.dataset.id);
      const item = C.cart().find(x => x.id === id);
      if (!item) return;
      if (btn.dataset.act === 'inc') C.setQty(id, item.qty + 1);
      if (btn.dataset.act === 'dec') C.setQty(id, item.qty - 1);
      if (btn.dataset.act === 'del') C.remove(id);
    });

    window.addEventListener('lux:cart', () => {
      updateBadge();
      if (document.getElementById('cartDrawer').classList.contains('open')) renderDrawer();
    });
    window.addEventListener('storage', e => {
      if (e.key === C.keys.cart) { updateBadge(); renderDrawer(); }
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') { closeCart(); closeMenu(); }
    });
    window.addEventListener('resize', () => { if (window.innerWidth > 768) closeMenu(); });

    // Mantener el carrito al día con el catálogo (precios, stock, agotados)
    if (typeof LuxwaveData !== 'undefined') {
      LuxwaveData.onProductsReady(() => {
        if (LuxwaveData.loadFailed) return;
        const changes = C.syncWithCatalog(LuxwaveData.products);
        if (!changes.length) return;
        window.LuxLayout.lastCartChanges = changes;
        window.dispatchEvent(new CustomEvent('lux:cart-changes', { detail: changes }));
        showToast(`Actualizamos tu carrito (${changes.length} ${changes.length === 1 ? 'cambio' : 'cambios'} de precio o disponibilidad)`, 'error');
      });
    }
  }

  window.LuxLayout = { url, openCart, closeCart, updateBadge };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();

