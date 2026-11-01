// ═══════════════════════════════════════════════════════════
// LUXWAVE EXPRESS · Capa común: usuarios, carrito, facturas y utilidades
// Se carga PRIMERO en todas las páginas.
// ═══════════════════════════════════════════════════════════
const LuxCommerce = {
  keys: {
    session: 'lux_customer_session',      // clientes (localStorage)
    adminSession: 'lux_admin_session',
    adminSeen: 'lux_admin_seen',
    cart: 'lux_cart',
    quotes: 'lux_quotes',
    myOrders: 'lux_my_orders',        // pedidos recordados en este dispositivo (compras sin cuenta)
    prefill: 'lux_checkout_prefill'   // datos de contacto/entrega para la próxima compra
  },

  // URL de proyecto y clave pública: se configuran en js/supabase-config.js.
  config: {},


  // Fuente única de datos de contacto (navbar, footer, modal, contacto)
  contact: {
    whatsapp: '50769775333',
    phone: '+507 6977-5333',
    email: 'luxwaveexpress@gmail.com',
    address: 'Tienda Virtual — Panamá',
    hours: 'Todos los días'
  },

  // ── Almacenamiento seguro ──
  get(key, fallback) {
    try {
      const v = JSON.parse(localStorage.getItem(key));
      return v ?? fallback;
    } catch (e) {
      return fallback;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {
      console.warn('No se pudo guardar', key, e);
    }
  },

  // La sesión y su token son emitidos y renovados por Supabase Auth.
  session() { try { return JSON.parse(localStorage.getItem('lux_supabase_session') || 'null'); } catch (_) { return null; } },
  setSession(s) { try { localStorage.setItem('lux_supabase_session', JSON.stringify(s)); } catch (_) {} },
  token() { const s=this.session(); return s?.token || ''; },
  currentUser() { return this.session()?.profile || null; },
  isAdmin() { const s=this.session(); return !!(s && s.isAdmin && s.token); },
  logout(signOut=true) {
    localStorage.removeItem('lux_supabase_session');
    if(signOut && window.LuxSupabase) LuxSupabase.client().then(c=>c.auth.signOut({scope:'local'})).catch(()=>{});
  },
  // Cierra la sesión del admin tras N minutos sin actividad (también al volver a una pestaña dormida)
  watchIdle(onIdle, minutes) {
    const limit = (minutes || 30) * 60000;
    const seen = this.keys.adminSeen;
    let lastWrite = 0;
    const touch = () => {
      const now = Date.now();
      if (now - lastWrite < 5000) return;
      lastWrite = now;
      try { sessionStorage.setItem(seen, String(now)); } catch (e) { /* ok */ }
    };
    const check = () => {
      let last = 0;
      try { last = Number(sessionStorage.getItem(seen) || 0); } catch (e) { /* ok */ }
      if (last && Date.now() - last > limit) onIdle();
    };
    ['click', 'keydown', 'touchstart', 'mousemove', 'scroll'].forEach(ev => window.addEventListener(ev, touch, { passive: true }));
    document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
    setInterval(check, 30000);
    check();
  },

  // Solo enlaces http(s): evita esquemas peligrosos (javascript:, data:) en href
  safeUrl(u) { return /^https?:\/\//i.test(String(u || '')) ? String(u) : ''; },

  // Pedidos de compradores sin cuenta: se recuerdan solo en este navegador
  rememberOrder(number, contact) {
    const list = this.get(this.keys.myOrders, []).filter(o => o.number !== number);
    list.unshift({ number, contact });
    this.set(this.keys.myOrders, list.slice(0, 20));
  },
  rememberedOrders() { return this.get(this.keys.myOrders, []); },

  // ── Carrito ──
  cart() { return this.get(this.keys.cart, []); },
  saveCart(cart) {
    this.set(this.keys.cart, cart);
    this.emit();
  },
  cartCount() { return this.cart().reduce((n, i) => n + i.qty, 0); },
  cartTotal() { return this.cart().reduce((n, i) => n + i.price * i.qty, 0); },
  emit() { window.dispatchEvent(new Event('lux:cart')); },

  canBuy(p) {
    return !!p && p.status !== 'agotado' && Number(p.stock) > 0;
  },

  // Agrega respetando el stock. Devuelve { ok, qty, capped }
  add(product, qty = 1) {
    if (!this.canBuy(product)) return { ok: false, reason: 'agotado' };
    const cart = this.cart();
    const max = Math.max(1, Number(product.stock) || 1);
    let item = cart.find(i => i.id === product.id);
    const wanted = (item ? item.qty : 0) + qty;
    const next = Math.min(wanted, max);
    if (item) {
      item.qty = next;
      item.price = product.price;
      item.stock = product.stock;
    } else {
      cart.push({
        id: product.id,
        name: product.name,
        price: product.price,
        image: product.image || '',
        emoji: product.emoji || '',
        stock: product.stock,
        qty: next
      });
    }
    this.saveCart(cart);
    return { ok: true, qty: next, capped: wanted > max };
  },
  setQty(id, qty) {
    const cart = this.cart();
    const i = cart.findIndex(x => x.id === id);
    if (i < 0) return;
    const max = cart[i].stock > 0 ? cart[i].stock : 99;
    if (qty < 1) cart.splice(i, 1);
    else cart[i].qty = Math.min(qty, max);
    this.saveCart(cart);
  },
  remove(id) {
    this.saveCart(this.cart().filter(x => x.id !== id));
  },

  // ── Sincronizar el carrito con el catálogo (precios, stock, disponibilidad) ──
  // Devuelve la lista de cambios para avisar al cliente.
  syncWithCatalog(products) {
    const cart = this.cart();
    if (!cart.length || !products || !products.length) return [];
    const changes = [];
    const next = [];
    cart.forEach(item => {
      const p = products.find(x => x.id === item.id);
      if (!p) { changes.push({ name: item.name, type: 'removed' }); return; }
      if (!this.canBuy(p)) { changes.push({ name: p.name, type: 'soldout' }); return; }
      const upd = { ...item, name: p.name, price: p.price, stock: p.stock, image: p.image || '', emoji: p.emoji || item.emoji };
      if (p.price !== item.price) changes.push({ name: p.name, type: 'price', from: item.price, to: p.price });
      if (upd.qty > p.stock) { upd.qty = p.stock; changes.push({ name: p.name, type: 'qty', to: p.stock }); }
      next.push(upd);
    });
    if (JSON.stringify(next) !== JSON.stringify(cart)) this.saveCart(next);
    return changes;
  },
  describeChange(c) {
    if (c.type === 'removed') return `"${c.name}" ya no está en el catálogo y se quitó del carrito.`;
    if (c.type === 'soldout') return `"${c.name}" se agotó y se quitó del carrito.`;
    if (c.type === 'price') return `El precio de "${c.name}" cambió de ${this.money(c.from)} a ${this.money(c.to)}.`;
    if (c.type === 'qty') return `De "${c.name}" solo quedan ${c.to} unidades; ajustamos tu cantidad.`;
    return '';
  },

  // ── Utilidades ──
  money(n) {
    return '$' + Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  },
  // Escapa texto para HTML y atributos (previene XSS)
  esc(text) {
    return String(text ?? '').replace(/[&<>"']/g, c => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }
};

// Toast global (seguro: usa textContent)
function showToast(message, type = 'success') {
  let container = document.getElementById('toastContainer');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toastContainer';
    container.className = 'toast-container';
    document.body.appendChild(container);
  }
  const toast = document.createElement('div');
  toast.className = 'toast ' + type;
  const icon = document.createElement('span');
  icon.className = 'toast-icon';
  // SVG fijo (sin datos del usuario): se ve igual en cualquier dispositivo
  icon.innerHTML = type === 'success'
    ? '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>'
    : '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18M6 6l12 12"/></svg>';
  const text = document.createElement('span');
  text.textContent = message;
  toast.append(icon, text);
  container.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateX(30px)';
    toast.style.transition = 'all .3s ease';
    setTimeout(() => toast.remove(), 300);
  }, 3200);
}

// Anti-clickjacking: si alguien incrusta el sitio en un iframe ajeno, se rompe el marco
// (GitHub Pages no permite enviar la cabecera X-Frame-Options).
(function () {
  if (window.top !== window.self) {
    try { window.top.location = window.self.location; }
    catch (e) { document.documentElement.style.display = 'none'; }
  }
})();





