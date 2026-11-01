// ═══════════════════════════════════════════════════════════
// LUXWAVE EXPRESS · Página de inicio
// Carrusel de destacados (el modal de producto vive en product-modal.js)
// ═══════════════════════════════════════════════════════════
const GAP = 24;
let carouselIndex = 0;
let carouselItems = [];
let carouselTimer = null;
let carouselPaused = false;

const esc = LuxCommerce.esc.bind(LuxCommerce);

document.addEventListener('DOMContentLoaded', () => {
  renderCarouselSkeleton();
  LuxwaveData.onProductsReady(() => {
    buildCarousel();
    const stat = document.getElementById('heroProductsStat');
    if (stat) stat.textContent = String(LuxwaveData.products.length);
  });
});

// Placeholder mientras llega el catálogo
function renderCarouselSkeleton() {
  const track = document.getElementById('carouselTrack');
  if (!track) return;
  track.innerHTML = Array.from({ length: 4 }, () => `
    <div class="carousel-card skeleton-card" aria-hidden="true">
      <div class="carousel-card-emoji sk"></div>
      <div class="carousel-card-body">
        <div class="sk sk-line w30"></div>
        <div class="sk sk-line w80"></div>
        <div class="sk sk-line w40"></div>
      </div>
    </div>`).join('');
}

function buildCarousel() {
  const track = document.getElementById('carouselTrack');
  if (!track) return;
  carouselItems = LuxwaveData.products.filter(p => p.featured);

  // Sin destacados: ocultar la sección en lugar de dejarla vacía
  if (!carouselItems.length) {
    const section = track.closest('section');
    if (section) section.hidden = true;
    return;
  }

  track.innerHTML = carouselItems.map(p => `
    <div class="carousel-card" onclick="openProductModal(${p.id})" role="button" tabindex="0"
         onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();openProductModal(${p.id})}"
         aria-label="Ver ${esc(p.name)}">
      <div class="carousel-card-emoji">
        ${LuxCatalog.productVisualHTML(p)}
        <div class="carousel-card-badge">${getStatusBadge(p.status)}</div>
      </div>
      <div class="carousel-card-body">
        <div class="carousel-card-cat">${esc(p.category)}</div>
        <div class="carousel-card-name">${esc(p.name)}</div>
        <div class="carousel-card-footer">
          <span class="carousel-card-price">${formatPrice(p.price)}</span>
          ${p.new ? '<span class="badge badge-blue">Nuevo</span>' : ''}
        </div>
      </div>
    </div>`).join('');

  const wrap = track.closest('.carousel-track-wrap') || track.parentElement;
  document.getElementById('carouselPrev').addEventListener('click', () => { goToSlide(carouselIndex - 1, true); });
  document.getElementById('carouselNext').addEventListener('click', () => { goToSlide(carouselIndex + 1, true); });

  // Pausa al interactuar
  wrap.addEventListener('mouseenter', () => { carouselPaused = true; });
  wrap.addEventListener('mouseleave', () => { carouselPaused = false; });

  // Swipe en móvil
  let startX = null;
  wrap.addEventListener('touchstart', e => { startX = e.touches[0].clientX; carouselPaused = true; }, { passive: true });
  wrap.addEventListener('touchend', e => {
    if (startX !== null) {
      const dx = e.changedTouches[0].clientX - startX;
      if (Math.abs(dx) > 50) goToSlide(carouselIndex + (dx < 0 ? 1 : -1), true);
    }
    startX = null;
    carouselPaused = false;
  });

  // Recalcular al cambiar el tamaño de pantalla
  let resizeTimer;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(updateCarousel, 150);
  });

  carouselIndex = 0;
  updateCarousel();

  // Auto-avance (una sola vez, se pausa con hover/touch)
  clearInterval(carouselTimer);
  carouselTimer = setInterval(() => {
    if (!carouselPaused && !document.hidden) goToSlide(carouselIndex + 1);
  }, 5000);
}

// Cuántas tarjetas caben a la vez
function perView() {
  const wrap = document.querySelector('.carousel-track-wrap');
  const card = document.querySelector('#carouselTrack .carousel-card');
  if (!wrap || !card) return 1;
  return Math.max(1, Math.floor((wrap.offsetWidth + GAP) / (card.offsetWidth + GAP)));
}
function maxIndex() { return Math.max(0, carouselItems.length - perView()); }

// Navega con vuelta al inicio al pasar el final
function goToSlide(idx) {
  const max = maxIndex();
  if (idx > max) idx = 0;
  if (idx < 0) idx = max;
  carouselIndex = idx;
  updateCarousel();
}

function updateCarousel() {
  const track = document.getElementById('carouselTrack');
  const dots = document.getElementById('carouselDots');
  const card = track && track.querySelector('.carousel-card');
  if (!track || !card) return;

  const max = maxIndex();
  carouselIndex = Math.min(carouselIndex, max);
  track.style.transform = `translateX(-${carouselIndex * (card.offsetWidth + GAP)}px)`;

  // Un punto por posición posible (no por producto)
  if (dots) {
    if (dots.children.length !== max + 1) {
      dots.innerHTML = Array.from({ length: max + 1 }, (_, i) =>
        `<button type="button" class="carousel-dot" aria-label="Ir a la posición ${i + 1}" onclick="goToSlide(${i})"></button>`).join('');
    }
    dots.hidden = max === 0;
    [...dots.children].forEach((d, i) => d.classList.toggle('active', i === carouselIndex));
  }
  // Sin desplazamiento posible: ocultar flechas
  ['carouselPrev', 'carouselNext'].forEach(id => {
    const b = document.getElementById(id);
    if (b) b.style.visibility = max === 0 ? 'hidden' : 'visible';
  });
}



