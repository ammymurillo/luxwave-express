// Catálogo de productos. Las imágenes se cargan desde Supabase Storage.
const LuxCatalog = {
  CATEGORY_EMOJI: { celulares: '📱', laptops: '💻', tablets: '📲', monitores: '🖥️', accesorios: '🎧' },
  emojiForCategory(cat) { return this.CATEGORY_EMOJI[cat] || '📦'; },
  toImageUrl(url) {
    const value = String(url || '').trim();
    return /^https:\/\//i.test(value) ? value : '';
  },
  productVisualHTML(product, extraStyle = '') {
    const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
    const emoji = product.emoji || this.emojiForCategory(product.category);
    const fallback = `<span class='product-visual-emoji'>${esc(emoji)}</span>`;
    if (!product.image) return fallback;
    return `<img src="${esc(product.image)}" alt="${esc(product.name)}" loading="lazy" decoding="async" style="width:100%;height:100%;object-fit:cover;${extraStyle}" onerror="this.outerHTML=&quot;${fallback.replace(/"/g, '&quot;')}&quot;">`;
  }
};

