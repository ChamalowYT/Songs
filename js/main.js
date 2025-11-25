/**
 * SOS COMPAGNON - MAIN JAVASCRIPT
 * Enhanced with error handling, analytics, and accessibility
 */

// ===== UTILITY FUNCTIONS =====

/**
 * Sanitize HTML to prevent XSS
 */
function sanitizeHTML(str) {
  const temp = document.createElement('div');
  temp.textContent = str;
  return temp.innerHTML;
}

/**
 * Track events with Google Analytics
 */
function trackEvent(category, action, label) {
  if (typeof gtag !== 'undefined') {
    gtag('event', action, {
      'event_category': category,
      'event_label': label
    });
  }
}

/**
 * Show user notifications
 */
function showNotification(message, type = 'info') {
  console.log(`[${type.toUpperCase()}] ${message}`);
  // Could be extended to show toast notifications
}

// ===== PROMO BANNER MANAGEMENT =====
(function() {
  const banner = document.getElementById('promoBanner');
  const closeBtn = document.getElementById('closeBanner');
  const body = document.body;

  if (!banner || !closeBtn) return;

  // Check if banner was closed before
  const bannerClosed = localStorage.getItem('promoBannerClosed');

  if (!bannerClosed) {
    body.classList.add('has-promo-banner');
  } else {
    banner.style.display = 'none';
  }

  closeBtn.addEventListener('click', () => {
    banner.style.display = 'none';
    body.classList.remove('has-promo-banner');
    localStorage.setItem('promoBannerClosed', 'true');
    trackEvent('Banner', 'close', 'Promo Banner');
  });
})();

// ===== NAVIGATION =====
const nav = document.getElementById('mainNav');
let lastScroll = 0;

function onScroll() {
  const currentScroll = window.scrollY;

  if (currentScroll > 20) {
    nav?.classList.add('scrolled');
  } else {
    nav?.classList.remove('scrolled');
  }

  lastScroll = currentScroll;
}

window.addEventListener('scroll', onScroll, { passive: true });
onScroll();

// Mobile menu
const mobileBtn = document.getElementById('mobileTrigger');
const navLinks = document.getElementById('navLinks');
const navBackdrop = document.getElementById('navBackdrop');

function closeMenu() {
  mobileBtn?.classList.remove('open');
  navLinks?.classList.remove('show');
  navBackdrop?.classList.remove('show');
  mobileBtn?.setAttribute('aria-expanded', 'false');
}

function toggleMenu() {
  const isOpen = mobileBtn?.classList.toggle('open');
  navLinks?.classList.toggle('show');
  navBackdrop?.classList.toggle('show');
  mobileBtn?.setAttribute('aria-expanded', isOpen ? 'true' : 'false');

  if (isOpen) {
    trackEvent('Navigation', 'open_mobile_menu', 'Mobile Menu');
  }
}

mobileBtn?.addEventListener('click', toggleMenu);
navBackdrop?.addEventListener('click', closeMenu);

// Close menu on navigation
document.querySelectorAll('#navLinks a').forEach(a => {
  a.addEventListener('click', () => {
    closeMenu();
    trackEvent('Navigation', 'click', a.textContent.trim());
  });
});

// Close menu on window resize
window.addEventListener('resize', () => {
  if (window.matchMedia('(min-width: 901px)').matches) {
    closeMenu();
  }
});

// ===== "VOIR PLUS" TOGGLE =====
function toggleMore() {
  const menu = document.getElementById('moreMenu');
  const btn = document.querySelector('.see-more-btn');

  if (!menu || !btn) return;

  const isOpen = menu.classList.toggle('open');
  btn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
  menu.setAttribute('aria-hidden', !isOpen ? 'true' : 'false');

  if (isOpen) {
    trackEvent('Hero', 'expand_more_menu', 'See More Button');
  }
}

// ===== ANIMATE ON SCROLL =====
const animateOnScroll = () => {
  const elements = document.querySelectorAll('.animate-on-scroll');

  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
      }
    });
  }, {
    threshold: 0.1,
    rootMargin: '0px 0px -50px 0px'
  });

  elements.forEach(el => observer.observe(el));
};

// ===== KPI COUNTERS =====

/**
 * Fetch total count from API endpoint
 */
async function getTotal(url, params = {}) {
  const u = new URL(url, location.origin);
  u.searchParams.set('limit', '1');
  u.searchParams.set('offset', '0');

  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') {
      u.searchParams.set(k, v);
    }
  });

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000);

    const res = await fetch(u.toString(), {
      headers: { 'Accept': 'application/json' },
      signal: controller.signal
    });

    clearTimeout(timeoutId);

    if (!res.ok) throw new Error('HTTP ' + res.status);

    const data = await res.json();
    return Number(data.total || 0);
  } catch (error) {
    console.error('Error fetching total:', error);
    return 0;
  }
}

/**
 * Update KPI counters with animation
 */
async function updateCounters() {
  try {
    const [perdus, apercus] = await Promise.all([
      getTotal('/api/animals.php', { status: 'perdu' }),
      getTotal('/api/sightings.php')
    ]);

    const total = perdus + apercus;

    // Animate numbers
    animateNumber('kpi-total', total);
    animateNumber('kpi-perdus', perdus);
    animateNumber('kpi-apercus', apercus);

    trackEvent('Stats', 'load_success', `Total: ${total}`);
  } catch (e) {
    console.error('Error updating counters:', e);
    trackEvent('Stats', 'load_error', e.message);
  }
}

/**
 * Animate number counter
 */
function animateNumber(id, target) {
  const el = document.getElementById(id);
  if (!el) return;

  const duration = 1500;
  const start = parseInt(el.textContent) || 0;
  const increment = (target - start) / (duration / 16);
  let current = start;

  const timer = setInterval(() => {
    current += increment;
    if ((increment > 0 && current >= target) || (increment < 0 && current <= target)) {
      el.textContent = target.toString();
      clearInterval(timer);
    } else {
      el.textContent = Math.floor(current).toString();
    }
  }, 16);
}

// ===== LOST PETS CAROUSEL =====

class PetsCarousel {
  constructor() {
    this.track = document.getElementById('carouselTrack');
    this.wrapper = document.getElementById('carouselWrapper');
    this.dotsContainer = document.getElementById('carouselDots');
    this.prevBtn = document.getElementById('carouselPrev');
    this.nextBtn = document.getElementById('carouselNext');

    if (!this.track || !this.wrapper) {
      console.warn('Carousel elements not found');
      return;
    }

    this.currentIndex = 0;
    this.pets = [];
    this.autoPlayInterval = null;
    this.cardsPerView = this.getCardsPerView();

    // Drag & Swipe variables
    this.isDragging = false;
    this.startX = 0;
    this.currentX = 0;
    this.dragOffset = 0;
    this.startScrollLeft = 0;
    this.clickThreshold = 10;
    this.hasMoved = false;

    console.log('🎠 Carousel initialized with swipe support');
    this.init();
  }

  getCardsPerView() {
    const width = window.innerWidth;
    if (width <= 768) return 2;
    if (width <= 1024) return 3;
    return 5;
  }

  async init() {
    console.log('🔄 Loading animals...');
    await this.loadPets();
    this.setupEventListeners();
    this.setupDragAndSwipe();
    this.startAutoPlay();

    window.addEventListener('resize', () => {
      const newCardsPerView = this.getCardsPerView();
      if (newCardsPerView !== this.cardsPerView) {
        this.cardsPerView = newCardsPerView;
        this.currentIndex = 0;
        this.updateCarousel();
      }
    });
  }

  toAbsUrl(u) {
    if (!u) return 'img/logo.png';
    try {
      const url = new URL(u, window.location.origin);
      if (location.protocol === 'https:' && url.protocol !== 'https:') {
        url.protocol = 'https:';
      }
      return url.toString();
    } catch {
      return u;
    }
  }

  formatDateFR(s) {
    if (!s) return '';
    const match = String(s).match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!match) return s;
    const d = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
    return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
  }

  normalize(s) {
    return (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  }

  async loadPets() {
    const loadingEl = this.track.querySelector('.carousel-loading');

    try {
      const url = new URL('./api/animals.php', window.location.origin);
      url.searchParams.set('status', 'perdu');
      url.searchParams.set('limit', '20');
      url.searchParams.set('offset', '0');

      console.log('📡 Fetching from:', url.toString());

      // Timeout après 10 secondes
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 10000);

      const response = await fetch(url.toString(), {
        headers: { 'Accept': 'application/json' },
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      console.log('📥 Response status:', response.status);

      if (!response.ok) {
        throw new Error(`API error: ${response.status}`);
      }

      const data = await response.json();
      console.log('📦 Data received:', data);

      const items = data.items || [];
      console.log('🐾 Number of animals:', items.length);

      if (items.length === 0) {
        this.track.innerHTML = `
          <div class="carousel-empty">
            <span style="font-size: 3rem">🐾</span>
            <p>Aucun animal perdu actuellement</p>
            <a href="animaux" class="btn btn-ghost">Voir tous les animaux</a>
          </div>
        `;
        trackEvent('Carousel', 'no_animals', 'Empty State');
        return;
      }

      this.pets = items.map((item, index) => {
        const lat = item.lat != null ? item.lat : (item.latitude != null ? item.latitude : null);
        const lng = item.lng != null ? item.lng : (item.longitude != null ? item.longitude : null);

        return {
          name: sanitizeHTML(item.name || 'Animal'),
          type: sanitizeHTML(item.type || ''),
          ville: sanitizeHTML(item.ville || 'Ville inconnue'),
          date: item.date_perte || '',
          imageUrl: item.image_file || '',
          lat: lat !== undefined && lat !== null ? Number(lat) : null,
          lng: lng !== undefined && lng !== null ? Number(lng) : null
        };
      });

      console.log('✅ Animals converted:', this.pets.length);

      this.renderPets();
      this.renderDots();

      trackEvent('Carousel', 'load_success', `${this.pets.length} animals`);

    } catch (error) {
      console.error('❌ Error loading carousel:', error);

      let message = 'Une erreur est survenue';
      if (error.name === 'AbortError') {
        message = 'La requête a pris trop de temps';
      } else if (!navigator.onLine) {
        message = 'Pas de connexion Internet';
      }

      this.track.innerHTML = `
        <div class="carousel-error">
          <span style="font-size: 3rem">⚠️</span>
          <p>${message}</p>
          <button class="btn btn-ghost" onclick="location.reload()">Réessayer</button>
        </div>
      `;

      trackEvent('Carousel', 'load_error', error.message);
    }
  }

  renderPets() {
    console.log('🎨 Rendering', this.pets.length, 'animals');

    this.track.innerHTML = this.pets.map((pet, index) => {
      let imageUrl = this.toAbsUrl(pet.imageUrl);

      if (location.protocol === 'https:' && /^http:\/\//i.test(imageUrl)) {
        imageUrl = '/img/proxy.php?u=' + encodeURIComponent(imageUrl);
      }

      const date = this.formatDateFR(pet.date);
      const typeNorm = this.normalize(pet.type);
      const icon = typeNorm === 'chien' ? '🐶' :
                   typeNorm === 'chat' ? '🐱' : '🐾';

      const encodedName = encodeURIComponent(pet.name);

      return `
        <div class="pet-card" data-href="/animaux#${encodedName}" role="button" tabindex="0" aria-label="Voir ${pet.name}, ${pet.type}">
          <div class="pet-card-image">
            <img src="${imageUrl}" alt="${pet.name}" loading="lazy" onerror="this.src='img/logo.png'" decoding="async">
            <span class="pet-status-badge" aria-label="Statut: Perdu">Perdu</span>
          </div>
          <div class="pet-card-content">
            <h3 class="pet-card-title">
              <span class="icon" aria-hidden="true">${icon}</span>
              <span>${pet.name}</span>
            </h3>
            <div class="pet-card-breed">${pet.type ? pet.type.charAt(0).toUpperCase() + pet.type.slice(1) : 'Animal'}</div>
            <div class="pet-card-location">📍 ${pet.ville}</div>
            <div class="pet-card-date">${date}</div>
          </div>
        </div>
      `;
    }).join('');

    console.log('✅ HTML rendered in track');
  }

  renderDots() {
    if (!this.dotsContainer) return;

    const totalPages = Math.ceil(this.pets.length / this.cardsPerView);
    console.log('🔵 Dots:', totalPages, 'pages');

    this.dotsContainer.innerHTML = Array.from({ length: totalPages }, (_, i) =>
      `<button class="carousel-dot ${i === 0 ? 'active' : ''}"
              data-index="${i}"
              aria-label="Page ${i + 1}"
              role="tab"
              aria-selected="${i === 0}"></button>`
    ).join('');

    this.dotsContainer.querySelectorAll('.carousel-dot').forEach(dot => {
      dot.addEventListener('click', () => {
        this.currentIndex = parseInt(dot.dataset.index);
        this.updateCarousel(true);
        this.resetAutoPlay();
        trackEvent('Carousel', 'dot_click', `Page ${this.currentIndex + 1}`);
      });
    });
  }

  setupEventListeners() {
    this.prevBtn?.addEventListener('click', () => {
      this.prev();
      this.resetAutoPlay();
      trackEvent('Carousel', 'nav_click', 'Previous');
    });

    this.nextBtn?.addEventListener('click', () => {
      this.next();
      this.resetAutoPlay();
      trackEvent('Carousel', 'nav_click', 'Next');
    });

    // Pause on hover
    this.wrapper?.addEventListener('mouseenter', () => this.stopAutoPlay());
    this.wrapper?.addEventListener('mouseleave', () => {
      if (!this.isDragging) this.startAutoPlay();
    });
  }

  setupDragAndSwipe() {
    // Mouse events
    this.wrapper.addEventListener('mousedown', this.onDragStart.bind(this));
    this.wrapper.addEventListener('mousemove', this.onDragMove.bind(this));
    this.wrapper.addEventListener('mouseup', this.onDragEnd.bind(this));
    this.wrapper.addEventListener('mouseleave', this.onDragEnd.bind(this));

    // Touch events
    this.wrapper.addEventListener('touchstart', this.onDragStart.bind(this), { passive: true });
    this.wrapper.addEventListener('touchmove', this.onDragMove.bind(this), { passive: false });
    this.wrapper.addEventListener('touchend', this.onDragEnd.bind(this));

    // Click and keyboard on cards
    this.track.addEventListener('click', this.handleCardClick.bind(this));
    this.track.addEventListener('keydown', this.handleCardKeydown.bind(this));

    console.log('👆 Drag & Swipe configured');
  }

  handleCardClick(e) {
    if (this.hasMoved) {
      e.preventDefault();
      e.stopPropagation();
      return;
    }

    const card = e.target.closest('.pet-card');
    if (card && card.dataset.href) {
      trackEvent('Carousel', 'card_click', card.querySelector('.pet-card-title span:last-child')?.textContent || 'Unknown');
      window.location.href = card.dataset.href;
    }
  }

  handleCardKeydown(e) {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      const card = e.target.closest('.pet-card');
      if (card && card.dataset.href) {
        trackEvent('Carousel', 'card_keyboard', card.querySelector('.pet-card-title span:last-child')?.textContent || 'Unknown');
        window.location.href = card.dataset.href;
      }
    }
  }

  onDragStart(e) {
    this.isDragging = true;
    this.hasMoved = false;
    this.startX = e.type.includes('mouse') ? e.pageX : e.touches[0].pageX;
    this.currentX = this.startX;
    this.startScrollLeft = this.getCurrentOffset();

    this.track.classList.add('dragging');
    this.stopAutoPlay();
  }

  onDragMove(e) {
    if (!this.isDragging) return;

    this.currentX = e.type.includes('mouse') ? e.pageX : e.touches[0].pageX;
    const diff = this.currentX - this.startX;

    if (Math.abs(diff) > this.clickThreshold) {
      this.hasMoved = true;
      if (e.cancelable) e.preventDefault();
    }

    const newOffset = this.startScrollLeft + diff;
    this.track.style.transform = `translateX(${newOffset}px)`;
  }

  onDragEnd(e) {
    if (!this.isDragging) return;

    this.isDragging = false;
    this.track.classList.remove('dragging');
    this.track.classList.add('smooth');

    const diff = this.currentX - this.startX;
    const threshold = 50;

    if (Math.abs(diff) > threshold) {
      if (diff > 0) {
        this.prev();
        trackEvent('Carousel', 'swipe', 'Left');
      } else {
        this.next();
        trackEvent('Carousel', 'swipe', 'Right');
      }
    } else {
      this.updateCarousel(true);
    }

    setTimeout(() => {
      this.track.classList.remove('smooth');
      this.hasMoved = false;
    }, 400);

    setTimeout(() => {
      if (!this.isDragging) this.startAutoPlay();
    }, 1000);
  }

  getCurrentOffset() {
    const cardWidth = 180;
    const gap = 16;
    return -(this.currentIndex * this.cardsPerView * (cardWidth + gap));
  }

  prev() {
    const totalPages = Math.ceil(this.pets.length / this.cardsPerView);
    this.currentIndex = (this.currentIndex - 1 + totalPages) % totalPages;
    this.updateCarousel(true);
  }

  next() {
    const totalPages = Math.ceil(this.pets.length / this.cardsPerView);
    this.currentIndex = (this.currentIndex + 1) % totalPages;
    this.updateCarousel(true);
  }

  updateCarousel(smooth = false) {
    const offset = this.getCurrentOffset();

    if (this.track) {
      if (smooth) {
        this.track.classList.add('smooth');
        setTimeout(() => this.track.classList.remove('smooth'), 400);
      }
      this.track.style.transform = `translateX(${offset}px)`;
    }

    this.dotsContainer?.querySelectorAll('.carousel-dot').forEach((dot, i) => {
      const isActive = i === this.currentIndex;
      dot.classList.toggle('active', isActive);
      dot.setAttribute('aria-selected', isActive.toString());
    });
  }

  startAutoPlay() {
    this.stopAutoPlay();
    this.autoPlayInterval = setInterval(() => {
      this.next();
    }, 5000);
  }

  stopAutoPlay() {
    if (this.autoPlayInterval) {
      clearInterval(this.autoPlayInterval);
      this.autoPlayInterval = null;
    }
  }

  resetAutoPlay() {
    this.stopAutoPlay();
    this.startAutoPlay();
  }
}

// ===== PWA INSTALL =====
(() => {
  const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone;
  let deferredPrompt = null;

  if (isStandalone) {
    console.log('App is already installed');
    return;
  }

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    console.log('PWA install prompt available');
    trackEvent('PWA', 'prompt_available', 'Install Available');
  });

  window.addEventListener('appinstalled', () => {
    console.log('PWA installed successfully');
    trackEvent('PWA', 'installed', 'App Installed');
  });
})();

// ===== SERVICE WORKER =====
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js')
      .then(registration => {
        console.log('Service Worker registered:', registration.scope);
        trackEvent('PWA', 'sw_registered', 'Service Worker');
      })
      .catch(error => {
        console.error('Service Worker registration failed:', error);
        trackEvent('PWA', 'sw_error', error.message);
      });
  });
}

// ===== INITIALIZATION =====
document.addEventListener('DOMContentLoaded', () => {
  console.log('🚀 SOS Compagnon initialized');

  // Initialize animations
  animateOnScroll();

  // Update counters
  updateCounters();
  setInterval(updateCounters, 60000); // Refresh every minute

  // Initialize carousel
  if (document.getElementById('carouselTrack')) {
    new PetsCarousel();
  }

  // Track page view
  trackEvent('Page', 'view', 'Homepage');
});

// Refresh counters on visibility change
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) {
    updateCounters();
  }
});

// Track CTA clicks
document.querySelectorAll('.btn-primary, .btn-secondary').forEach(btn => {
  btn.addEventListener('click', (e) => {
    const text = btn.textContent.trim();
    trackEvent('CTA', 'click', text);
  });
});

// Track phone calls
document.querySelectorAll('[href^="tel:"]').forEach(link => {
  link.addEventListener('click', () => {
    trackEvent('Contact', 'phone_click', link.getAttribute('href'));
  });
});

// Track email clicks
document.querySelectorAll('[href^="mailto:"]').forEach(link => {
  link.addEventListener('click', () => {
    trackEvent('Contact', 'email_click', link.getAttribute('href'));
  });
});

// Track external links
document.querySelectorAll('a[target="_blank"]').forEach(link => {
  link.addEventListener('click', () => {
    trackEvent('External', 'click', link.href);
  });
});

// Error handling for images
document.addEventListener('error', (e) => {
  if (e.target.tagName === 'IMG') {
    console.warn('Image failed to load:', e.target.src);
    trackEvent('Error', 'image_load_failed', e.target.src);
  }
}, true);

// Log unhandled errors
window.addEventListener('error', (e) => {
  console.error('Unhandled error:', e.message);
  trackEvent('Error', 'unhandled', e.message);
});

// Log unhandled promise rejections
window.addEventListener('unhandledrejection', (e) => {
  console.error('Unhandled promise rejection:', e.reason);
  trackEvent('Error', 'promise_rejection', e.reason?.message || 'Unknown');
});

console.log('✅ All scripts loaded successfully');
