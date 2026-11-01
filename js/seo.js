// ═══════════════════════════════════════════════════════════
// LUXWAVE EXPRESS · Datos estructurados (schema.org) del catálogo
// Google los usa para entender productos, precio y disponibilidad.
// Se generan desde el catálogo de Supabase al cargar la página.
// ═══════════════════════════════════════════════════════════
const LuxSeo = {
  condition(text) {
    if (/nuevo/i.test(text)) return 'https://schema.org/NewCondition';
    if (/reacond/i.test(text)) return 'https://schema.org/RefurbishedCondition';
    if (/usado/i.test(text)) return 'https://schema.org/UsedCondition';
    return undefined;
  },

  setProducts(products) {
    if (!products || !products.length) return;
    const pageUrl = location.origin + location.pathname;
    const items = products.slice(0, 100).map((p, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      item: {
        '@type': 'Product',
        name: p.name,
        description: String(p.shortDesc || p.description || '').slice(0, 300) || undefined,
        sku: String(p.id),
        category: p.category,
        image: LuxCommerce.safeUrl(p.image) || undefined,
        itemCondition: this.condition(p.condition),
        offers: {
          '@type': 'Offer',
          price: Number(p.price).toFixed(2),
          priceCurrency: 'USD',
          availability: LuxCommerce.canBuy(p) ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
          url: pageUrl,
          seller: { '@type': 'Organization', name: 'Luxwave Express' }
        }
      }
    }));
    let tag = document.getElementById('lux-ld-products');
    if (!tag) {
      tag = document.createElement('script');
      tag.type = 'application/ld+json';
      tag.id = 'lux-ld-products';
      document.head.appendChild(tag);
    }
    // "<" se escapa para que un nombre de producto nunca pueda cerrar la etiqueta <script>
    tag.textContent = JSON.stringify({ '@context': 'https://schema.org', '@type': 'ItemList', itemListElement: items }).replace(/</g, '\\u003c');
  }
};


