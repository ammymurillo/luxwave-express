// ─── ADMIN PANEL JS ───

let editingProductId = null;
let uploadedImage = '';
let uploadedImages = [];

const C = LuxCommerce;
const esc = C.esc.bind(C);

// ── AUTH ──
// Cierra la sesión real (la que guarda acceso.js) y vuelve al login
// Revoca las sesiones de la cuenta administradora actual en el servidor
async function revokeAllSessions() {
  if (!confirm('¿Cerrar todas las sesiones de esta cuenta de administrador? Tendrás que iniciar sesión de nuevo.')) return;
  const res = await LuxApi.call('revokeSessions');
  if (res.ok || res.sessionExpired) { C.logout(); location.href = 'acceso.html'; }
  else showToast(res.message || 'No se pudieron cerrar las sesiones', 'error');
}

function doLogout() {
  C.logout();
  location.href = 'acceso.html';
}

// Solo entra quien tenga sesión de administrador
document.addEventListener('DOMContentLoaded', () => {
  if (!C.isAdmin()) { location.href = 'acceso.html'; return; }
  document.getElementById('dashboardPage').style.display = 'block';
  LuxIcons.hydrate(document);
  // Sesión de administrador: se cierra sola tras 30 min sin actividad
  C.watchIdle(() => { showToast('Cerramos tu sesión por inactividad.', 'error'); setTimeout(doLogout, 800); }, 30);
  LuxwaveData.onProductsReady(initDashboard);
});

// ── DASHBOARD INIT ──
function initDashboard() {
  // Set date
  const d = new Date();
  document.getElementById('adminDate').textContent =
    d.toLocaleDateString('es-PA', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });

  renderStats();
  renderInventorySummary();
  renderProductsList();
  loadOrderStats();
}

// ── SECTION NAV ──
// ── Menú lateral en celular (cajón deslizante) ──
function setAdminMenu(open) {
  document.body.classList.toggle('admin-menu-open', open);
  const b = document.getElementById('adminMenuBtn');
  if (b) { b.setAttribute('aria-expanded', String(open)); b.innerHTML = LuxIcons.svg(open ? 'x' : 'menu'); }
}
document.addEventListener('click', e => {
  if (e.target.closest('#adminMenuBtn')) return setAdminMenu(!document.body.classList.contains('admin-menu-open'));
  if (e.target.closest('#adminOverlay')) setAdminMenu(false);
});
document.addEventListener('keydown', e => { if (e.key === 'Escape') setAdminMenu(false); });
window.addEventListener('resize', () => { if (window.innerWidth > 768) setAdminMenu(false); });

function showSection(name) {
  setAdminMenu(false);
  document.querySelectorAll('.admin-section').forEach(s => s.classList.remove('active'));
  document.querySelectorAll('.sidebar-nav a').forEach(a => a.classList.remove('active'));

  document.getElementById(`section-${name}`)?.classList.add('active');
  document.querySelector(`[data-section="${name}"]`)?.classList.add('active');

  if (name === 'products') renderProductsList();
  if (name === 'payments') renderPayments();
  if (name === 'users') renderUsers();
}

// ── STATS ──
function renderStats(orders) {
  const products = LuxwaveData.products;
  const stats = [
    { icon: LuxIcons.svg('package'), label: 'Productos en catálogo', value: products.length, change: 'Total registrado', dir: 'up' },
    { icon: LuxIcons.svg('check'), label: 'Disponibles', value: products.filter(p => p.status === 'disponible').length, change: 'En stock', dir: 'up' },
    { icon: LuxIcons.svg('alert-triangle'), label: 'Bajo stock', value: products.filter(p => p.status === 'bajo-stock').length, change: 'Requieren reposición', dir: 'down' }
  ];
  if (orders) {
    const pending = orders.filter(o => o.status === 'Pendiente de pago' || o.status === 'Comprobante recibido');
    const sold = orders.filter(o => ['Pagado', 'Enviado', 'Entregado'].includes(o.status));
    stats.push(
      { icon: LuxIcons.svg('receipt'), label: 'Pedidos por atender', value: pending.length, change: 'Pendientes o por verificar', dir: pending.length ? 'down' : 'up' },
      { icon: LuxIcons.svg('credit-card'), label: 'Ventas confirmadas', value: C.money(sold.reduce((n, o) => n + o.total, 0)), change: `${sold.length} pedido(s) pagado(s)`, dir: 'up' }
    );
  }
  document.getElementById('statsGrid').innerHTML = stats.map(s => `
    <div class="stat-card">
      <div class="stat-icon">${s.icon}</div>
      <div class="stat-value">${s.value}</div>
      <div class="stat-label">${s.label}</div>
      <div class="stat-change ${s.dir}">${s.dir === 'up' ? '↑' : '↓'} ${s.change}</div>
    </div>
  `).join('');
}

async function loadOrderStats() {
  const res = await LuxApi.call('listOrders', { limit: 1000 });
  if (res.sessionExpired) return doLogout();
  if (res.ok) renderStats(res.orders);
}

const CAT_ICONS = { celulares: 'smartphone', laptops: 'laptop', tablets: 'tablet', monitores: 'monitor', accesorios: 'headphones' };

// ── INVENTORY SUMMARY ──
function renderInventorySummary() {
  const cats = ['celulares', 'laptops', 'tablets', 'monitores', 'accesorios'];
  const el = document.getElementById('inventorySummary');

  el.innerHTML = cats.map(cat => {
    const count = LuxwaveData.products.filter(p => p.category === cat).length;
    return `
      <div style="display:flex;align-items:center;justify-content:space-between;padding:14px 20px;border-bottom:1px solid rgba(255,255,255,0.04)">
        <div style="display:flex;align-items:center;gap:12px">
          <span style="font-size:1.25rem;display:inline-flex;color:var(--blue-bright)">${LuxIcons.svg(CAT_ICONS[cat] || 'package')}</span>
          <span style="font-size:0.875rem;text-transform:capitalize;font-weight:500">${esc(cat)}</span>
        </div>
        <span class="badge badge-blue">${count} productos</span>
      </div>
    `;
  }).join('');
}

// ── PRODUCTS ──
function renderProductsList() {
  const products = LuxwaveData.products;
  const el = document.getElementById('productsList');
  const countEl = document.getElementById('productsCount');
  if (countEl) countEl.textContent = `${products.length} productos en catálogo`;

  el.innerHTML = products.map(p => `
    <div class="product-list-item">
      <div class="product-list-emoji" style="overflow:hidden">${LuxCatalog.productVisualHTML(p)}</div>
      <div class="product-list-info">
        <div class="product-list-name">${esc(p.name)}</div>
        <div class="product-list-meta" style="text-transform:capitalize">${esc(p.category)} • ${esc(p.condition)} • Stock: ${p.stock}</div>
      </div>
      ${getStatusBadge(p.status)}
      <div class="product-list-price">${formatPrice(p.price)}</div>
      <div class="product-list-actions">
        <button class="btn btn-ghost btn-sm" onclick="editProduct(${p.id})" title="Editar" aria-label="Editar ${esc(p.name)}">${LuxIcons.svg('pencil')}</button>
        <button class="btn btn-sm" style="background:rgba(239,68,68,0.1);color:var(--danger)" onclick="deleteProduct(${p.id})" title="Eliminar" aria-label="Eliminar ${esc(p.name)}">${LuxIcons.svg('trash')}</button>
      </div>
    </div>
  `).join('');
}

// ── PRODUCT FORM ──
// El ícono ya no se elige a mano: se asigna automáticamente según la
// categoría seleccionada (ver LuxCatalog.CATEGORY_EMOJI en catalog.js)

function updateCategoryPreview() {
  const category = document.getElementById('p_category').value;
  const preview = document.getElementById('categoryPreview');
  if (!preview) return;

  if (!category) {
    preview.textContent = 'El ícono del producto se asigna automáticamente según la categoría';
    return;
  }
  const emoji = LuxCatalog.emojiForCategory(category);
  preview.innerHTML = `Ícono asignado: <span style="font-size:1.1rem">${emoji}</span>`;
}

// Muestra una vista previa de la imagen pegada, convirtiendo links de
// desde Supabase Storage
function previewProductImage() {
  const files = [...document.getElementById('p_image').files];
  const wrap = document.getElementById('imagePreviewWrap');
  const img = document.getElementById('imagePreview');
  if (!files.length) { wrap.style.display = 'none'; return; }
  Promise.all(files.map(file => new Promise(resolve => { const reader = new FileReader(); reader.onload = e => resolve(e.target.result); reader.readAsDataURL(file); }))).then(images => { uploadedImages = images; uploadedImage = images[0]; img.src = uploadedImage; wrap.style.display = 'block'; });
}

async function saveProduct(e) {
  e.preventDefault();

  const specsRaw = document.getElementById('p_specs').value;
  const specs = specsRaw.split('\n').map(s => s.trim()).filter(Boolean);
  const category = document.getElementById('p_category').value;

  const productData = {
    name: document.getElementById('p_name').value.trim(),
    category,
    image: uploadedImage,
    images: uploadedImages,
    price: parseFloat(document.getElementById('p_price').value),
    originalPrice: parseFloat(document.getElementById('p_original_price').value) || null,
    status: document.getElementById('p_status').value,
    condition: document.getElementById('p_condition').value,
    stock: parseInt(document.getElementById('p_stock').value) || 0,
    emoji: LuxCatalog.emojiForCategory(category),
    shortDesc: document.getElementById('p_short_desc').value.trim(),
    description: document.getElementById('p_description').value.trim(),
    specs,
    featured: document.getElementById('p_featured').checked,
    new: document.getElementById('p_new').checked
  };

  const wasEditing = !!editingProductId;

  // Guarda en Supabase y actualiza el panel cuando termine.
  if (wasEditing) {
    LuxwaveData.updateProduct(editingProductId, productData).then(result => {
      showSyncToast('actualizado', result.synced);
    });
    editingProductId = null;
    document.getElementById('productFormTitle').textContent = 'Añadir Producto';
  } else {
    LuxwaveData.addProduct(productData).then(result => {
      showSyncToast('añadido al catálogo', result.synced);
    });
  }

  resetProductForm();
  showSection('products');
}

// Muestra un toast distinto según si el cambio quedó guardado en el
// Supabase
function showSyncToast(verb, synced) {
  if (synced) {
    showToast(`Producto ${verb} y guardado en Supabase`);
    renderProductsList(); renderStats(); renderInventorySummary();
  } else {
    showToast(`No se pudo guardar el producto en Supabase`, 'error');
  }
}

function editProduct(id) {
  const p = LuxwaveData.products.find(prod => prod.id === id);
  if (!p) return;

  editingProductId = id;
  showSection('add-product');
  document.getElementById('productFormTitle').textContent = 'Editar Producto';

  document.getElementById('p_name').value = p.name;
  document.getElementById('p_category').value = p.category;
  uploadedImage = p.image || '';
  uploadedImages = p.images || (uploadedImage ? [uploadedImage] : []);
  document.getElementById('p_price').value = p.price;
  document.getElementById('p_original_price').value = p.originalPrice || '';
  document.getElementById('p_status').value = p.status;
  document.getElementById('p_condition').value = p.condition;
  document.getElementById('p_stock').value = p.stock;
  document.getElementById('p_short_desc').value = p.shortDesc;
  document.getElementById('p_description').value = p.description;
  document.getElementById('p_specs').value = p.specs.join('\n');
  document.getElementById('p_featured').checked = p.featured;
  document.getElementById('p_new').checked = p.new;
  updateCategoryPreview();
  if (uploadedImage) { document.getElementById('imagePreview').src = uploadedImage; document.getElementById('imagePreviewWrap').style.display = 'block'; }
}

function deleteProduct(id) {
  const p = LuxwaveData.products.find(prod => prod.id === id);
  if (!p) return;
  if (!confirm(`¿Eliminar "${p.name}"? Esta acción no se puede deshacer.`)) return;
  LuxwaveData.deleteProduct(id).then(result => {
    showSyncToast('eliminado', result.synced);
  });
  renderProductsList();
  renderStats();
  renderInventorySummary();
}

function resetProductForm() {
  editingProductId = null;
  document.getElementById('productFormTitle').textContent = 'Añadir Producto';
  document.getElementById('productForm').reset();
  document.getElementById('imagePreviewWrap').style.display = 'none';
  uploadedImage = '';
  uploadedImages = [];
}

// ── PEDIDOS (datos reales del servidor) ──
const ORDER_STATUSES = ['Pendiente de pago', 'Comprobante recibido', 'Pagado', 'Enviado', 'Entregado', 'Cancelado'];
const orderMap = {};

function waDigits(phone) {
  const d = String(phone).replace(/\D/g, '');
  return d.length === 8 ? '507' + d : d;
}

function adminOrderCard(o, open) {
  orderMap[o.number] = o;
  const cancelled = o.status === 'Cancelado';
  return `
  <details class="ord-card" data-number="${esc(o.number)}" ${open ? 'open' : ''}>
    <summary>
      <b>${esc(o.number)}</b>
      ${LuxOrders.badge(o.status)}
      <span class="grow">${esc(o.customer.name)} ${esc(o.customer.lastName)} · ${esc(o.createdAt)}</span>
      <b>${C.money(o.total)}</b>
    </summary>
    <div class="ord-card-body">
      ${LuxOrders.invoiceHTML(o)}
      <div class="ord-actions">
        <a class="btn btn-sand btn-sm" target="_blank" rel="noopener" href="https://wa.me/${waDigits(o.customer.phone)}?text=${encodeURIComponent('Hola ' + o.customer.name + ', te escribo de Luxwave Express por tu pedido ' + o.number + '.')}">WhatsApp al cliente</a>
        ${o.customer.email ? `<a class="btn btn-ghost btn-sm" href="mailto:${esc(o.customer.email)}">Correo</a>` : ''}
        ${C.safeUrl(o.receiptUrl) ? `<a class="btn btn-primary btn-sm" target="_blank" rel="noopener noreferrer" href="${esc(C.safeUrl(o.receiptUrl))}">Ver comprobante</a>` : '<span class="muted" style="font-size:.8rem;align-self:center">Sin comprobante</span>'}
        <button class="btn btn-ghost btn-sm" type="button" data-act="print">Imprimir</button>
      </div>
      <div class="field-grid two">
        <label class="field"><span class="lbl">Estado</span>
          <select data-status ${cancelled ? 'disabled' : ''}>${ORDER_STATUSES.map(st => `<option ${o.status === st ? 'selected' : ''}>${st}</option>`).join('')}</select>
        </label>
        <label class="field"><span class="lbl">Nota interna <em>(solo tú la ves)</em></span>
          <input data-note maxlength="500" value="${esc(o.adminNote || '')}">
        </label>
      </div>
      ${cancelled ? '<p class="muted" style="font-size:.82rem">Pedido cancelado: el stock ya fue devuelto y no se puede reactivar.</p>' : ''}
      <div><button class="btn btn-primary btn-sm" type="button" data-act="save">Guardar cambios</button></div>
    </div>
  </details>`;
}

async function renderPayments() {
  const el = document.getElementById('paymentsList');
  el.innerHTML = '<div style="padding:28px;color:var(--gray)">Cargando pedidos…</div>';
  const res = await LuxApi.call('listOrders', { status: document.getElementById('orderFilter').value });
  if (res.sessionExpired) return doLogout();
  if (!res.ok) {
    el.innerHTML = `<div class="form-error" style="margin:20px">${esc(res.message)}</div>`;
    return;
  }
  el.innerHTML = res.orders.length
    ? `<div style="padding:18px">${res.orders.map((o, i) => adminOrderCard(o, i === 0 && res.orders.length === 1)).join('')}</div>`
    : '<div style="padding:28px;color:var(--gray)">No hay pedidos con este filtro.</div>';
}

document.addEventListener('click', async e => {
  const btn = e.target.closest('#paymentsList [data-act]');
  if (!btn) return;
  const card = btn.closest('.ord-card');
  const number = card.dataset.number;
  if (btn.dataset.act === 'print') return LuxOrders.print(orderMap[number]);
  if (btn.dataset.act !== 'save') return;

  const status = card.querySelector('[data-status]').value;
  const adminNote = card.querySelector('[data-note]').value;
  if (status === 'Cancelado' && orderMap[number].status !== 'Cancelado' &&
      !confirm(`¿Cancelar el pedido ${number}? Se devolverá el stock y no se puede reactivar.`)) return;

  btn.disabled = true;
  btn.textContent = 'Guardando…';
  const res = await LuxApi.call('updateOrder', { number, status, adminNote });
  if (res.sessionExpired) return doLogout();
  if (!res.ok) {
    showToast(res.message || 'No se pudo guardar', 'error');
    btn.disabled = false;
    btn.textContent = 'Guardar cambios';
    return;
  }
  card.outerHTML = adminOrderCard(res.order, true);
  showToast('Pedido actualizado' + (res.order.status === 'Cancelado' ? ' · stock devuelto' : ''));
  loadOrderStats();
});

// ── USUARIOS ──
async function renderUsers() {
  const el = document.getElementById('usersList');
  el.innerHTML = '<div style="padding:28px;color:var(--gray)">Cargando usuarios…</div>';
  const res = await LuxApi.call('listUsers');
  if (res.sessionExpired) return doLogout();
  if (!res.ok) { el.innerHTML = `<div class="form-error" style="margin:20px">${esc(res.message)}</div>`; return; }
  el.innerHTML = res.users.length ? res.users.map(u => `
    <div class="product-list-item">
      <div class="product-list-info">
        <div class="product-list-name">${esc(u.name)} ${esc(u.lastName)} <span class="muted" style="font-weight:400">@${esc(u.username)}</span></div>
        <div class="product-list-meta">${esc(u.email)} · ${esc(u.phone)} · Registrado: ${esc(u.createdAt)}</div>
      </div>
      <a class="btn btn-ghost btn-sm" target="_blank" rel="noopener" href="https://wa.me/${waDigits(u.phone)}">WhatsApp</a>
    </div>`).join('')
    : '<div style="padding:28px;color:var(--gray)">Aún no hay usuarios registrados.</div>';
}

document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    document.querySelectorAll('.modal-overlay.active').forEach(m => m.classList.remove('active'));
    document.body.style.overflow = '';
  }
});






