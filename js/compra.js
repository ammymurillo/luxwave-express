// ═══════════════════════════════════════════════════════════
// LUXWAVE EXPRESS · Página de carrito
// Se puede ver y editar sin iniciar sesión; el login se pide al pagar.
// ═══════════════════════════════════════════════════════════
const C = LuxCommerce;
const esc = C.esc.bind(C);

function cartRow(p) {
  const img = p.image ? `<img src="${esc(p.image)}" alt="" loading="lazy">` : esc(p.emoji || '📦');
  const atMax = p.stock > 0 && p.qty >= p.stock;
  return `
    <div class="cart-row" data-id="${p.id}">
      <div class="cart-img">${img}</div>
      <div>
        <div class="cart-name">${esc(p.name)}</div>
        <div class="cart-price">${C.money(p.price)}</div>
      </div>
      <div class="qty-control">
        <button type="button" data-act="dec" aria-label="Menos">−</button>
        <b>${p.qty}</b>
        <button type="button" data-act="inc" aria-label="Más" ${atMax ? 'disabled' : ''}>+</button>
      </div>
      <button type="button" class="remove-button" data-act="del">Eliminar</button>
    </div>`;
}

function renderCart() {
  const cart = C.cart();
  const box = document.getElementById('cartItems');
  document.getElementById('cartFooter').hidden = !cart.length;

  if (!cart.length) {
    box.innerHTML = `
      <div class="empty-state">
        <h2>Tu carrito está vacío</h2>
        <p>Explora el catálogo para agregar productos.</p>
        <a class="btn btn-primary" href="productos.html">Ver productos</a>
      </div>`;
    return;
  }
  box.innerHTML = cart.map(cartRow).join('');
  document.getElementById('cartTotal').textContent = C.money(C.cartTotal());
}

document.getElementById('cartItems').addEventListener('click', e => {
  const btn = e.target.closest('[data-act]');
  if (!btn) return;
  const id = Number(btn.closest('.cart-row').dataset.id);
  const item = C.cart().find(x => x.id === id);
  if (!item) return;
  if (btn.dataset.act === 'inc') C.setQty(id, item.qty + 1);
  if (btn.dataset.act === 'dec') C.setQty(id, item.qty - 1);
  if (btn.dataset.act === 'del') C.remove(id);
});

document.getElementById('checkoutBtn').onclick = () => { location.href = 'checkout.html'; };

window.addEventListener('lux:cart', renderCart);
renderCart();

