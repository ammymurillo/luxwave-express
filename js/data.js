// LUXWAVE EXPRESS · catálogo en Supabase
const LuxwaveData = {
  products: [], productsReady:false, _readyCallbacks:[], loadFailed:false,
  onProductsReady(cb) { if (this.productsReady) cb(); else this._readyCallbacks.push(cb); },
  contact: LuxCommerce.contact,
  mapProduct(row) { return { id:Number(row.id), name:row.name, category:row.category, emoji:LuxCatalog.emojiForCategory(row.category), price:Number(row.price), originalPrice:row.original_price == null ? null : Number(row.original_price), status:row.status, condition:row.condition, stock:Number(row.stock), shortDesc:row.short_desc || '', description:row.description || '', specs:Array.isArray(row.specs) ? row.specs : [], featured:!!row.featured, new:!!row.is_new, image:row.image_url || '', images:Array.isArray(row.images) ? row.images : [] }; },
  async loadProducts() {
    try {
      const client=await LuxSupabase.client();
      const {data,error}=await client.from('products').select('*').order('id');
      if(error) throw error;
      this.products=(data||[]).map(row=>this.mapProduct(row));
      this.loadFailed=false;
    } catch(err) {
      console.error('Supabase catálogo:',err);
      this.products=[]; this.loadFailed=true;
    }
    this.productsReady=true; this._readyCallbacks.splice(0).forEach(cb=>cb());
    window.dispatchEvent(new CustomEvent('lux:products-loaded',{detail:{ok:!this.loadFailed,count:this.products.length}}));
  },
 async uploadImages(productId, images) {
  const client = await LuxSupabase.client();
  const out = [];

  for (const image of images) {
    const value = String(image || '');

    // Conserva las imágenes que ya tienen una URL.
    if (/^https:\/\//i.test(value)) {
      out.push(value);
      continue;
    }

    if (!value.startsWith('data:image/')) continue;

    const comma = value.indexOf(',');
    if (comma === -1) {
      throw new Error('No se pudo leer la imagen.');
    }

    const header = value.slice(0, comma);
    const encoded = value.slice(comma + 1);
    const match = header.match(
      /^data:(image\/(?:jpeg|png|webp|gif));base64$/i
    );

    if (!match || !encoded) {
      throw new Error('Sube una imagen JPG, PNG, WebP o GIF válida.');
    }

    const mime = match[1].toLowerCase();
    const binary = atob(encoded);
    const bytes = new Uint8Array(binary.length);

    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }

    const blob = new Blob([bytes], { type: mime });

    if (blob.size > 4 * 1024 * 1024) {
      throw new Error('Cada imagen debe pesar menos de 4 MB.');
    }

    const ext = {
      'image/jpeg': 'jpg',
      'image/png': 'png',
      'image/webp': 'webp',
      'image/gif': 'gif'
    }[mime];

    const path = `${productId}/${crypto.randomUUID()}.${ext}`;
    const { error } = await client.storage
      .from('product-images')
      .upload(path, blob, { contentType: mime, upsert: false });

    if (error) throw error;

    const publicUrl = client.storage
      .from('product-images')
      .getPublicUrl(path).data.publicUrl;

    out.push(publicUrl);
  }

  return out;
}
  },
  rowFor(product) { return { name:product.name, category:product.category, price:product.price, original_price:product.originalPrice, status:product.status, condition:product.condition, stock:product.stock, short_desc:product.shortDesc, description:product.description, specs:product.specs, featured:product.featured, is_new:product.new, image_url:product.image, images:product.images }; },
  async addProduct(product) {
    try {
      const client=await LuxSupabase.client();
      const initial={...product,image:'',images:[]};
      const {data,error}=await client.from('products').insert(this.rowFor(initial)).select('*').single();
      if(error) throw error;
      const images=await this.uploadImages(data.id,product.images|| (product.image?[product.image]:[]));
      const {data:updated,error:updateError}=await client.from('products').update({image_url:images[0]||'',images}).eq('id',data.id).select('*').single();
      if(updateError) throw updateError;
      const full=this.mapProduct(updated); this.products.push(full); this.saveProducts();
      return {id:full.id,synced:true};
    } catch(err) { console.error(err); showToast(err.message||'No se pudo guardar el producto en Supabase.','error'); return {synced:false}; }
  },
  async updateProduct(id,updates) {
    try {
      const old=this.products.find(p=>p.id===id); if(!old) throw new Error('Producto no encontrado.');
      const images=await this.uploadImages(id,updates.images|| (updates.image?[updates.image]:[]));
      const merged={...old,...updates,image:images[0]||'',images};
      const client=await LuxSupabase.client();
      const {data,error}=await client.from('products').update(this.rowFor(merged)).eq('id',id).select('*').single();
      if(error) throw error;
      this.products=this.products.map(p=>p.id===id?this.mapProduct(data):p); this.saveProducts();
      return {synced:true};
    } catch(err) { console.error(err); showToast(err.message||'No se pudo actualizar en Supabase.','error'); return {synced:false}; }
  },
  saveProducts() { try { localStorage.setItem('lux_products',JSON.stringify(this.products)); } catch(_){} },
  async deleteProduct(id) {
    try {
      const client=await LuxSupabase.client(); const {error}=await client.from('products').delete().eq('id',id);
      if(error) throw error;
      this.products=this.products.filter(p=>p.id!==id); this.saveProducts(); return {synced:true};
    } catch(err) { console.error(err); showToast(err.message||'No se pudo eliminar en Supabase.','error'); return {synced:false}; }
  }
};
LuxwaveData.loadProducts();

function formatPrice(price) { return new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(price); }
function getStatusBadge(status) { return ({disponible:'<span class="badge badge-success">Disponible</span>','bajo-stock':'<span class="badge badge-warning">Bajo Stock</span>',agotado:'<span class="badge badge-danger">Agotado</span>'})[status]||''; }
function openWhatsApp(phone,message='') { window.open(`https://wa.me/${phone}?text=${encodeURIComponent(message)}`,'_blank'); }
function initScrollReveal() { const els=document.querySelectorAll('.reveal'); if(!('IntersectionObserver'in window)||window.matchMedia('(prefers-reduced-motion: reduce)').matches){els.forEach(el=>el.classList.remove('reveal'));return;} const observer=new IntersectionObserver(entries=>entries.forEach(el=>{if(el.isIntersecting){el.target.classList.add('animate-fadeInUp');el.target.classList.remove('reveal');observer.unobserve(el.target);}}),{threshold:.1}); els.forEach(el=>observer.observe(el)); }
document.addEventListener('DOMContentLoaded',()=>setTimeout(initScrollReveal,100));

