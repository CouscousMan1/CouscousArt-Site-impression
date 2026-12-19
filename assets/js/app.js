import { CONFIG } from './config.js';
import { PRODUCTS as DEFAULT_PRODUCTS } from './products.js';

const PRODUCTS = [];

const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => Array.from(root.querySelectorAll(s));
const euro = (n) => `${Math.round(n).toLocaleString('fr-FR')} €`;
const esc = (str) => String(str ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} o`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} Ko`;
  return `${(bytes / (1024 * 1024)).toFixed(2).replace('.', ',')} Mo`;
}

function copyText(text, okMessage = 'Copié dans le presse-papiers !') {
  if (navigator.clipboard && window.isSecureContext) {
    return navigator.clipboard.writeText(text).then(() => showToast(okMessage)).catch(() => fallbackCopy(text, okMessage));
  }
  fallbackCopy(text, okMessage);
  return Promise.resolve();
}

function fallbackCopy(text, okMessage) {
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  try {
    document.execCommand('copy');
    showToast(okMessage);
  } catch {
    showToast('Copie impossible automatiquement : sélectionne le texte manuellement.');
  }
  ta.remove();
}

function showToast(msg) {
  const zone = $('#toastZone');
  const el = document.createElement('div');
  el.className = 'toast';
  el.innerHTML = `<svg><use href="#i-check"/></svg><span>${esc(msg)}</span>`;
  zone.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transition = 'opacity .25s ease';
    setTimeout(() => el.remove(), 260);
  }, 3200);
}

/* ---------------- SON UNIFIÉ DU SITE (voix off pub + musique d'ambiance + effets) ---------------- */
let soundOn = localStorage.getItem('cc_sound_v1') === '1';
const ambientAudio = $('#ambientAudio');
if (ambientAudio) ambientAudio.volume = 0.34;

const sfx = {
  ctx: null,
  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    return this.ctx;
  },
  tone(freqStart, freqEnd, dur, type = 'sine', vol = 0.16, delay = 0) {
    if (!soundOn) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, t);
    if (freqEnd !== freqStart) osc.frequency.exponentialRampToValueAtTime(freqEnd, t + dur);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(vol, t + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.03);
  },
  ding() {
    this.tone(1318.5, 1318.5, 0.55, 'sine', 0.22);
    this.tone(2637, 2637, 0.3, 'sine', 0.06);
    this.tone(1760, 1760, 0.28, 'triangle', 0.12, 0.09);
  },
  pop() { this.tone(440, 980, 0.14, 'triangle', 0.22); },
  zap() {
    this.tone(950, 120, 0.17, 'sawtooth', 0.11);
    this.tone(1650, 300, 0.1, 'square', 0.05, 0.03);
  },
  fanfare() {
    this.tone(523.25, 523.25, 0.17, 'triangle', 0.2, 0);
    this.tone(659.25, 659.25, 0.17, 'triangle', 0.2, 0.12);
    this.tone(783.99, 783.99, 0.42, 'triangle', 0.22, 0.24);
  },
};

function syncSoundUI() {
  const btn = $('#soundToggle');
  btn.setAttribute('aria-pressed', String(soundOn));
  btn.title = soundOn ? 'Couper le son du site (pub, musique et effets)' : 'Activer le son du site (pub parlée, musique et effets)';
  btn.innerHTML = `<svg><use href="#${soundOn ? 'i-sound' : 'i-mute'}"/></svg><span id="soundBtnLabel">${soundOn ? 'SON ON' : 'SON OFF'}</span>`;

  const tvMute = $('#tvMuteBtn');
  tvMute.setAttribute('aria-pressed', String(soundOn));
  tvMute.title = soundOn ? 'Couper le son' : 'Activer le son (pub parlée sur CH 01, musique sur les autres chaînes)';
  tvMute.innerHTML = `<svg><use href="#${soundOn ? 'i-sound' : 'i-mute'}"/></svg> <span id="tvMuteLabel">${soundOn ? 'SON ON' : 'SON OFF'}</span>`;

  const big = $('#tvSoundBigBtn');
  big.classList.toggle('is-on', soundOn);
  big.title = soundOn ? 'Le son est activé — cliquer pour couper le son' : 'Lancer la pub TV avec sa voix off française et sa musique';
  $('#tvSoundBigLabel').textContent = soundOn ? 'SON ACTIVÉ' : 'ÉCOUTER LA PUB AVEC LE SON';
}

/* ---------------- Gestion des calques (drawer / modales / lightbox) ---------------- */
const layerStack = [];

function openLayer(el, backdrop, onCloseCallback) {
  el.hidden = false;
  if (backdrop) backdrop.hidden = false;
  document.body.classList.add('no-scroll');
  const entry = {
    el,
    backdrop,
    close: () => {
      el.hidden = true;
      if (backdrop) backdrop.hidden = true;
      const i = layerStack.indexOf(entry);
      if (i >= 0) layerStack.splice(i, 1);
      if (!layerStack.length) document.body.classList.remove('no-scroll');
      if (onCloseCallback) onCloseCallback();
      if (entry.lastFocus && document.contains(entry.lastFocus)) entry.lastFocus.focus({ preventScroll: true });
    },
    lastFocus: document.activeElement,
  };
  layerStack.push(entry);
  const focusTarget = el.querySelector('button, [href], input, select, textarea');
  if (focusTarget) setTimeout(() => focusTarget.focus({ preventScroll: true }), 30);
  return entry;
}

function closeTopLayer() {
  const top = layerStack[layerStack.length - 1];
  if (top) top.close();
  return Boolean(top);
}

function closeLayerEl(el) {
  const found = layerStack.find((l) => l.el === el);
  if (found) found.close();
}

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (closeTopLayer()) return;
    $('#mainNav').classList.remove('is-open');
    $('#menuBtn').setAttribute('aria-expanded', 'false');
  }
});

/* ---------------- Chargement du catalogue (modifiable via Sveltia CMS) ---------------- */
function cleanAssetPath(src) {
  if (!src) return src;
  const s = String(src).trim();
  const idx = s.indexOf('assets/');
  if (s.startsWith('/') && idx > -1) return s.slice(idx);
  return s.replace(/^\.\.\//, '').replace(/^\//, '');
}

function normalizeProduct(p) {
  return {
    ...p,
    video: cleanAssetPath(p.video),
    glb: cleanAssetPath(p.glb),
    poster: cleanAssetPath(p.poster),
    specs: Array.isArray(p.specs) ? p.specs : [],
    photos: Array.isArray(p.photos) ? p.photos.map((ph) => ({ src: cleanAssetPath(ph.src), caption: ph.caption || '' })) : [],
    price: Number(p.price_s) || 15,
    prices: {
      s: Number(p.price_s) || 15,
      m: Number(p.price_m) || 35,
      l: Number(p.price_l) || 50,
      xl: Number(p.price_xl) || 75,
    },
  };
}

async function loadCatalogue() {
  let list = null;
  try {
    const res = await fetch('assets/data/catalogue.json', { cache: 'no-cache' });
    if (res.ok) {
      const data = await res.json();
      if (data && Array.isArray(data.products) && data.products.length) list = data.products;
    }
  } catch {}
  if (!list) list = DEFAULT_PRODUCTS;
  PRODUCTS.splice(0, PRODUCTS.length, ...list.map(normalizeProduct));
}

/* ---------------- Panier / Devis ---------------- */
const CART_KEY = 'couscousart_cart_v1';
let cart = [];
try {
  const raw = JSON.parse(localStorage.getItem(CART_KEY) || '[]');
  if (Array.isArray(raw)) cart = raw.filter((i) => i && i.id && Number.isFinite(i.unitPrice));
} catch {}

function saveCart() {
  try { localStorage.setItem(CART_KEY, JSON.stringify(cart)); } catch {}
}

function cartCount() {
  return cart.reduce((s, i) => s + i.qty, 0);
}

function cartTotal() {
  return cart.reduce((s, i) => s + (i.onQuote ? 0 : i.qty * i.unitPrice), 0);
}

function cartHasQuoteItems() {
  return cart.some((i) => i.onQuote);
}

function cartTotalText() {
  if (!cart.length) return '0 €';
  if (cartTotal() === 0 && cartHasQuoteItems()) return 'Sur devis';
  return euro(cartTotal()) + (cartHasQuoteItems() ? ' + sur devis' : '');
}

function cartLinesText() {
  if (!cart.length) return '';
  const lines = cart.map((it) => {
    const extra = it.matNote ? ` | Ambiance couleur 3D : ${it.matNote}` : '';
    const pTxt = it.onQuote ? 'Prix : SUR DEVIS à définir' : `Estimation unitaire : ${it.unitPrice} € | Sous-total : ${it.qty * it.unitPrice} €`;
    return `- ${it.qty} x ${it.name} | ${it.sizeLabel} | Finition : ${it.finishLabel}${extra} | ${pTxt}`;
  });
  lines.push(`Total indicatif boutique hors envoi : ${cartTotal()} €${cartHasQuoteItems() ? ' (+ articles sur devis à chiffrer)' : ''}`);
  return lines.join('\n');
}

function addToCart({ product, sizeId, finishId, matNote = '' }) {
  const sizeOpt = CONFIG.sizeOptions.find((s) => s.id === sizeId) || CONFIG.sizeOptions[0];
  const finishOpt = CONFIG.finishOptions.find((f) => f.id === finishId) || CONFIG.finishOptions[0];
  const priceVal = computePrice(product, sizeId, finishId);
  const onQuote = priceVal === null;
  const unitPrice = onQuote ? 0 : priceVal;
  const sizeLabel = sizeOpt.cartLabel || sizeOpt.label;
  const finishLabel = finishOpt.label;
  const key = [product.id, sizeId, finishId, matNote].join('|');
  const existing = cart.find((i) => i.key === key);
  if (existing) {
    existing.qty += 1;
  } else {
    cart.push({ key, id: product.id, name: product.name, sizeLabel, finishLabel, unitPrice, onQuote, qty: 1, matNote });
  }
  saveCart();
  renderCart();
  sfx.pop();
  showToast(`${product.name} ajouté à ton devis !`);
}

function computePrice(product, sizeId, finishId) {
  if (sizeId === 'sur-mesure') return null; // null = à chiffrer sur devis
  const sizeOpt = CONFIG.sizeOptions.find((s) => s.id === sizeId) || CONFIG.sizeOptions[0];
  const finishOpt = CONFIG.finishOptions.find((f) => f.id === finishId) || CONFIG.finishOptions[0];
  const base = (product.prices && Number.isFinite(product.prices[sizeOpt.id])) ? product.prices[sizeOpt.id] : product.price;
  return Math.max(1, Math.round(base + finishOpt.delta));
}

function renderCart() {
  $('#cartCount').textContent = String(cartCount());
  $('#cartTotalLabel').textContent = `${cartTotalText()}*`;

  const wrap = $('#cartItems');
  if (!cart.length) {
    wrap.innerHTML = `
      <div class="cart-empty">
        <svg><use href="#i-cart"/></svg>
        <p>Ton panier de devis est encore vide.<br>Va voir les sculptures tourner dans le rayon 360° !</p>
        <button type="button" class="btn btn-yellow" id="emptyCartGoShop">VOIR LA BOUTIQUE 360°</button>
      </div>`;
    $('#emptyCartGoShop')?.addEventListener('click', () => {
      closeLayerEl($('#cartDrawer'));
      $('#boutique').scrollIntoView({ behavior: 'smooth' });
    });
  } else {
    wrap.innerHTML = cart.map((it) => `
      <article class="ci-card" data-key="${esc(it.key)}">
        <div class="ci-top">
          <strong>${esc(it.name)}</strong>
          <button type="button" class="ci-remove" data-cart-remove="${esc(it.key)}" aria-label="Retirer ${esc(it.name)}">×</button>
        </div>
        <div class="ci-opts">${esc(it.sizeLabel)}<br>${esc(it.finishLabel)}${it.matNote ? `<br><em>Ambiance : ${esc(it.matNote)}</em>` : ''}</div>
        <div class="ci-bottom">
          <div class="qty-ctrl">
            <button type="button" data-cart-dec="${esc(it.key)}" aria-label="Réduire la quantité"><svg><use href="#i-minus"/></svg></button>
            <span>${it.qty}</span>
            <button type="button" data-cart-inc="${esc(it.key)}" aria-label="Augmenter la quantité"><svg><use href="#i-plus"/></svg></button>
          </div>
          <span class="ci-price">${it.onQuote ? 'Sur devis' : euro(it.qty * it.unitPrice)}</span>
        </div>
      </article>`).join('');
  }

  // Synchroniser la box dans le formulaire
  const box = $('#formCartBox');
  const cartInput = $('#cartFieldInput');
  cartInput.value = cartLinesText();
  if (cart.length) {
    box.hidden = false;
    $('#formCartList').innerHTML = cart.map((it) => `<li>${it.qty} × <strong>${esc(it.name)}</strong> (${esc(it.sizeLabel)}, ${esc(it.finishLabel)})</li>`).join('');
    $('#formCartTotal').textContent = `Total indicatif : ${cartTotalText()} (hors envoi — taille et poids pris en compte dans le devis)`;
  } else {
    box.hidden = true;
    $('#formCartList').innerHTML = '';
    $('#formCartTotal').textContent = '';
  }
  updateBriefLinks();
}

$('#cartItems').addEventListener('click', (e) => {
  const inc = e.target.closest('[data-cart-inc]');
  const dec = e.target.closest('[data-cart-dec]');
  const rem = e.target.closest('[data-cart-remove]');
  if (inc) {
    const it = cart.find((i) => i.key === inc.dataset.cartInc);
    if (it) it.qty += 1;
  } else if (dec) {
    const it = cart.find((i) => i.key === dec.dataset.cartDec);
    if (it) {
      it.qty -= 1;
      if (it.qty <= 0) cart = cart.filter((i) => i.key !== it.key);
    }
  } else if (rem) {
    cart = cart.filter((i) => i.key !== rem.dataset.cartRemove);
  } else {
    return;
  }
  saveCart();
  renderCart();
});

function openCartDrawer() {
  renderCart();
  openLayer($('#cartDrawer'), $('#cartBackdrop'), null);
}

$('#cartOpenBtn').addEventListener('click', () => { sfx.ding(); openCartDrawer(); });
$('#cartCloseBtn').addEventListener('click', () => closeLayerEl($('#cartDrawer')));
$('#cartBackdrop').addEventListener('click', () => closeLayerEl($('#cartDrawer')));
$('#cartClearBtn').addEventListener('click', () => {
  if (!cart.length) return;
  if (confirm('Vider tous les articles de ton panier de devis ?')) {
    cart = [];
    saveCart();
    renderCart();
  }
});
$('#formClearCartBtn').addEventListener('click', () => {
  if (!cart.length) return;
  cart = [];
  saveCart();
  renderCart();
  showToast('La sélection boutique a été retirée du message.');
});

$('#cartCheckoutBtn').addEventListener('click', () => {
  if (!cart.length) {
    closeLayerEl($('#cartDrawer'));
    $('#boutique').scrollIntoView({ behavior: 'smooth' });
    return;
  }
  closeLayerEl($('#cartDrawer'));
  const typeSel = $('#fType');
  if (!typeSel.value) typeSel.value = 'figurine';
  $('#depot').scrollIntoView({ behavior: 'smooth' });
  setTimeout(() => {
    $('#fMessage').focus({ preventScroll: true });
    const form = $('#ideaForm');
    form.style.transition = 'box-shadow .4s ease';
    form.style.boxShadow = '0 0 0 7px var(--yellow), 12px 12px 0 var(--ink)';
    setTimeout(() => { form.style.boxShadow = ''; }, 1600);
  }, 500);
  showToast('Ta sélection est jointe au formulaire : ajoute tes coordonnées et ton message.');
});

/* ---------------- Boutique & 360° automatiques à l'écran ---------------- */
const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let autoTurnsEnabled = !prefersReducedMotion;
let currentFilter = 'all';
let currentSort = 'featured';

const cardObserver = new IntersectionObserver((entries) => {
  for (const entry of entries) {
    const card = entry.target;
    card.dataset.inView = String(entry.isIntersecting && entry.intersectionRatio >= 0.29);
    syncCardVideo(card);
  }
}, { threshold: [0, 0.3, 0.6] });

function syncCardVideo(card) {
  const video = card.querySelector('.turn-video');
  if (!video) return;
  const shouldPlay = autoTurnsEnabled && card.dataset.inView === 'true' && !document.hidden && video.dataset.userPaused !== '1';
  if (shouldPlay) {
    video.play().catch(() => {});
  } else {
    video.dataset.progPause = '1';
    video.pause();
    video.dataset.progPause = '';
    card.dataset.spinning = 'false';
  }
}

function updateLiveTurnCount() {
  const spinning = $$('.product-card[data-spinning="true"]').length;
  $('#liveTurnCount').textContent = String(spinning);
}

function refreshAllVisibleCards() {
  $$('.product-card').forEach(syncCardVideo);
  updateLiveTurnCount();
}

document.addEventListener('visibilitychange', refreshAllVisibleCards);

function updateGlobalTurnButton() {
  const btn = $('#globalTurnToggle');
  btn.setAttribute('aria-pressed', String(autoTurnsEnabled));
  $('#globalTurnLabel').textContent = autoTurnsEnabled ? 'Mettre les turns en pause' : 'Activer les 360° auto';
  btn.querySelector('svg use').setAttribute('href', autoTurnsEnabled ? '#i-pause' : '#i-play');
}

$('#globalTurnToggle').addEventListener('click', () => {
  autoTurnsEnabled = !autoTurnsEnabled;
  updateGlobalTurnButton();
  refreshAllVisibleCards();
  showToast(autoTurnsEnabled ? 'Les turns 360° tournent à nouveau devant toi !' : 'Toutes les rotations sont en pause.');
});

function sizeOptionsHtml(selected = 's') {
  return CONFIG.sizeOptions.map((s) => `<option value="${s.id}"${s.id === selected ? ' selected' : ''}>${esc(s.shortLabel || s.label)}</option>`).join('');
}
function finishOptionsHtml(selected = 'brut') {
  return CONFIG.finishOptions.map((f) => `<option value="${f.id}"${f.id === selected ? ' selected' : ''}>${esc(f.short)}${f.delta ? ` (+${f.delta} €)` : ''}</option>`).join('');
}

function getFilteredProducts() {
  let list = PRODUCTS.filter((p) => currentFilter === 'all' || p.category === currentFilter);
  if (currentSort === 'price-asc') list = [...list].sort((a, b) => a.price - b.price);
  else if (currentSort === 'name') list = [...list].sort((a, b) => a.name.localeCompare(b.name, 'fr'));
  return list;
}

function renderProducts() {
  const grid = $('#productGrid');
  const list = getFilteredProducts();
  grid.innerHTML = list.map((p) => {
    const initialPrice = computePrice(p, 's', 'brut');
    return `
    <article class="product-card" data-id="${esc(p.id)}" data-spinning="false" data-in-view="false" style="background: var(--white)">
      <div class="pc-media" style="background: ${esc(p.bg)}">
        <video class="turn-video" src="${esc(p.video)}" poster="${esc(p.poster)}" muted loop playsinline preload="metadata" aria-label="Rotation 360° de ${esc(p.name)}"></video>
        <div class="pc-badges">
          <span class="pc-tag">${esc(p.badge)}</span>
          <span class="pc-spin-pill" data-role="spin-pill">360° AUTO</span>
        </div>
        <button type="button" class="pc-3d-btn" data-open-3d="${esc(p.id)}">
          <svg><use href="#i-cube"/></svg> Tourner en 3D interactive
        </button>
      </div>
      <div class="pc-body">
        <div class="pc-cat">${esc(p.catLabel)}</div>
        <h3 class="pc-title">${esc(p.name)}</h3>
        <p class="pc-pitch">${esc(p.pitch)}</p>
        <div class="pc-specs">${p.detailLabel ? `<span class="detail-chip">${esc(p.detailLabel)}</span>` : ''}${p.specs.map((s) => `<span>${esc(s)}</span>`).join('')}</div>
        ${p.credit ? `<p class="pc-credit">${esc(p.credit)}</p>` : ''}
        <div class="pc-config">
          <label>Taille
            <select data-size-select aria-label="Choisir la taille de ${esc(p.name)}">${sizeOptionsHtml('s')}</select>
          </label>
          <label>Finition
            <select data-finish-select aria-label="Choisir la finition de ${esc(p.name)}">${finishOptionsHtml('brut')}</select>
          </label>
        </div>
        <div class="pc-price-row">
          <div>
            <span class="pc-price-from" data-price-label>À partir de</span>
            <strong class="pc-price" data-price-value>${euro(initialPrice)}</strong>
          </div>
          <button type="button" class="pc-photo-btn" data-open-gallery="${esc(p.id)}">Photos réelles (${p.photos.length}) ↗</button>
        </div>
        <div class="pc-actions">
          <button type="button" class="btn btn-red pc-add" data-add-cart="${esc(p.id)}"><svg><use href="#i-plus"/></svg> AJOUTER AU DEVIS</button>
          <button type="button" class="btn btn-yellow pc-open3d" data-open-3d="${esc(p.id)}" title="Manipuler en 3D" aria-label="Ouvrir ${esc(p.name)} en 3D interactive"><svg><use href="#i-cube"/></svg></button>
        </div>
      </div>
    </article>`;
  }).join('');

  cardObserver.disconnect();
  $$('.product-card', grid).forEach((card) => {
    const video = card.querySelector('.turn-video');
    video.addEventListener('playing', () => {
      card.dataset.spinning = 'true';
      card.querySelector('[data-role="spin-pill"]').textContent = 'EN ROTATION';
      updateLiveTurnCount();
    });
    video.addEventListener('pause', () => {
      card.dataset.spinning = 'false';
      card.querySelector('[data-role="spin-pill"]').textContent = autoTurnsEnabled ? '360° AUTO' : 'EN PAUSE';
      updateLiveTurnCount();
    });
    video.addEventListener('click', () => {
      const prod = PRODUCTS.find((p) => p.id === card.dataset.id);
      if (prod) openLightbox(prod.photos, 0);
    });
    video.style.cursor = 'pointer';
    video.title = 'Cliquer pour voir les photos réelles';
    video.addEventListener('error', () => {
      // Si la vidéo ne charge pas, on affiche le poster net comme image fixe
      const img = document.createElement('img');
      img.src = video.getAttribute('poster');
      img.alt = `Aperçu 3D de ${card.dataset.id}`;
      img.style.width = '100%';
      img.style.height = '100%';
      img.style.objectFit = 'cover';
      video.replaceWith(img);
    });
    cardObserver.observe(card);
  });
  updateLiveTurnCount();
}

$$('.pill[data-filter]').forEach((pill) => {
  pill.addEventListener('click', () => {
    currentFilter = pill.dataset.filter;
    $$('.pill[data-filter]').forEach((b) => {
      const on = b === pill;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', String(on));
    });
    renderProducts();
    sfx.zap();
  });
});

$('#sortSelect').addEventListener('change', (e) => {
  currentSort = e.target.value;
  renderProducts();
});

$('#productGrid').addEventListener('change', (e) => {
  const card = e.target.closest('.product-card');
  if (!card) return;
  if (!e.target.matches('[data-size-select], [data-finish-select]')) return;
  const product = PRODUCTS.find((p) => p.id === card.dataset.id);
  const sizeId = card.querySelector('[data-size-select]').value;
  const finishId = card.querySelector('[data-finish-select]').value;
  const pr = computePrice(product, sizeId, finishId);
  card.querySelector('[data-price-value]').textContent = pr === null ? 'Voir devis' : euro(pr);
  const label = card.querySelector('[data-price-label]');
  label.textContent = pr === null ? 'Taille sur mesure' : ((sizeId === 's' && finishId === 'brut') ? 'À partir de' : 'Ta config*');
  label.title = '* Estimation indicative hors livraison, confirmée par devis gratuit.';
});

$('#productGrid').addEventListener('click', (e) => {
  const open3d = e.target.closest('[data-open-3d]');
  if (open3d) { openViewerModal(open3d.getAttribute('data-open-3d')); return; }
  const gal = e.target.closest('[data-open-gallery]');
  if (gal) {
    const prod = PRODUCTS.find((p) => p.id === gal.dataset.openGallery);
    if (prod) openLightbox(prod.photos, 0);
    return;
  }
  const add = e.target.closest('[data-add-cart]');
  if (add) {
    const card = add.closest('.product-card');
    const product = PRODUCTS.find((p) => p.id === add.dataset.addCart);
    const sizeId = card.querySelector('[data-size-select]').value;
    const finishId = card.querySelector('[data-finish-select]').value;
    addToCart({ product, sizeId, finishId });
    const old = add.innerHTML;
    add.innerHTML = '<svg><use href="#i-check"/></svg> AJOUTÉ !';
    setTimeout(() => { add.innerHTML = old; }, 1200);
  }
});

/* ---------------- Téléviseur : chaînes & zapping ---------------- */
const tvPlayer = $('#tvPlayer');
const tvScreen = $('#tvScreen');
let tvIndex = 0;
let tvUserPaused = false;
let tvInView = false;
let tvProgrammaticPause = false;

let TV_CHANNELS = [];

function buildTvChannels() {
  TV_CHANNELS = [
  { label: 'CH 01 • SPOT PUBLICITAIRE', hasVoice: true, kicker: 'PUB • COUSCOUSART TV', title: 'La Pub TV officielle (avec son et voix off !)', src: 'assets/video/pub-couscousart-tv.mp4', bg: '#171622', productId: 'bonhomme-fluo' },
  { label: 'CH 02 • KURAMA GLOSS', kicker: 'ÉDITION COLLECTOR', title: 'Kurama orange & blanc — studio glossy', src: 'assets/video/kurama-turntable-original.mp4', bg: '#0D0D11', productId: 'kurama' },
  ...PRODUCTS.map((p, i) => ({
    label: `CH ${String(i + 3).padStart(2, '0')} • ${p.name.split(/[—,]/)[0].trim().slice(0, 18).toUpperCase()}`,
    kicker: p.badge.replace('★ ', ''),
    title: `${p.name} — À partir de ${p.price} €`,
    src: p.video,
    bg: p.bg,
    productId: p.id,
  })),
  ];
}

function syncTvPlayIcon() {
  $('#tvPlayBtn').innerHTML = `<svg><use href="#${tvUserPaused || tvPlayer.paused ? 'i-play' : 'i-pause'}"/></svg>`;
  $('#tvStatusLabel').textContent = tvPlayer.paused ? 'EN PAUSE' : 'À L\'ANTENNE';
}
function syncAudioForChannel() {
  const ch = TV_CHANNELS[tvIndex] || {};
  if (!soundOn) {
    tvPlayer.muted = true;
    if (ambientAudio) ambientAudio.pause();
  } else if (ch.hasVoice && tvInView && !tvUserPaused && !document.hidden) {
    if (ambientAudio) ambientAudio.pause();
    tvPlayer.muted = false;
    tvPlayer.defaultMuted = false;
    tvPlayer.volume = 1.0;
  } else {
    tvPlayer.muted = true;
    if (ambientAudio && !document.hidden) {
      ambientAudio.volume = 0.34;
      ambientAudio.play().catch(() => {});
    }
  }
  syncSoundUI();
}

function setSoundOn(on) {
  soundOn = Boolean(on);
  try { localStorage.setItem('cc_sound_v1', soundOn ? '1' : '0'); } catch {}
  if (soundOn) sfx.ding(); // carillon immédiat de confirmation audible
  syncAudioForChannel();
}

let ltTimer = null;
function flashLowerThird() {
  const lt = $('#tvLowerThird');
  lt.classList.remove('fade-out');
  clearTimeout(ltTimer);
  ltTimer = setTimeout(() => lt.classList.add('fade-out'), 5200);
}

function setTvChannel(idx, withSoundHint = false) {
  tvIndex = (idx + TV_CHANNELS.length) % TV_CHANNELS.length;
  const ch = TV_CHANNELS[tvIndex];
  const stat = $('#tvStatic');
  stat.classList.remove('flash');
  void stat.offsetWidth;
  stat.classList.add('flash');
  sfx.zap();

  $('#tvChannelLabel').textContent = ch.label;
  $('#tvLtKicker').textContent = ch.kicker;
  $('#tvLtTitle').textContent = ch.title;
  flashLowerThird();
  tvScreen.style.background = ch.bg;
  tvPlayer.style.background = ch.bg;

  const wasPlaying = !tvUserPaused;
  tvPlayer.src = ch.src;
  tvPlayer.loop = true;
  tvPlayer.load();
  if (wasPlaying && tvInView && !document.hidden) {
    tvPlayer.play().catch(() => {});
  }
  syncAudioForChannel();
  setTimeout(() => { syncTvPlayIcon(); syncAudioForChannel(); }, 120);
  if (withSoundHint && !soundOn && ch.src.includes('pub-couscousart')) {
    showToast('C’est la pub parlée : clique sur « ÉCOUTER LA PUB AVEC LE SON » pour entendre la voix off !');
  }
}

tvPlayer.addEventListener('play', syncTvPlayIcon);
tvPlayer.addEventListener('pause', () => {
  if (!tvPlayer.dataset.progPause) syncTvPlayIcon();
});

$('#tvPrev').addEventListener('click', () => setTvChannel(tvIndex - 1, true));
$('#tvNext').addEventListener('click', () => setTvChannel(tvIndex + 1, true));
$('#tvPlayBtn').addEventListener('click', () => {
  if (tvPlayer.paused) {
    tvUserPaused = false;
    tvPlayer.play().catch(() => {});
  } else {
    tvUserPaused = true;
    tvPlayer.dataset.progPause = '';
    tvPlayer.pause();
  }
  setTimeout(() => { syncTvPlayIcon(); syncAudioForChannel(); }, 40);
});
tvPlayer.addEventListener('click', () => $('#tvPlayBtn').click());
tvPlayer.addEventListener('dblclick', () => {
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  else if (tvScreen.requestFullscreen) tvScreen.requestFullscreen().catch(() => {});
});
tvPlayer.title = 'Clic : pause/lecture • Double-clic : plein écran';

$('#tvMuteBtn').addEventListener('click', () => {
  setSoundOn(!soundOn);
  showToast(soundOn ? (TV_CHANNELS[tvIndex]?.hasVoice ? 'Son de la pub activé (voix off + musique) !' : 'Musique d’ambiance et effets sonores activés !') : 'Son coupé.');
});

$('#tvSoundBigBtn').addEventListener('click', (e) => {
  e.stopPropagation();
  if (!soundOn) {
    setSoundOn(true);
    if (tvIndex !== 0) setTvChannel(0);
    tvUserPaused = false;
    tvInView = true;
    tvPlayer.muted = false;
    tvPlayer.defaultMuted = false;
    tvPlayer.volume = 1;
    tvPlayer.play().catch(() => {});
    syncAudioForChannel();
    showToast('Pub lancée avec sa voix off et sa musique !');
  } else {
    setSoundOn(false);
    showToast('Son coupé.');
  }
});
$('#tvOpen3D').addEventListener('click', () => {
  const ch = TV_CHANNELS[tvIndex];
  openViewerModal(ch.productId || 'kurama');
});

const tvObserver = new IntersectionObserver((entries) => {
  for (const entry of entries) {
    tvInView = entry.isIntersecting && entry.intersectionRatio >= 0.3;
    if (tvInView && !tvUserPaused && !document.hidden) {
      tvPlayer.play().catch(() => {});
    } else {
      tvPlayer.dataset.progPause = '1';
      tvPlayer.pause();
      setTimeout(() => { delete tvPlayer.dataset.progPause; syncTvPlayIcon(); }, 50);
    }
    setTimeout(syncAudioForChannel, 80);
  }
}, { threshold: [0, 0.3] });
tvObserver.observe(tvScreen);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { tvPlayer.dataset.progPause = '1'; tvPlayer.pause(); setTimeout(() => delete tvPlayer.dataset.progPause, 50); }
  else if (tvInView && !tvUserPaused) tvPlayer.play().catch(() => {});
  setTimeout(syncAudioForChannel, 80);
});

/* ---------------- Vidéo bonus Kurama en vitrine ---------------- */
let proofVidUserPaused = false;
const proofVid = $('[data-autovideo]');
if (proofVid) {
  proofVid.addEventListener('pause', () => {
    if (!proofVid.dataset.progPause && proofVid.dataset.inView === 'true') proofVidUserPaused = true;
  });
  proofVid.addEventListener('play', () => { proofVidUserPaused = false; });
  const po = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      const on = entry.isIntersecting && entry.intersectionRatio >= 0.25 && !document.hidden;
      proofVid.dataset.inView = String(on);
      if (on && !proofVidUserPaused) proofVid.play().catch(() => {});
      else {
        proofVid.dataset.progPause = '1';
        proofVid.pause();
        setTimeout(() => delete proofVid.dataset.progPause, 50);
      }
    }
  }, { threshold: [0, 0.25] });
  po.observe(proofVid);
}

/* ---------------- Viewer 3D interactif (modal réutilisable) ---------------- */
let viewerModulePromise = null;
let viewerInstance = null;
let currentViewerProduct = null;
let currentMaterialId = 'clay';

function getViewerModule() {
  if (!viewerModulePromise) viewerModulePromise = import('./viewer3d.js');
  return viewerModulePromise;
}

async function ensureViewerInstance() {
  if (viewerInstance) return viewerInstance;
  const mod = await getViewerModule();
  viewerInstance = new mod.SculptureViewer($('#viewerStage'));
  // Construire les pastilles de matière une seule fois
  const sw = $('#finishSwatches');
  sw.innerHTML = '';
  for (const preset of mod.getMaterialPresets()) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'swatch-btn' + (preset.id === currentMaterialId ? ' active' : '');
    b.dataset.matId = preset.id;
    b.innerHTML = `<span class="swatch-dot" style="background:${preset.swatch}"></span>${esc(preset.label)}`;
    b.addEventListener('click', () => {
      currentMaterialId = preset.id;
      viewerInstance.setMaterial(preset.id);
      $$('.swatch-btn', sw).forEach((el) => el.classList.toggle('active', el.dataset.matId === preset.id));
      sfx.ding();
    });
    sw.appendChild(b);
  }
  return viewerInstance;
}

function updateViewerPrice() {
  if (!currentViewerProduct) return;
  const sizeId = $('#viewerSizeSelect').value;
  const finishId = $('#viewerFinishSelect').value;
  { const pr = computePrice(currentViewerProduct, sizeId, finishId); $('#viewerPriceLabel').textContent = pr === null ? 'Voir devis' : euro(pr); }
}

async function openViewerModal(productId) {
  const product = PRODUCTS.find((p) => p.id === productId);
  if (!product) return;
  currentViewerProduct = product;
  $('#viewerTitle').textContent = product.name;
  $('#viewerSizeSelect').innerHTML = sizeOptionsHtml('s');
  $('#viewerFinishSelect').innerHTML = finishOptionsHtml('brut');
  updateViewerPrice();

  if ($('#viewerModal').hidden) {
    openLayer($('#viewerModal'), $('#viewerBackdrop'), () => {
      if (viewerInstance) viewerInstance.stopLoop();
    });
  }
  $('#viewerLoader').style.display = 'flex';
  $('#viewerLoader').innerHTML = '<div class="spinner"></div><span>Chargement de la sculpture 3D…</span>';
  try {
    const viewer = await ensureViewerInstance();
    await viewer.show(product.glb, currentMaterialId);
    $('#viewerLoader').style.display = 'none';
  } catch (err) {
    console.error('Viewer 3D error:', err);
    $('#viewerLoader').innerHTML = '<span style="padding:20px;text-align:center;max-width:80%">La 3D interactive n’a pas pu démarrer sur cet appareil. La vidéo 360° de la carte fonctionne elle !</span>';
  }
}

$('#viewerCloseBtn').addEventListener('click', () => closeLayerEl($('#viewerModal')));
$('#viewerBackdrop').addEventListener('click', () => closeLayerEl($('#viewerModal')));
$('#viewerSizeSelect').addEventListener('change', updateViewerPrice);
$('#viewerFinishSelect').addEventListener('change', updateViewerPrice);
$('#viewerResetBtn').addEventListener('click', () => viewerInstance?.resetView());
$('#viewerAutoBtn').addEventListener('click', () => {
  if (!viewerInstance) return;
  viewerInstance.setAutoRotate(!viewerInstance.autoRotate);
  const btn = $('#viewerAutoBtn');
  btn.setAttribute('aria-pressed', String(viewerInstance.autoRotate));
  btn.textContent = viewerInstance.autoRotate ? '⟳ Rotation auto : OUI' : '⟳ Rotation auto : NON';
});
$('#viewerSnapBtn').addEventListener('click', async () => {
  if (!viewerInstance || !currentViewerProduct) return;
  const blob = await viewerInstance.snapshot();
  if (!blob) return;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${currentViewerProduct.id}-apercu-3d-couscousart.png`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  showToast('Capture enregistrée en PNG !');
});
$('#viewerAddBtn').addEventListener('click', () => {
  if (!currentViewerProduct) return;
  const swLabel = $('.swatch-btn.active')?.textContent?.trim() || '';
  addToCart({
    product: currentViewerProduct,
    sizeId: $('#viewerSizeSelect').value,
    finishId: $('#viewerFinishSelect').value,
    matNote: swLabel && currentMaterialId !== 'clay' ? swLabel : '',
  });
  closeLayerEl($('#viewerModal'));
  openCartDrawer();
});

/* ---------------- Lightbox photos ---------------- */
let lightboxPhotos = [];
let lightboxIdx = 0;

function renderLightbox() {
  const item = lightboxPhotos[lightboxIdx];
  if (!item) return;
  $('#lightboxImg').src = item.src;
  $('#lightboxImg').alt = item.caption || '';
  $('#lightboxCaption').textContent = `${item.caption || ''} (${lightboxIdx + 1}/${lightboxPhotos.length})`;
  const multi = lightboxPhotos.length > 1;
  $('#lightboxPrev').style.display = multi ? '' : 'none';
  $('#lightboxNext').style.display = multi ? '' : 'none';
}

function openLightbox(photos, idx = 0) {
  if (!photos || !photos.length) return;
  lightboxPhotos = photos;
  lightboxIdx = idx;
  renderLightbox();
  if ($('#lightbox').hidden) openLayer($('#lightbox'), null, null);
}

function stepLightbox(dir) {
  if (!lightboxPhotos.length) return;
  lightboxIdx = (lightboxIdx + dir + lightboxPhotos.length) % lightboxPhotos.length;
  renderLightbox();
}

$('#lightboxClose').addEventListener('click', () => closeLayerEl($('#lightbox')));
$('#lightboxPrev').addEventListener('click', () => stepLightbox(-1));
$('#lightboxNext').addEventListener('click', () => stepLightbox(1));
$('#lightbox').addEventListener('click', (e) => { if (e.target === $('#lightbox')) closeLayerEl($('#lightbox')); });
document.addEventListener('keydown', (e) => {
  if ($('#lightbox').hidden) return;
  if (e.key === 'ArrowLeft') stepLightbox(-1);
  if (e.key === 'ArrowRight') stepLightbox(1);
});

const proofItems = $$('#proofGallery .gallery-item');
const proofPhotos = proofItems.map((b) => ({ src: b.dataset.full, caption: b.dataset.caption }));
proofItems.forEach((btn, i) => btn.addEventListener('click', () => openLightbox(proofPhotos, i)));

/* ---------------- Dépôt de fichiers & formulaire ---------------- */
const selectedFiles = []; // [{ file, url }]
const ideaForm = $('#ideaForm');
const fileInput = $('#fileInput');
const dropZone = $('#dropZone');
let currentRef = makeRef();
let nextInput = null;
let refInput = null;
let pending = null;

function makeRef() {
  const d = new Date();
  const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  const rnd = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `CC-${ymd}-${rnd}`;
}

function setupHiddenFormFields() {
  nextInput = document.createElement('input');
  nextInput.type = 'hidden';
  nextInput.name = '_next';
  ideaForm.appendChild(nextInput);

  refInput = document.createElement('input');
  refInput.type = 'hidden';
  refInput.name = 'reference_dossier';
  refInput.value = currentRef;
  ideaForm.appendChild(refInput);

  const ar = document.createElement('input');
  ar.type = 'hidden';
  ar.name = '_autoresponse';
  ar.value = "Merci pour ton message et ta confiance ! J'ai bien reçu ton idée 3D et tes fichiers. Je te réponds personnellement avec une étude et un devis gratuit sous 24 à 48 h ouvrées. À très vite — Jérémy Haddad / CouscousArt";
  ideaForm.appendChild(ar);

  ideaForm.action = CONFIG.formEndpoint;
  ideaForm.enctype = 'multipart/form-data';
  ideaForm.method = 'POST';
}

function routeFiles() {
  const attached = [];
  const external = [];
  let bytes = 0;
  for (const item of selectedFiles) {
    if (attached.length < CONFIG.maxFilesCount && bytes + item.file.size <= CONFIG.maxEmailAttachmentBytes) {
      attached.push(item);
      bytes += item.file.size;
    } else {
      external.push(item);
    }
  }
  return { attached, external, bytes };
}

function addFiles(fileList) {
  const incoming = Array.from(fileList || []);
  let skipped = 0;
  for (const file of incoming) {
    if (selectedFiles.length >= CONFIG.maxFilesCount) { skipped += 1; continue; }
    const dup = selectedFiles.some((it) => it.file.name === file.name && it.file.size === file.size && it.file.lastModified === file.lastModified);
    if (!dup) {
      const url = file.type && file.type.startsWith('image/') ? URL.createObjectURL(file) : null;
      selectedFiles.push({ file, url });
    }
  }
  fileInput.value = '';
  renderFileList();
  if (skipped > 0) showToast(`Maximum ${CONFIG.maxFilesCount} fichiers par envoi (${skipped} ignoré(s)). Utilise le lien de transfert pour le reste !`);
}

function removeFileAt(idx) {
  const item = selectedFiles[idx];
  if (item && item.url) URL.revokeObjectURL(item.url);
  selectedFiles.splice(idx, 1);
  renderFileList();
}

function clearAllFiles() {
  for (const it of selectedFiles) if (it.url) URL.revokeObjectURL(it.url);
  selectedFiles.length = 0;
  fileInput.value = '';
  renderFileList();
}

function syncNativeFileInputs(attachedItems) {
  const host = $('#nativeFileInputs');
  host.innerHTML = '';
  attachedItems.forEach((it, i) => {
    const inp = document.createElement('input');
    inp.type = 'file';
    inp.name = `fichier_${i + 1}`;
    inp.style.cssText = 'position:absolute;left:-99999px;top:0;width:2px;height:2px;opacity:0;pointer-events:none;';
    const dt = new DataTransfer();
    dt.items.add(it.file);
    try {
      inp.files = dt.files;
    } catch (err) {
      console.error('Impossible d’assigner les fichiers à l’input natif', err);
    }
    host.appendChild(inp);
  });
}

function renderFileList() {
  const wrap = $('#fileListWrap');
  const listEl = $('#fileList');
  const { attached, external, bytes } = routeFiles();

  if (!selectedFiles.length) {
    wrap.hidden = true;
    listEl.innerHTML = '';
  } else {
    wrap.hidden = false;
    const attachSet = new Set(attached.map((x) => x.file));
    listEl.innerHTML = selectedFiles.map((it, idx) => {
      const isAttached = attachSet.has(it.file);
      const ext = '.' + (it.file.name.includes('.') ? it.file.name.split('.').pop().toUpperCase().slice(0, 6) : 'DOC');
      const thumb = it.url
        ? `<img class="file-thumb" src="${it.url}" alt="">`
        : `<div class="file-thumb">${esc(ext)}</div>`;
      return `<li class="file-item">
        ${thumb}
        <div class="file-info">
          <span class="file-name" title="${esc(it.file.name)}">${esc(it.file.name)}</span>
          <span class="file-meta">${formatBytes(it.file.size)}</span>
          <span class="file-route${isAttached ? '' : ' external'}">${isAttached ? 'Joint au mail' : 'Via ton lien'}</span>
        </div>
        <button type="button" class="file-remove" data-remove-file="${idx}" aria-label="Retirer le fichier ${esc(it.file.name)}"><svg><use href="#i-x"/></svg></button>
      </li>`;
    }).join('');
  }

  const mb = (bytes / (1024 * 1024)).toFixed(2).replace('.', ',');
  $('#attachSummaryLabel').textContent = `Pièces jointes email : ${mb} Mo / 10 Mo max`;
  $('#attachCountLabel').textContent = `${attached.length} joint(s) • ${external.length} par lien`;
  const pct = Math.min(100, (bytes / CONFIG.maxEmailAttachmentBytes) * 100);
  const meter = $('#meterFill');
  meter.style.width = `${pct}%`;
  meter.classList.toggle('warn', pct > 70 && pct <= 92);
  meter.classList.toggle('full', pct > 92);

  $('#bigFileHelp').hidden = external.length === 0;
  if (external.length > 0) {
    $('#linkHint').textContent = external.length === 1 ? '(obligatoire pour ce fichier « Via ton lien »)' : `(obligatoire pour ces ${external.length} fichiers « Via ton lien »)`;
    $('#fLink').placeholder = 'Colle ici ton lien SwissTransfer, WeTransfer ou Drive…';
  } else {
    $('#linkHint').textContent = '(optionnel si tout passe en pièce jointe)';
    $('#fLink').placeholder = 'https://swisstransfer.com/… ou lien Drive / Instagram / Pinterest';
  }
  syncNativeFileInputs(attached);
  updateBriefLinks();
}

$('#fileList').addEventListener('click', (e) => {
  const btn = e.target.closest('[data-remove-file]');
  if (btn) removeFileAt(Number(btn.dataset.removeFile));
});

dropZone.addEventListener('click', (e) => {
  if (e.target !== fileInput) fileInput.click();
});
dropZone.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    fileInput.click();
  }
});
fileInput.addEventListener('change', () => addFiles(fileInput.files));

let dragCounter = 0;
dropZone.addEventListener('dragenter', (e) => { e.preventDefault(); dragCounter += 1; dropZone.classList.add('dragover'); });
dropZone.addEventListener('dragover', (e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; });
dropZone.addEventListener('dragleave', (e) => {
  e.preventDefault();
  dragCounter = Math.max(0, dragCounter - 1);
  if (dragCounter === 0) dropZone.classList.remove('dragover');
});
dropZone.addEventListener('drop', (e) => {
  e.preventDefault();
  dragCounter = 0;
  dropZone.classList.remove('dragover');
  if (e.dataTransfer && e.dataTransfer.files) addFiles(e.dataTransfer.files);
});

window.addEventListener('beforeunload', (e) => {
  if (selectedFiles.length > 0 && !pending) {
    e.preventDefault();
    e.returnValue = '';
  }
});

$('#openSwissBtn').addEventListener('click', () => {
  copyText(CONFIG.email, 'Email de Jérémy copié + SwissTransfer ouvert !');
  window.open(CONFIG.bigFileTransferUrl, '_blank', 'noopener');
});
$('#openWetransferBtn').addEventListener('click', () => {
  window.open(CONFIG.altTransferUrl, '_blank', 'noopener');
});
$('#copyEmailBtn').addEventListener('click', () => copyText(CONFIG.email, 'Email copié : jerem.haddad24@gmail.com'));
$('#copyContactBtn').addEventListener('click', () => {
  const txt = [
    `Jérémy Haddad — CouscousArt`,
    `Email : ${CONFIG.email}`,
    `Instagram : ${CONFIG.instagramHandle} (${CONFIG.instagram})`,
    `LinkedIn : ${CONFIG.linkedin}`,
    `Portfolio : ${CONFIG.portfolio}`,
    `Ville : Marseille, France`,
  ].join('\n');
  copyText(txt, 'Toutes les coordonnées (sans numéro !) sont copiées.');
});

$('#fLink').addEventListener('input', () => $('#fLink').setCustomValidity(''));

const typeLabels = {
  impression: 'Impression 3D depuis fichier',
  sculpture: 'Sculpture 3D sur mesure',
  portrait: 'Portrait / animal d’après photos',
  figurine: 'Commande boutique',
  mascotte: 'Mascotte entreprise / marque',
  autre: 'Autre idée folle',
};

function buildBriefText() {
  const { attached, external } = routeFiles();
  const nom = $('#fNom').value.trim() || '(non précisé)';
  const email = $('#fEmail').value.trim() || '(non précisé)';
  const typeVal = $('#fType').value;
  const typeText = typeVal ? ($('#fType').selectedOptions[0]?.textContent || typeLabels[typeVal]) : '(non précisé)';
  const insta = ideaForm.querySelector('[name="instagram"]').value.trim();
  const budget = $('#fBudget').value;
  const taille = ideaForm.querySelector('[name="taille_quantite"]').value.trim();
  const delai = ideaForm.querySelector('[name="delai_souhaite"]').value.trim();
  const link = $('#fLink').value.trim();
  const msg = $('#fMessage').value.trim();

  const out = [
    `BRIEF PROJET 3D — COUSCOUSART (Réf. ${currentRef})`,
    `==============================================`,
    `Nom / Pseudo : ${nom}`,
    `Email : ${email}`,
    insta ? `Instagram : ${insta}` : null,
    `Type de projet : ${typeText}`,
    `Budget envisagé : ${budget}`,
    taille ? `Taille / quantité : ${taille}` : null,
    delai ? `Délai souhaité : ${delai}` : null,
    ``,
    `MESSAGE :`,
    msg || '(pas de message)',
    ``,
  ].filter((x) => x !== null);

  if (cart.length) {
    out.push(`SÉLECTION BOUTIQUE JOINTE :`, cartLinesText(), ``);
  }
  if (attached.length) {
    out.push(`FICHIERS EN PIÈCE JOINTE DANS L'EMAIL (${attached.length}) :`);
    attached.forEach((it) => out.push(`- ${it.file.name} (${formatBytes(it.file.size)})`));
    out.push('');
  }
  if (external.length || link) {
    out.push(`FICHIERS TRANSFÉRÉS PAR LIEN :`);
    external.forEach((it) => out.push(`- ${it.file.name} (${formatBytes(it.file.size)}) — envoyé séparément via transfert cloud`));
    if (link) out.push(`Lien : ${link}`);
    out.push('');
  }
  out.push(`Contact direct Jérémy : ${CONFIG.email} | Instagram ${CONFIG.instagramHandle}`);
  return out.join('\n');
}

function updateBriefLinks() {
  if (nextInput) {
    if (location.protocol === 'http:' || location.protocol === 'https:') {
      nextInput.value = new URL('merci.html', location.href).href;
    } else {
      nextInput.value = '';
    }
  }
  if (refInput) refInput.value = currentRef;
  $('#formSubject').value = `CouscousArt — ${typeLabels[$('#fType').value] || 'Nouveau projet 3D'} — ${currentRef}`;
  $('#cartFieldInput').value = cartLinesText();

  const subject = `Projet 3D CouscousArt — ${$('#fType').value ? typeLabels[$('#fType').value] : 'Nouvelle idée'} (${currentRef})`;
  const brief = buildBriefText();
  const shortBrief = brief.length > 1750 ? brief.slice(0, 1750) + '\n… [Brief complet en fichier .txt ou à coller]' : brief;
  $('#mailtoFallbackBtn').href = `mailto:${CONFIG.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(shortBrief)}`;
}

$('#downloadBriefBtn').addEventListener('click', () => {
  const blob = new Blob([buildBriefText()], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `brief-couscousart-${currentRef}.txt`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  showToast('Brief téléchargé au format .txt !');
});

$('#copyBriefBtn').addEventListener('click', () => copyBriefTextAction());

function copyBriefTextAction() {
  copyText(buildBriefText(), 'Texte complet du brief copié ! Colle-le dans un mail ou en DM Instagram.');
}

/* Liens de pré-remplissage (boutons services / offres / hero) */
const budgetAliases = {
  '50-100': '50 à 100 €',
  '100-250': '100 à 250 €',
};
const defaultPrompts = {
  impression: 'Bonjour Jérémy, j’aimerais une impression 3D à partir de mes fichiers (ou d’une idée à modéliser). Voici les détails et mes références : ',
  sculpture: 'Bonjour Jérémy, j’aimerais faire sculpter en 3D une idée / un personnage. Voici mon concept et mes références en images : ',
  portrait: 'Bonjour Jérémy, j’aimerais un portrait / buste sculpté d’après des photos. Voici mes premières références en pièce jointe : ',
};

$$('[data-prefill-type]').forEach((link) => {
  link.addEventListener('click', () => {
    const t = link.dataset.prefillType;
    if ($('#fType').querySelector(`option[value="${t}"]`)) $('#fType').value = t;
    const bRaw = link.dataset.prefillBudget;
    if (bRaw) {
      const bVal = budgetAliases[bRaw] || bRaw;
      if ($('#fBudget').querySelector(`option[value="${CSS.escape(bVal)}"]`) || Array.from($('#fBudget').options).some((o) => o.value === bVal)) {
        $('#fBudget').value = bVal;
      }
    }
    const msgArea = $('#fMessage');
    const msg = link.dataset.prefillMsg || defaultPrompts[t];
    if (msg && (!msgArea.value.trim() || msgArea.dataset.autoPrefill === '1')) {
      msgArea.value = msg;
      msgArea.dataset.autoPrefill = '1';
    }
    updateBriefLinks();
  });
});
$$('#ideaForm input, #ideaForm select, #ideaForm textarea').forEach((el) => {
  el.addEventListener('input', () => {
    if (el.id === 'fMessage') el.dataset.autoPrefill = '0';
    updateBriefLinks();
  });
});

/* Envoi via iframe cachée (multipart natif : garantit les pièces jointes email) */
const formStatus = $('#formStatus');
const submitBtn = $('#submitBtn');
const frame = $('#formsubmitFrame');

function setStatus(kind, html) {
  formStatus.hidden = false;
  formStatus.className = `form-status is-${kind}`;
  formStatus.innerHTML = html;
}

function cleanupPending() {
  if (!pending) return;
  clearTimeout(pending.stallTimer);
  clearTimeout(pending.slowTimer);
  clearTimeout(pending.hardTimer);
  pending = null;
  submitBtn.disabled = false;
  submitBtn.querySelector('span').textContent = 'ENVOYER MON PROJET À JÉRÉMY';
  $('#formFallback').hidden = true;
}

window.addEventListener('message', (e) => {
  if (e.origin !== window.location.origin) return;
  if (!e.data || e.data.type !== 'couscousart-merci') return;
  if (!pending) return;
  const { attachedCount } = pending;
  cleanupPending();
  $('#formFallback').hidden = true;
  setStatus('success', `
    <h3>★ Envoyé et confirmé, 5 sur 5 ! (Réf. ${esc(currentRef)})</h3>
    <p>Ton message et <strong>${attachedCount} pièce(s) jointe(s)</strong> sont bien partis vers <strong>${esc(CONFIG.email)}</strong>. Un accusé de réception automatique t’a aussi été envoyé si ta boîte le permet (pense à vérifier ton dossier spam).</p>
    <p>Jérémy te répond personnellement sous 24 à 48 h ouvrées. Une envie d’échanger plus vite ? <a href="${CONFIG.instagram}" target="_blank" rel="noopener noreferrer"><strong>Envoie ta réf ${esc(currentRef)} en DM à @couscousart ↗</strong></a></p>
  `);
  sfx.fanfare();
  showToast('Message confirmé par le serveur d’envoi !');
  clearAllFiles();
  cart = [];
  saveCart();
  renderCart();
  currentRef = makeRef();
  updateBriefLinks();
  formStatus.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
});

function onPendingFrameLoad() {
  if (!pending) return;
  pending.lastFrameLoad = Date.now();
  scheduleStallCheck();
}

function scheduleStallCheck() {
  if (!pending) return;
  clearTimeout(pending.stallTimer);
  pending.stallTimer = setTimeout(() => {
    if (!pending) return;
    // On laisse passer 5,5 s d'inactivité après le dernier chargement de l'iframe avant d'afficher l'aide d'activation.
    if (Date.now() - pending.lastFrameLoad < 5400) {
      scheduleStallCheck();
      return;
    }
    submitBtn.disabled = false;
    submitBtn.querySelector('span').textContent = 'RÉESSAYER L’ENVOI';
    setStatus('warn', `
      <h3>La confirmation n’a pas pu être vérifiée automatiquement.</h3>
      <p>Cela arrive dans 2 cas : soit la connexion a été lente, soit c’est le <strong>tout premier envoi</strong> de ce site via FormSubmit.</p>
      <p><strong>Cas du premier envoi :</strong> FormSubmit envoie un email d’activation à Jérémy (${esc(CONFIG.email)}). Il faut cliquer une fois sur le lien d’activation dans cette boîte mail, puis renvoyer le formulaire — les pièces jointes sont toujours là !</p>
      <p>Sinon, rien n’est perdu : utilise l’un des boutons de secours ci-dessous pour envoyer ton brief immédiatement.</p>
    `);
    $('#formFallback').hidden = false;
    updateBriefLinks();
  }, 5600);
}

frame.addEventListener('load', onPendingFrameLoad);

ideaForm.addEventListener('submit', (e) => {
  e.preventDefault();
  $('#fLink').setCustomValidity('');

  if (ideaForm.querySelector('[name="_honey"]').value) return; // honeypot anti-spam

  const { attached, external } = routeFiles();
  if (external.length > 0 && !$('#fLink').value.trim()) {
    $('#fLink').setCustomValidity('Tu as des fichiers trop lourds pour l’email (« Via ton lien »). Ajoute un lien de téléchargement SwissTransfer / Drive ou retire ces fichiers de la liste.');
    $('#fLink').reportValidity();
    $('#bigFileHelp').scrollIntoView({ behavior: 'smooth', block: 'center' });
    return;
  }

  if (!ideaForm.reportValidity()) return;

  if (location.protocol === 'file:') {
    setStatus('warn', `<h3>Site ouvert en simple fichier (file://)</h3><p>Pour envoyer directement au serveur mail, ouvre le site avec <strong>LANCER_LE_SITE.bat</strong> (adresse http://localhost:…) ou sur la version en ligne. Ton brief complet est prêt ci-dessous :</p>`);
    $('#formFallback').hidden = false;
    updateBriefLinks();
    return;
  }

  cleanupPending();
  $('#formFallback').hidden = true;
  updateBriefLinks();
  syncNativeFileInputs(attached);

  submitBtn.disabled = true;
  submitBtn.querySelector('span').textContent = 'ENVOI EN COURS…';
  setStatus('loading', '<div class="spinner"></div><div><strong>Transmission de ton brief et de tes fichiers…</strong><br><span style="font-size:13px">Ne ferme pas cette fenêtre pendant quelques secondes.</span></div>');

  pending = {
    ref: currentRef,
    attachedCount: attached.length,
    lastFrameLoad: Date.now(),
    stallTimer: null,
    slowTimer: null,
    hardTimer: null,
  };
  pending.slowTimer = setTimeout(() => {
    if (!pending) return;
    setStatus('loading', '<div class="spinner"></div><div><strong>Toujours en cours d’envoi…</strong><br><span style="font-size:13px">Le service d’envoi gratuit peut prendre 1 à 2 minutes. C’est normal : ne clique pas une deuxième fois et ne ferme pas la page.</span></div>');
  }, 15000);
  pending.hardTimer = setTimeout(() => {
    if (!pending) return;
    submitBtn.disabled = false;
    submitBtn.querySelector('span').textContent = 'RÉESSAYER L’ENVOI';
    setStatus('warn', `<h3>Le serveur d’envoi gratuit n’a pas confirmé à temps (plus de 2 minutes).</h3><p>Si tu n’as pas encore cliqué sur le lien d’activation FormSubmit reçu dans ta boîte Gmail (${esc(CONFIG.email)}), fais-le puis revérifie ton dossier spam. Sinon leur serveur est momentanément saturé : réessaie une fois, ou envoie ton brief immédiatement avec les boutons de secours ci-dessous (ton texte et tes fichiers sont toujours là).</p>`);
    $('#formFallback').hidden = false;
    updateBriefLinks();
  }, 125000);

  // Soumission native multipart/form-data vers l'iframe cachée
  HTMLFormElement.prototype.submit.call(ideaForm);
});

/* ---------------- Divers UI ---------------- */
$('#soundToggle').addEventListener('click', () => {
  setSoundOn(!soundOn);
  showToast(soundOn ? 'Son activé : pub parlée, musique d’ambiance et effets !' : 'Son coupé.');
});

$('#backToTopBtn').addEventListener('click', () => {
  sfx.pop();
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
});

$('#menuBtn').addEventListener('click', () => {
  const nav = $('#mainNav');
  const open = nav.classList.toggle('is-open');
  $('#menuBtn').setAttribute('aria-expanded', String(open));
});
$$('#mainNav a').forEach((a) => a.addEventListener('click', () => {
  $('#mainNav').classList.remove('is-open');
  $('#menuBtn').setAttribute('aria-expanded', 'false');
}));

$('#yearNow').textContent = String(new Date().getFullYear());

/* Init après chargement du catalogue éditable par le CMS */
async function initApp() {
  await loadCatalogue();
  buildTvChannels();
  setupHiddenFormFields();
  tvPlayer.muted = true;
  tvPlayer.defaultMuted = true;
  syncSoundUI();
  syncTvPlayIcon();
  updateGlobalTurnButton();
  renderProducts();
  renderCart();
  renderFileList();
  updateBriefLinks();
  syncAudioForChannel();
  flashLowerThird();
  setTimeout(syncTvPlayIcon, 500);
}
initApp();
