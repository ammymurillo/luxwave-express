// ═══════════════════════════════════════════════════════════
// LUXWAVE EXPRESS · Componentes de pedido compartidos
// (checkout, "Mis pedidos" y panel admin)
// ═══════════════════════════════════════════════════════════
const LuxOrders = (function () {
  const C = LuxCommerce;
  const esc = C.esc.bind(C);

  const slug = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

  const badge = status => `<span class="ord-status st-${slug(status)}">${esc(status)}</span>`;

  const pct = o => Math.round((Number(o.taxRate) || 0) * 1000) / 10;
  const taxLabel = o => o.taxMode === 'included' ? `ITBMS incluido (${pct(o)}%)` : `ITBMS (${pct(o)}%)`;

  function deliveryText(o) {
    if (o.delivery.method !== 'domicilio') return 'Retiro / punto de encuentro (lo coordinamos por WhatsApp)';
    const d = o.delivery;
    return `${d.address}, ${d.district}, ${d.province}${d.reference ? ' — ' + d.reference : ''}`;
  }

  function shippingText(o) {
    if (o.delivery.method !== 'domicilio') return 'No aplica';
    if (o.shippingTbd) return 'Por confirmar';
    return o.shipping > 0 ? C.money(o.shipping) : 'Gratis';
  }

  // Factura / detalle del pedido
  function invoiceHTML(o) {
    return `
    <div class="ord-invoice">
      <div class="ord-head">
        <div><div class="ord-brand">LUXWAVE EXPRESS</div><div class="ord-sub">Panamá</div></div>
        <div class="ord-headr"><b>${esc(o.number)}</b><div class="ord-sub">${esc(o.createdAt)}</div>${badge(o.status)}</div>
      </div>
      <div class="ord-meta">
        <div><span>Cliente</span>${esc(o.customer.name)} ${esc(o.customer.lastName)}<br>${esc(o.customer.phone)}${o.customer.email ? '<br>' + esc(o.customer.email) : ''}</div>
        <div><span>Entrega</span>${esc(deliveryText(o))}</div>
        <div><span>Pago</span>${esc(o.payment.label)}</div>
      </div>
      <div class="ord-items">
        ${o.items.map(i => `<div class="ord-line"><span>${esc(i.name)} <em>× ${i.qty}</em></span><b>${C.money(i.total)}</b></div>`).join('')}
      </div>
      <div class="ord-totals">
        <div><span>Subtotal</span><span>${C.money(o.subtotal)}</span></div>
        <div><span>${taxLabel(o)}</span><span>${C.money(o.tax)}</span></div>
        <div><span>Envío</span><span>${shippingText(o)}</span></div>
        <div class="ord-grand"><span>Total</span><span>${C.money(o.total)}</span></div>
      </div>
      ${o.shippingTbd ? '<p class="ord-note">El costo de envío se confirma por WhatsApp antes de pagar y no está incluido en el total.</p>' : ''}
      ${o.notes ? `<p class="ord-note"><b>Notas:</b> ${esc(o.notes)}</p>` : ''}
    </div>`;
  }

  // Instrucciones para pagar (las define el dueño en el backend)
  function payInfoHTML(o) {
    const txt = o.payment.instructions;
    if (o.payment.method === 'efectivo') {
      return '<div class="pay-info"><b>Pago en efectivo</b><p>Pagas al retirar o cuando recibas tu pedido. Te escribiremos para coordinar.</p></div>';
    }
    return `<div class="pay-info"><b>Cómo pagar con ${esc(o.payment.label)}</b>` +
      (txt ? `<p class="pre">${esc(txt)}</p>`
           : '<p>Te enviaremos los datos de pago por WhatsApp. También puedes escribirnos tú.</p>') +
      `<p>Total a pagar: <b>${C.money(o.total)}</b>${o.shippingTbd ? ' (+ envío por confirmar)' : ''}. Indica el número <b>${esc(o.number)}</b> en el concepto.</p></div>`;
  }

  function waLink(text) {
    return `https://wa.me/${C.contact.whatsapp}?text=${encodeURIComponent(text)}`;
  }

  // Imprime solo la factura (sin menús ni fondo oscuro)
  function print(o) {
    let root = document.getElementById('printRoot');
    if (!root) { root = document.createElement('div'); root.id = 'printRoot'; document.body.appendChild(root); }
    root.innerHTML = invoiceHTML(o);
    const clear = () => { root.innerHTML = ''; window.removeEventListener('afterprint', clear); };
    window.addEventListener('afterprint', clear);
    window.print();
  }

  return { slug, badge, invoiceHTML, payInfoHTML, deliveryText, shippingText, taxLabel, waLink, print };
})();

