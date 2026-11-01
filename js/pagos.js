// ═══════════════════════════════════════════════════════════
// LUXWAVE EXPRESS · Mis pedidos
// Con cuenta: lista desde el servidor. Sin cuenta: pedidos recordados
// en este dispositivo + buscador por número y teléfono/correo.
// ═══════════════════════════════════════════════════════════
const C = LuxCommerce;
const esc = C.esc.bind(C);
const $ = id => document.getElementById(id);
const known = {};   // número → pedido (para imprimir)

if (C.isAdmin()) { location.href = 'admin.html'; }
// Los invitados no tienen "perfil": ocultamos esa pestaña
if (!C.session()) $('tabLinks').innerHTML = '<a class="active" href="pagos.html">Mis pedidos</a><a href="acceso.html?next=pagos.html">Iniciar sesión</a>';

function cardHTML(o, contact, open) {
  known[o.number] = o;
  const needsReceipt = o.payment.requiresReceipt && !o.hasReceipt && (o.status === 'Pendiente de pago');
  const msg = `Hola! Consulto por mi pedido ${o.number}.`;
  return `
  <details class="ord-card" data-number="${esc(o.number)}" data-contact="${esc(contact || '')}" ${open ? 'open' : ''}>
    <summary>
      <b>${esc(o.number)}</b>
      ${LuxOrders.badge(o.status)}
      <span class="grow">${esc(o.createdAt)} · ${o.items.reduce((n, i) => n + i.qty, 0)} artículo(s)</span>
      <b>${C.money(o.total)}</b>
    </summary>
    <div class="ord-card-body">
      ${LuxOrders.invoiceHTML(o)}
      ${o.status === 'Pendiente de pago' ? LuxOrders.payInfoHTML(o) : ''}
      ${o.hasReceipt && ['Pendiente de pago', 'Comprobante recibido'].includes(o.status) ? '<p class="banner warn">✓ Recibimos tu comprobante; lo estamos verificando.</p>' : ''}
      ${needsReceipt ? `
      <div class="upload">
        <label><b>Subir comprobante de pago</b></label>
        <input type="file" data-file accept="image/jpeg,image/png,image/webp,application/pdf">
        <button class="btn btn-primary btn-sm" type="button" data-act="upload" style="margin-top:10px">Enviar comprobante</button>
        <span class="field-error" data-err hidden></span>
      </div>` : ''}
      <div class="ord-actions">
        <button class="btn btn-ghost btn-sm" type="button" data-act="print">Imprimir factura</button>
        <a class="btn btn-sand btn-sm" target="_blank" rel="noopener" href="${LuxOrders.waLink(msg)}">Consultar por WhatsApp</a>
      </div>
    </div>
  </details>`;
}

function bindCards(root) {
  root.addEventListener('click', async e => {
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    const card = btn.closest('.ord-card');
    const number = card.dataset.number;
    if (btn.dataset.act === 'print') return LuxOrders.print(known[number]);
    if (btn.dataset.act === 'upload') {
      const err = card.querySelector('[data-err]');
      err.hidden = true;
      const file = card.querySelector('[data-file]').files[0];
      if (!file) { err.textContent = 'Elige un archivo primero.'; err.hidden = false; return; }
      btn.disabled = true; btn.textContent = 'Enviando…';
      try {
        const receipt = await LuxApi.fileToReceipt(file);
        const res = await LuxApi.call('attachReceipt', { number, contact: card.dataset.contact, receipt }, { timeout: 60000 });
        if (!res.ok) throw new Error(res.message);
        const wasOpen = card.open;
        card.outerHTML = cardHTML(res.order, card.dataset.contact, wasOpen);
        showToast('Comprobante enviado. ¡Gracias!');
      } catch (ex) {
        err.textContent = ex.message || 'No se pudo enviar. Inténtalo de nuevo.'; err.hidden = false;
        btn.disabled = false; btn.textContent = 'Enviar comprobante';
      }
    }
  });
}

async function loadMine() {
  const list = $('ordersList');
  if (C.session()) {
    const res = await LuxApi.call('myOrders');
    if (res.ok) {
      list.innerHTML = res.orders.length
        ? res.orders.map((o, i) => cardHTML(o, '', i === 0)).join('')
        : '<div class="empty-state"><h3>Aún no tienes pedidos</h3><p>Cuando compres, aparecerán aquí.</p><a class="btn btn-primary" href="productos.html">Ver productos</a></div>';
    } else if (res.sessionExpired) {
      location.href = 'acceso.html?next=pagos.html';
    } else {
      list.innerHTML = `<p class="form-error">${esc(res.message)}</p>`;
    }
    return;
  }
  // Sin cuenta: pedidos recordados en este dispositivo
  const mem = C.rememberedOrders();
  if (!mem.length) {
    list.innerHTML = '<div class="empty-state"><h3>No hay pedidos en este dispositivo</h3><p>Si compraste sin cuenta, búscalo abajo con tu número de pedido. O <a href="acceso.html?next=pagos.html" style="color:var(--sand-light)">inicia sesión</a>.</p></div>';
    return;
  }
  const results = await Promise.all(mem.map(m => LuxApi.call('trackOrder', { number: m.number, contact: m.contact }, { anonymous: true })));
  const html = results.map((r, i) => r.ok ? cardHTML(r.order, mem[i].contact, i === 0) : '').join('');
  list.innerHTML = html || `<p class="form-error">${esc((results[0] && results[0].message) || 'No pudimos cargar tus pedidos.')}</p>`;
}

$('lookupForm').addEventListener('submit', async e => {
  e.preventDefault();
  const err = $('lk_error'); err.hidden = true;
  const number = $('lk_number').value.trim(), contact = $('lk_contact').value.trim();
  if (!number || !contact) { err.textContent = 'Escribe el número de pedido y tu teléfono o correo.'; err.hidden = false; return; }
  const btn = $('lk_btn'); btn.disabled = true; btn.textContent = 'Buscando…';
  const res = await LuxApi.call('trackOrder', { number, contact });
  btn.disabled = false; btn.textContent = 'Buscar';
  if (!res.ok) { err.textContent = res.message; err.hidden = false; $('lookupResult').innerHTML = ''; return; }
  C.rememberOrder(res.order.number, contact);
  $('lookupResult').innerHTML = cardHTML(res.order, contact, true);
});

bindCards($('ordersList'));
bindCards($('lookupResult'));
loadMine();

