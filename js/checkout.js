// ═══════════════════════════════════════════════════════════
// LUXWAVE EXPRESS · Checkout
// El navegador solo muestra una vista previa de los totales:
// el servidor vuelve a calcular precios, ITBMS, envío y stock.
// ═══════════════════════════════════════════════════════════
(function () {
  const C = LuxCommerce;
  const esc = C.esc.bind(C);
  const $ = id => document.getElementById(id);

  const PROVINCES = ['Bocas del Toro', 'Chiriquí', 'Coclé', 'Colón', 'Darién', 'Herrera', 'Los Santos',
    'Panamá', 'Panamá Oeste', 'Veraguas', 'Comarca Emberá-Wounaan', 'Comarca Guna Yala', 'Comarca Ngäbe-Buglé'];
  const FIELD_IDS = { name: 'c_name', lastName: 'c_lastName', phone: 'c_phone', email: 'c_email',
    province: 'd_province', district: 'd_district', address: 'd_address' };

  let cfg = null;
  let delivery = 'retiro';
  let payment = '';
  let totals = null;
  let busy = false;
  let done = false;

  // ── Utilidades de UI ──
  function showBanner(type, html) {
    const b = $('coBanner');
    b.className = 'banner ' + type;
    b.innerHTML = html;
    b.hidden = false;
    b.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
  function hideBanner() { $('coBanner').hidden = true; }

  function clearErrors() {
    document.querySelectorAll('.field.invalid').forEach(f => f.classList.remove('invalid'));
    document.querySelectorAll('.field > .field-error').forEach(e => e.remove());
    ['payError', 'receiptError'].forEach(id => { $(id).hidden = true; });
  }
  function fieldError(id, msg) {
    const input = $(id);
    const wrap = input && input.closest('.field');
    if (!wrap) return;
    wrap.classList.add('invalid');
    const e = document.createElement('span');
    e.className = 'field-error';
    e.textContent = msg;
    wrap.appendChild(e);
  }

  // ── Opciones de entrega y pago ──
  function deliveryHint(d) {
    if (d.id !== 'domicilio') return '';
    const fee = cfg.shipping.homeFee;
    if (fee == null) return 'Costo de envío: se confirma por WhatsApp';
    const free = cfg.shipping.freeOver != null ? ` · Gratis desde ${C.money(cfg.shipping.freeOver)}` : '';
    return `Costo de envío: ${C.money(fee)}${free}`;
  }

  function renderChoices() {
    $('coDelivery').innerHTML = cfg.delivery.map(d => `
      <label class="choice"><input type="radio" name="delivery" value="${esc(d.id)}" ${d.id === delivery ? 'checked' : ''}>
        <span class="choice-body"><b>${esc(d.label)}</b>${deliveryHint(d) ? `<small>${esc(deliveryHint(d))}</small>` : ''}</span></label>`).join('');
    $('coPayment').innerHTML = cfg.payment.map(p => `
      <label class="choice"><input type="radio" name="payment" value="${esc(p.id)}" ${p.id === payment ? 'checked' : ''}>
        <span class="choice-body"><b>${esc(p.label)}</b></span></label>`).join('');
    $('d_province').innerHTML = '<option value="">Selecciona…</option>' + PROVINCES.map(p => `<option>${esc(p)}</option>`).join('');
  }

  function renderPayInfo() {
    const p = cfg.payment.find(x => x.id === payment);
    if (!p) { $('coPayInfo').innerHTML = ''; $('coUpload').hidden = true; return; }
    if (p.id === 'efectivo') {
      $('coPayInfo').innerHTML = '<div class="pay-info">Pagas en efectivo al retirar o cuando recibas tu pedido. Te escribiremos para coordinar.</div>';
    } else {
      $('coPayInfo').innerHTML = `<div class="pay-info"><b>Pago con ${esc(p.label)}</b>` +
        (p.instructions ? `<p class="pre">${esc(p.instructions)}</p>`
                        : '<p>Al confirmar el pedido te enviaremos los datos de pago por WhatsApp.</p>') +
        '<p>Podrás pagar después de confirmar; tu pedido queda reservado.</p></div>';
    }
    $('coUpload').hidden = !p.requiresReceipt;
  }

  function onDeliveryChange() {
    const d = cfg.delivery.find(x => x.id === delivery);
    $('coAddress').hidden = !(d && d.requiresAddress);
    renderSummary();
  }

  // ── Cuenta ──
  function renderAccount() {
    const u = C.session() && !C.isAdmin() ? C.currentUser() : null;
    $('coAccount').innerHTML = u
      ? `Comprando como <b>${esc(u.name)} ${esc(u.lastName)}</b>. Tus pedidos aparecerán en <a href="pagos.html">Mis pedidos</a>.`
      : `¿Ya tienes cuenta? <a href="acceso.html?next=checkout.html">Inicia sesión</a> para autocompletar tus datos y ver tus pedidos. O continúa como invitado: no necesitas cuenta.`;
  }

  function prefill() {
    const saved = C.get(C.keys.prefill, {});
    const u = C.session() && !C.isAdmin() ? C.currentUser() : null;
    const v = Object.assign({}, saved, u ? { name: u.name, lastName: u.lastName, phone: u.phone, email: u.email } : {});
    const map = { name: 'c_name', lastName: 'c_lastName', phone: 'c_phone', email: 'c_email',
      province: 'd_province', district: 'd_district', address: 'd_address', reference: 'd_reference' };
    Object.keys(map).forEach(k => { if (v[k] && $(map[k])) $(map[k]).value = v[k]; });
  }

  // ── Resumen ──
  function renderSummary() {
    const cart = C.cart();
    if (!cart.length && !done) { showEmpty(); return; }
    totals = LuxApi.totals(cfg, cart, delivery);
    const pct = Math.round((Number(cfg.taxRate) || 0) * 1000) / 10;
    const taxLabel = cfg.taxMode === 'included' ? `ITBMS incluido (${pct}%)` : `ITBMS (${pct}%)`;
    const ship = delivery !== 'domicilio' ? 'No aplica' : totals.shippingTbd ? 'Por confirmar' : totals.shipping > 0 ? C.money(totals.shipping) : 'Gratis';
    $('coSummary').innerHTML = `
      <h2>Tu pedido</h2>
      ${cart.map(i => `
        <div class="co-item">
          <div class="thumb">${i.image ? `<img src="${esc(i.image)}" alt="" loading="lazy">` : esc(i.emoji || '📦')}</div>
          <div>${esc(i.name)}<br><small>${i.qty} × ${C.money(i.price)}</small></div>
          <b>${C.money(i.price * i.qty)}</b>
        </div>`).join('')}
      <div class="sum-rows">
        <div><span>Subtotal</span><span>${C.money(totals.subtotal)}</span></div>
        <div><span>${taxLabel}</span><span>${C.money(totals.tax)}</span></div>
        <div><span>Envío</span><span>${ship}</span></div>
        <div class="sum-total"><span>Total</span><span>${C.money(totals.total)}</span></div>
      </div>
      ${totals.shippingTbd ? '<p class="sum-note">El costo del envío se confirma por WhatsApp antes de pagar y no está incluido en este total.</p>' : ''}
      ${cfg.offline ? '<p class="sum-note">No pudimos cargar la configuración de precios; el total final lo confirma el servidor.</p>' : ''}
      <a class="co-edit" href="compra.html">← Editar carrito</a>`;
    $('coSubmit').textContent = `Confirmar pedido · ${C.money(totals.total)}`;
  }

  function showEmpty() {
    $('coMain').hidden = true;
    $('coEmpty').hidden = false;
  }

  // ── Validación ──
  function validate() {
    clearErrors();
    let first = null;
    const bad = (id, msg) => { fieldError(id, msg); first = first || $(id); };
    const v = id => $(id).value.trim();

    if (v('c_name').length < 2) bad('c_name', 'Escribe tu nombre.');
    if (v('c_lastName').length < 2) bad('c_lastName', 'Escribe tu apellido.');
    if (v('c_phone').replace(/\D/g, '').length < 7) bad('c_phone', 'Escribe un teléfono válido.');
    if (v('c_email') && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v('c_email'))) bad('c_email', 'El correo no parece válido.');

    const d = cfg.delivery.find(x => x.id === delivery);
    if (d && d.requiresAddress) {
      if (!v('d_province')) bad('d_province', 'Elige la provincia.');
      if (!v('d_district')) bad('d_district', 'Escribe el distrito o corregimiento.');
      if (v('d_address').length < 5) bad('d_address', 'Escribe la dirección completa.');
    }
    if (!payment) {
      $('payError').textContent = 'Elige un método de pago.';
      $('payError').hidden = false;
      first = first || document.querySelector('input[name="payment"]');
    }
    if (first) { first.scrollIntoView({ behavior: 'smooth', block: 'center' }); first.focus({ preventScroll: true }); }
    return !first;
  }

  // ── Envío del pedido ──
  function customerData() {
    return { name: $('c_name').value.trim(), lastName: $('c_lastName').value.trim(),
      phone: $('c_phone').value.trim(), email: $('c_email').value.trim() };
  }
  function deliveryData() {
    return { method: delivery, province: $('d_province').value, district: $('d_district').value.trim(),
      address: $('d_address').value.trim(), reference: $('d_reference').value.trim() };
  }

  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    hideBanner();
    if (!validate()) return;

    busy = true;
    const btn = $('coSubmit');
    btn.disabled = true;
    btn.textContent = 'Enviando pedido…';

    let receipt = null;
    const file = $('c_receipt').files[0];
    if (file && !$('coUpload').hidden) {
      try { receipt = await LuxApi.fileToReceipt(file); }
      catch (err) {
        busy = false; btn.disabled = false; renderSummary();
        $('receiptError').textContent = err.message;
        $('receiptError').hidden = false;
        $('c_receipt').scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }
    }

    const res = await LuxApi.call('createOrder', {
      customer: customerData(), delivery: deliveryData(), payment: { method: payment },
      items: C.cart().map(i => ({ id: i.id, qty: i.qty })),
      notes: $('c_notes').value.trim(), expectedTotal: totals.total, hp: $('coHp').value, receipt
    }, { timeout: 60000 });

    busy = false;
    btn.disabled = false;
    if (res.ok) return onSuccess(res.order);
    renderSummary();
    await onError(res);
  }

  function fallbackWhatsApp() {
    const c = customerData(), d = deliveryData();
    const lines = C.cart().map(i => `• ${i.name} × ${i.qty} — ${C.money(i.price * i.qty)}`).join('\n');
    const where = d.method === 'domicilio' ? `${d.address}, ${d.district}, ${d.province}` : 'Retiro / punto de encuentro';
    const pay = (cfg.payment.find(p => p.id === payment) || {}).label || 'Por definir';
    return LuxOrders.waLink(`Hola! Quiero hacer este pedido (no pude enviarlo desde la web):\n\n${lines}\n\nTotal estimado: ${C.money(totals.total)}\nPago: ${pay}\nEntrega: ${where}\nNombre: ${c.name} ${c.lastName}\nTeléfono: ${c.phone}`);
  }

  async function onError(res) {
    const wa = `<br><a class="btn btn-sand btn-sm" target="_blank" rel="noopener" href="${fallbackWhatsApp()}">Enviar mi pedido por WhatsApp</a>`;
    switch (res.code) {
      case 'STOCK': {
        const list = (res.problems || []).map(p => {
          if (p.available > 0) { C.setQty(p.id, p.available); return `<li>${esc(p.name)}: solo quedan ${p.available}; ajustamos tu cantidad.</li>`; }
          C.remove(p.id); return `<li>${esc(p.name)}: se agotó y lo quitamos de tu carrito.</li>`;
        }).join('');
        showBanner('warn', `<b>Cambió la disponibilidad de algunos productos.</b><ul>${list}</ul>Revisa el total y confirma de nuevo.`);
        break;
      }
      case 'PRICE_CHANGED': {
        const cart = C.cart();
        cart.forEach(i => { const l = (res.lines || []).find(x => x.id === i.id); if (l) { i.price = l.price; i.stock = l.stock; } });
        C.saveCart(cart);
        try { sessionStorage.removeItem('lux_cfg'); } catch (e) { /* ok */ }
        cfg = await LuxApi.config();
        renderChoices(); onDeliveryChange(); renderPayInfo();
        showBanner('warn', '<b>Los precios o costos cambiaron.</b><br>Actualizamos tu resumen; revisa el nuevo total y confirma de nuevo.');
        break;
      }
      case 'VALIDATION': {
        if (res.field && FIELD_IDS[res.field]) { fieldError(FIELD_IDS[res.field], res.message); $(FIELD_IDS[res.field]).focus(); }
        showBanner('error', esc(res.message));
        break;
      }
      case 'RATE':
        showBanner('error', esc(res.message) + wa);
        break;
      default:
        showBanner('error', `<b>No pudimos registrar tu pedido.</b><br>${esc(res.message || 'Error desconocido')} Tu carrito sigue guardado: puedes reintentar o enviarlo por WhatsApp.${wa}`);
    }
  }

  // ── Pedido exitoso ──
  function onSuccess(order) {
    done = true;
    C.rememberOrder(order.number, order.customer.phone);
    const d = deliveryData();
    C.set(C.keys.prefill, Object.assign({}, customerData(), { province: d.province, district: d.district, address: d.address, reference: d.reference }));

    // Reflejar el stock vendido en el catálogo local
    if (typeof LuxwaveData !== 'undefined' && LuxwaveData.products) {
      order.items.forEach(i => {
        const p = LuxwaveData.products.find(x => x.id === i.id);
        if (p) { p.stock = Math.max(0, p.stock - i.qty); p.status = p.stock <= 0 ? 'agotado' : p.stock <= 5 ? 'bajo-stock' : 'disponible'; }
      });
      LuxwaveData.saveProducts();
    }
    C.saveCart([]);

    $('coMain').hidden = true;
    $('coEmpty').hidden = true;
    const needsReceipt = order.payment.requiresReceipt && !order.hasReceipt;
    const msg = `Hola! Hice el pedido ${order.number} por ${C.money(order.total)} (${order.payment.label}). ¿Me confirman, por favor?`;
    $('coDone').innerHTML = `
      <div class="co-done">
        <div class="success-mark" data-icon="check"></div>
        <h2>¡Pedido recibido!</h2>
        <p class="lead">Tu número de pedido es <b>${esc(order.number)}</b>. Guárdalo para consultar el estado.${order.customer.email ? ' También te enviamos un correo.' : ''}</p>
        ${LuxOrders.payInfoHTML(order)}
        <ol class="co-next">
          <li>${order.payment.method === 'efectivo' ? 'Te escribiremos para coordinar la entrega.' : 'Realiza el pago y conserva tu comprobante.'}</li>
          ${needsReceipt ? '<li>Sube tu comprobante aquí abajo (o desde “Mis pedidos”).</li>' : ''}
          <li>Confirmamos tu pedido y coordinamos la entrega contigo.</li>
        </ol>
        ${needsReceipt ? `
        <div class="upload" id="doneUpload">
          <label for="doneFile"><b>Subir comprobante</b></label>
          <input type="file" id="doneFile" accept="image/jpeg,image/png,image/webp,application/pdf">
          <button class="btn btn-primary btn-sm" id="doneSend" type="button" style="margin-top:10px">Enviar comprobante</button>
          <span class="field-error" id="doneErr" hidden></span>
        </div>` : (order.hasReceipt ? '<p class="banner warn" style="margin:12px 0">✓ Recibimos tu comprobante; lo estamos verificando.</p>' : '')}
        <div id="doneInvoice" style="margin-top:18px">${LuxOrders.invoiceHTML(order)}</div>
        <div class="co-actions">
          <a class="btn btn-sand" target="_blank" rel="noopener" href="${LuxOrders.waLink(msg)}">Escribir por WhatsApp</a>
          <button class="btn btn-ghost" id="donePrint" type="button">Imprimir factura</button>
          <a class="btn btn-ghost" href="pagos.html">Mis pedidos</a>
          <a class="btn btn-primary" href="productos.html">Seguir comprando</a>
        </div>
      </div>`;
    $('coDone').hidden = false;
    LuxIcons.hydrate($('coDone'));
    window.scrollTo({ top: 0, behavior: 'smooth' });

    $('donePrint').onclick = () => LuxOrders.print(order);
    const send = $('doneSend');
    if (send) send.onclick = async () => {
      const err = $('doneErr'); err.hidden = true;
      const file = $('doneFile').files[0];
      if (!file) { err.textContent = 'Elige un archivo primero.'; err.hidden = false; return; }
      send.disabled = true; send.textContent = 'Enviando…';
      try {
        const receipt = await LuxApi.fileToReceipt(file);
        const r = await LuxApi.call('attachReceipt', { number: order.number, contact: order.customer.phone, receipt }, { timeout: 60000 });
        if (!r.ok) throw new Error(r.message);
        $('doneUpload').outerHTML = '<p class="banner warn" style="margin:12px 0">✓ Recibimos tu comprobante; lo estamos verificando.</p>';
        $('doneInvoice').innerHTML = LuxOrders.invoiceHTML(r.order);
      } catch (e) {
        err.textContent = e.message || 'No se pudo enviar. Inténtalo de nuevo.'; err.hidden = false;
        send.disabled = false; send.textContent = 'Enviar comprobante';
      }
    };
  }

  // ── Arranque ──
  async function init() {
    if (!C.cart().length) { showEmpty(); return; }
    cfg = await LuxApi.config();
    payment = cfg.payment.length === 1 ? cfg.payment[0].id : '';
    renderChoices();
    prefill();
    renderAccount();
    renderPayInfo();
    $('coMain').hidden = false;
    onDeliveryChange();

    $('coDelivery').addEventListener('change', e => { if (e.target.name === 'delivery') { delivery = e.target.value; onDeliveryChange(); } });
    $('coPayment').addEventListener('change', e => { if (e.target.name === 'payment') { payment = e.target.value; $('payError').hidden = true; renderPayInfo(); } });
    $('coForm').addEventListener('submit', submit);
    window.addEventListener('lux:cart', () => { if (!done && !busy) renderSummary(); });

    // Avisos de precios/stock detectados al sincronizar con el catálogo
    const warnChanges = ch => {
      if (done || !ch || !ch.length) return;
      showBanner('warn', `<b>Actualizamos tu carrito:</b><ul>${ch.map(c => `<li>${esc(C.describeChange(c))}</li>`).join('')}</ul>`);
    };
    warnChanges(window.LuxLayout && LuxLayout.lastCartChanges);
    window.addEventListener('lux:cart-changes', e => warnChanges(e.detail));
  }
  init();
})();

