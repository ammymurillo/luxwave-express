// ═══════════════════════════════════════════════════════════
// LUXWAVE EXPRESS · Modal de producto compartido (inicio + catálogo)
// Galería de imágenes, selector de cantidad, añadir al carrito,
// comprar ahora y consulta por WhatsApp. Sin onclick inline.
// ═══════════════════════════════════════════════════════════
(function () {
  const C = LuxCommerce;
  const esc = C.esc.bind(C);
  let current = null;
  let imgIdx = 0;
  let qty = 1;

  function gallery(p) {
    const list = (p.images || []).filter(Boolean);
    if (p.image && !list.includes(p.image)) list.unshift(p.image);
    return list;
  }

  function fallbackEmoji(p) {
    return p.emoji || (typeof LuxCatalog !== 'undefined' ? LuxCatalog.emojiForCategory(p.category) : '📦');
  }

  function ensureModal() {
    if (document.getElementById('productModal')) return;
    document.body.insertAdjacentHTML('beforeend', `
      <div class="modal-overlay" id="productModal" role="dialog" aria-modal="true" aria-label="Detalle del producto">
        <div class="modal product-modal">
          <button class="modal-close" id="modalCloseBtn" type="button" aria-label="Cerrar">${LuxIcons.svg('x')}</button>
          <div id="modalContent"></div>
        </div>
      </div>`);
    const overlay = document.getElementById('productModal');
    overlay.addEventListener('click', e => { if (e.target === overlay) closeModal(); });
    document.getElementById('modalCloseBtn').addEventListener('click', closeModal);
    document.getElementById('modalContent').addEventListener('click', onAction);
    document.addEventListener('keydown', e => {
      if (!overlay.classList.contains('active')) return;
      if (e.key === 'Escape') closeModal();
      if (e.key === 'ArrowLeft') step(-1);
      if (e.key === 'ArrowRight') step(1);
    });
  }

  function stockText(p) {
    if (!C.canBuy(p)) return 'Agotado';
    if (p.stock <= 5) return `Solo ${p.stock} disponible${p.stock === 1 ? '' : 's'}`;
    return 'En stock';
  }

  function stageHTML(p, imgs) {
    if (!imgs.length) return `<span class="pm-emoji">${esc(fallbackEmoji(p))}</span>`;
    return `<img id="pmMain" src="${esc(imgs[imgIdx])}" alt="${esc(p.name)}">`;
  }

  function render() {
    const p = current;
    const imgs = gallery(p);
    const canBuy = C.canBuy(p);
    const many = imgs.length > 1;
    const badge = typeof getStatusBadge === 'function' ? getStatusBadge(p.status) : '';
    const specs = (p.specs || []).length
      ? `<div class="pm-specs"><h4>Especificaciones</h4><ul>${p.specs.map(s => `<li>${esc(s)}</li>`).join('')}</ul></div>` : '';
    const discount = p.originalPrice ? Math.round((1 - p.price / p.originalPrice) * 100) : null;
    const waMsg = `Hola! Me interesa: ${p.name} ($${Number(p.price).toLocaleString()}). ¿Está disponible?`;

    document.getElementById('modalContent').innerHTML = `
      <div class="pm-gallery">
        <div class="pm-stage" id="pmStage">
          ${stageHTML(p, imgs)}
          ${many ? `<button type="button" class="pm-nav prev" data-act="prev" aria-label="Imagen anterior"><span data-icon="chevron-left"></span></button>
                    <button type="button" class="pm-nav next" data-act="next" aria-label="Imagen siguiente"><span data-icon="chevron-right"></span></button>
                    <span class="pm-counter" id="pmCounter">${imgIdx + 1} / ${imgs.length}</span>` : ''}
        </div>
        ${many ? `<div class="pm-thumbs">${imgs.map((u, i) =>
          `<button type="button" class="pm-thumb ${i === imgIdx ? 'active' : ''}" data-act="thumb" data-idx="${i}" aria-label="Ver imagen ${i + 1}"><img src="${esc(u)}" alt="" loading="lazy"></button>`).join('')}</div>` : ''}
      </div>
      <div class="product-modal-body">
        <div class="product-modal-header">
          <div>
            <div class="pm-meta">${esc(p.category)}${p.condition ? ' · ' + esc(p.condition) : ''}</div>
            <h2 class="product-modal-title">${esc(p.name)}</h2>
            <div class="pm-badges">${badge}<span class="pm-stock ${canBuy ? 'ok' : 'out'}">${stockText(p)}</span></div>
          </div>
          <div class="pm-pricebox">
            <div class="product-modal-price">$${Number(p.price).toLocaleString()}</div>
            ${p.originalPrice ? `<div class="pm-old">$${Number(p.originalPrice).toLocaleString()}</div><div class="pm-save">Ahorra ${discount}%</div>` : ''}
          </div>
        </div>
        <div class="product-meta-grid">
          <div class="meta-item"><div class="meta-label">Condición</div><div class="meta-value">${esc(p.condition || 'Nuevo')}</div></div>
          <div class="meta-item"><div class="meta-label">Garantía</div><div class="meta-value">Incluida</div></div>
          <div class="meta-item"><div class="meta-label">Entrega</div><div class="meta-value">24–48h Panamá</div></div>
        </div>
        <p class="product-modal-desc">${esc(p.description || p.shortDesc || '').replace(/\n/g, '<br>')}</p>
        ${specs}
        <div class="pm-actions">
          ${canBuy ? `
          <div class="pm-qty" aria-label="Cantidad">
            <button type="button" data-act="minus" aria-label="Menos"><span data-icon="minus"></span></button>
            <b id="pmQty">${qty}</b>
            <button type="button" data-act="plus" aria-label="Más"><span data-icon="plus"></span></button>
          </div>
          <button type="button" class="btn btn-primary pm-add" data-act="add"><span data-icon="cart"></span> Añadir al carrito</button>
          <button type="button" class="btn btn-ghost pm-buy" data-act="buy">Comprar ahora</button>
          ` : `<button type="button" class="btn btn-ghost pm-add" disabled>Agotado</button>`}
          <a class="btn btn-sand pm-wa" target="_blank" rel="noopener"
             href="https://wa.me/${C.contact.whatsapp}?text=${encodeURIComponent(waMsg)}">
            <span data-icon="message-circle"></span> ${canBuy ? 'Consultar' : 'Avisarme cuando llegue'}
          </a>
        </div>
      </div>`;
    LuxIcons.hydrate(document.getElementById('modalContent'));
    bindImageFallback();
  }

  function bindImageFallback() {
    const main = document.getElementById('pmMain');
    if (!main) return;
    main.addEventListener('error', () => {
      main.replaceWith(Object.assign(document.createElement('span'), {
        className: 'pm-emoji', textContent: fallbackEmoji(current)
      }));
    });
  }

  function setImage(i) {
    const imgs = gallery(current);
    if (!imgs.length) return;
    imgIdx = (i + imgs.length) % imgs.length;
    const main = document.getElementById('pmMain');
    if (main) main.src = imgs[imgIdx];
    const counter = document.getElementById('pmCounter');
    if (counter) counter.textContent = `${imgIdx + 1} / ${imgs.length}`;
    document.querySelectorAll('.pm-thumb').forEach((t, n) => t.classList.toggle('active', n === imgIdx));
  }
  function step(d) { if (current && gallery(current).length > 1) setImage(imgIdx + d); }

  function onAction(e) {
    const btn = e.target.closest('[data-act]');
    if (!btn || !current) return;
    const act = btn.dataset.act;
    const max = Math.max(1, Number(current.stock) || 1);

    if (act === 'prev') step(-1);
    else if (act === 'next') step(1);
    else if (act === 'thumb') setImage(Number(btn.dataset.idx));
    else if (act === 'minus' || act === 'plus') {
      qty = Math.min(max, Math.max(1, qty + (act === 'plus' ? 1 : -1)));
      document.getElementById('pmQty').textContent = qty;
      if (act === 'plus' && qty === max && max > 1) showToast(`Máximo disponible: ${max}`, 'error');
    }
    else if (act === 'add' || act === 'buy') {
      const res = C.add(current, qty);
      if (!res.ok) { showToast('Este producto está agotado', 'error'); return; }
      if (act === 'buy') { location.href = LuxLayout.url('pages/compra.html'); return; }
      showToast(res.capped ? `Agregado (máximo disponible: ${res.qty})` : 'Agregado al carrito');
      closeModal();
      LuxLayout.openCart();
    }
  }

  window.openProductModal = function (id) {
    const list = typeof LuxwaveData !== 'undefined' ? LuxwaveData.products : [];
    const p = list.find(x => x.id === id);
    if (!p) return;
    ensureModal();
    current = p;
    imgIdx = 0;
    qty = 1;
    render();
    const overlay = document.getElementById('productModal');
    overlay.classList.add('active');
    overlay.querySelector('.modal').scrollTop = 0;
    document.body.style.overflow = 'hidden';
  };

  window.closeModal = function () {
    const overlay = document.getElementById('productModal');
    if (overlay) overlay.classList.remove('active');
    document.body.style.overflow = '';
    current = null;
  };
})();

