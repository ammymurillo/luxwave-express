// ═══════════════════════════════════════════════════════════
// LUXWAVE EXPRESS · Catálogo de productos
// (el modal de producto vive en product-modal.js)
// ═══════════════════════════════════════════════════════════
let currentFilter = 'all';
let currentSearch = '';

const esc = LuxCommerce.esc.bind(LuxCommerce);

document.addEventListener('DOMContentLoaded', () => {
  // Categoría por URL (?cat=laptops)
  const cat = new URLSearchParams(window.location.search).get('cat');
  if (cat) {
    currentFilter = cat;
    document.querySelectorAll('.filter-btn').forEach(b => b.classList.toggle('active', b.dataset.cat === cat));
  }
  renderSkeleton();
  LuxwaveData.onProductsReady(() => {
    updateCounts();
    renderProducts();
    if (!LuxwaveData.loadFailed) LuxSeo.setProducts(LuxwaveData.products);
  });
});

// Tarjetas "fantasma" mientras carga el catálogo
function renderSkeleton() {
  const grid = document.getElementById('productsGrid');
  if (!grid) return;
  grid.innerHTML = Array.from({ length: 8 }, () => `
    <div class="product-card skeleton-card" aria-hidden="true">
      <div class="sk sk-img"></div>
      <div class="sk-body">
        <div class="sk sk-line w30"></div>
        <div class="sk sk-line w80"></div>
        <div class="sk sk-line w60"></div>
        <div class="sk sk-line w40"></div>
      </div>
    </div>`).join('');
}

function updateCounts() {
  const products = LuxwaveData.products;
  const all = document.getElementById('count-all');
  if (all) all.textContent = products.length;
  ['celulares', 'laptops', 'tablets', 'monitores', 'accesorios'].forEach(cat => {
    const el = document.getElementById(`count-${cat}`);
    if (el) el.textContent = products.filter(p => p.category === cat).length;
  });
}

function filterProducts(cat, btn) {
  currentFilter = cat;
  currentSearch = '';
  const searchInput = document.getElementById('searchInput');
  if (searchInput) searchInput.value = '';

  document.querySelectorAll('.filter-btn').forEach(b => {
    b.classList.toggle('active', btn ? b === btn : b.dataset.cat === cat);
  });
  renderProducts();
}

function searchProducts(query) {
  currentSearch = query.trim().toLowerCase();
  renderProducts();
}

function renderProducts() {
  const grid = document.getElementById('productsGrid');
  if (!grid) return;

  // Catálogo no disponible (Sheet caído y sin caché)
  if (LuxwaveData.loadFailed) {
    grid.innerHTML = `
      <div class="catalog-state">
        <h3>No pudimos cargar el catálogo</h3>
        <p>Revisa tu conexión e inténtalo de nuevo, o escríbenos y te ayudamos.</p>
        <button class="btn btn-primary" type="button" onclick="location.reload()">Reintentar</button>
        <a class="btn btn-sand" target="_blank" rel="noopener" href="https://wa.me/${LuxCommerce.contact.whatsapp}">WhatsApp</a>
      </div>`;
    return;
  }

  let products = [...LuxwaveData.products];
  if (currentFilter !== 'all') products = products.filter(p => p.category === currentFilter);
  if (currentSearch) {
    products = products.filter(p =>
      [p.name, p.shortDesc, p.description, p.category].some(t => (t || '').toLowerCase().includes(currentSearch))
    );
  }

  if (products.length === 0) {
    grid.innerHTML = `
      <div class="no-results">
        <div class="icon" data-icon="search"></div>
        <h3>No encontramos productos</h3>
        <p style="margin-top:8px;font-size:0.875rem">Intenta cambiar los filtros o busca algo diferente</p>
        <button class="btn btn-primary" style="margin-top:20px" onclick="filterProducts('all', null)">Ver todos</button>
      </div>`;
    LuxIcons.hydrate(grid);
    return;
  }

  grid.innerHTML = products.map((p, i) => {
    const discount = p.originalPrice ? Math.round((1 - p.price / p.originalPrice) * 100) : null;
    return `
      <div class="product-card animate-fadeInUp" style="animation-delay:${Math.min(i, 12) * 0.05}s"
           onclick="openProductModal(${p.id})" role="button" tabindex="0"
           onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();openProductModal(${p.id})}"
           aria-label="Ver ${esc(p.name)}">
        <div class="product-emoji">
          ${LuxCatalog.productVisualHTML(p)}
          <div class="product-badge-overlay">
            ${getStatusBadge(p.status)}
            ${p.new ? '<span class="badge badge-blue">Nuevo</span>' : ''}
            ${discount ? `<span class="badge badge-warning">-${discount}%</span>` : ''}
          </div>
        </div>
        <div class="product-info">
          <div class="product-category">${esc(p.category)}</div>
          <div class="product-name">${esc(p.name)}</div>
          <div class="product-short-desc">${esc(p.shortDesc)}</div>
          <div class="product-footer">
            <div class="product-price">
              <span class="currency">$</span>${Number(p.price).toLocaleString()}
              ${p.originalPrice ? `<span style="font-size:0.7rem;color:var(--gray);text-decoration:line-through;margin-left:6px;font-family:'Sora'">$${Number(p.originalPrice).toLocaleString()}</span>` : ''}
            </div>
            <div class="product-cta">→</div>
          </div>
        </div>
      </div>`;
  }).join('');
}

