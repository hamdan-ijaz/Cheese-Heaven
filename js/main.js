/* ==========================================================
   Cheese Heaven – main.js
   Front-end demo logic. Cart lives in localStorage so the
   whole flow (shop → cart → checkout → success) works without
   a backend. Replace the Cart store with API calls in Laravel.
   ========================================================== */
(() => {
  'use strict';

  const DELIVERY = { Lahore: 200, Sialkot: 250 };
  const COUPONS = { CHEESE10: 0.10 };            // demo coupon: 10% off subtotal
  const KEYS = { cart: 'ch_cart', city: 'ch_city', coupon: 'ch_coupon', order: 'ch_last_order' };
  const WHATSAPP = '923244444085';               // business number that receives orders

  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const money = (n) => 'Rs. ' + Math.round(n).toLocaleString('en-US');
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Storage helpers ---------- */
  const store = {
    get(key, fallback) {
      try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch { return fallback; }
    },
    set(key, value) {
      try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage unavailable */ }
    },
    remove(key) { try { localStorage.removeItem(key); } catch { /* noop */ } }
  };

  /* ---------- Cart store ---------- */
  const Cart = {
    items() { return store.get(KEYS.cart, []); },
    save(items) { store.set(KEYS.cart, items); updateCartCount(); },
    add(product, qty = 1) {
      const items = this.items();
      const found = items.find((i) => i.id === product.id);
      if (found) found.qty = Math.min(found.qty + qty, 50);
      else items.push({ ...product, qty });
      this.save(items);
    },
    setQty(id, qty) {
      const items = this.items().map((i) => (i.id === id ? { ...i, qty: Math.max(1, Math.min(qty, 50)) } : i));
      this.save(items);
    },
    remove(id) { this.save(this.items().filter((i) => i.id !== id)); },
    clear() { this.save([]); },
    count() { return this.items().reduce((n, i) => n + i.qty, 0); },
    subtotal() { return this.items().reduce((n, i) => n + i.price * i.qty, 0); }
  };

  const getCity = () => store.get(KEYS.city, 'Lahore');
  const getCoupon = () => store.get(KEYS.coupon, null);

  const totals = () => {
    const subtotal = Cart.subtotal();
    const city = getCity();
    const delivery = subtotal > 0 ? (DELIVERY[city] ?? DELIVERY.Lahore) : 0;
    const code = getCoupon();
    const discount = code && COUPONS[code] ? Math.round(subtotal * COUPONS[code]) : 0;
    return { subtotal, delivery, discount, total: subtotal + delivery - discount, city, code };
  };

  /* ---------- WhatsApp order message ---------- */
  const waLink = (text) => `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(text)}`;

  const orderMessage = (o) => {
    const lines = [
      `*New Order – Cheese Heaven*`,
      `Order No: ${o.id}`,
      '',
      `*Items*`,
      ...o.items.map((i) => `• ${i.name} (${i.weight}) x${i.qty} – ${money(i.price * i.qty)}`),
      '',
      `Subtotal: ${money(o.subtotal)}`,
      `Delivery (${o.city}): ${money(o.delivery)}`
    ];
    if (o.discount) lines.push(`Discount: - ${money(o.discount)}`);
    lines.push(
      `*Total: ${money(o.total)}*`,
      '',
      `*Customer*`,
      `Name: ${o.name}`,
      `Phone: ${o.phone}`,
      `City: ${o.city}`,
      `Address: ${o.address}`,
      `Payment: ${o.payment}`
    );
    if (o.notes) lines.push(`Notes: ${o.notes}`);
    return lines.join('\n');
  };

  /* Read product data from a card or product page */
  const productFrom = (el) => {
    const d = el.dataset;
    const name = d.name || $('.product-title', el)?.textContent.trim() || 'Cheese';
    const weight = d.weight || $('.product-weight', el)?.textContent.trim() || '';
    const price = Number(d.price) || Number(($('.product-price', el)?.textContent || '0').replace(/[^\d]/g, ''));
    const img = d.img || $('img', el)?.getAttribute('src') || '';
    return { id: d.id || slug(`${name} ${weight}`), name, weight, price, img };
  };

  /* ---------- Cart count badges ---------- */
  function updateCartCount(bump = false) {
    const n = Cart.count();
    $$('.js-cart-count').forEach((el) => {
      el.textContent = n;
      if (bump) { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }
    });
  }

  /* ---------- Toast ---------- */
  let toastTimer;
  const showToast = (msg) => {
    const toast = $('#cartToast');
    if (!toast) return;
    toast.textContent = msg;
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('show'), 2200);
  };

  /* ==========================================================
     GLOBAL
     ========================================================== */
  function initGlobal() {
    updateCartCount();

    // Sticky header shadow
    const header = $('#siteHeader');
    const onScroll = () => header && header.classList.toggle('is-scrolled', window.scrollY > 40);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    // Add to cart (cards + product page)
    document.addEventListener('click', (e) => {
      const btn = e.target.closest('.js-add-cart, .js-buy-now');
      if (!btn) return;
      const source = btn.closest('[data-product-source]') || btn.closest('article');
      if (!source) return;
      const product = productFrom(source);
      const qty = Number($('.js-qty-input', source)?.value) || 1;
      Cart.add(product, qty);
      updateCartCount(true);

      if (btn.classList.contains('js-buy-now')) { window.location.href = 'checkout.html'; return; }

      if (!btn.dataset.original) btn.dataset.original = btn.innerHTML;
      btn.classList.add('is-added');
      btn.innerHTML = '<i class="bi bi-check2"></i> Added';
      setTimeout(() => { btn.classList.remove('is-added'); btn.innerHTML = btn.dataset.original; }, 1400);
      showToast(`${product.name} ${product.weight} added to cart`);
    });

    // Wishlist toggle
    document.addEventListener('click', (e) => {
      const btn = e.target.closest('.wish-btn');
      if (!btn) return;
      const active = btn.classList.toggle('is-active');
      btn.setAttribute('aria-pressed', active);
      btn.innerHTML = active ? '<i class="bi bi-heart-fill"></i>' : '<i class="bi bi-heart"></i>';
    });

    // Quantity steppers
    document.addEventListener('click', (e) => {
      const btn = e.target.closest('.js-qty-minus, .js-qty-plus');
      if (!btn) return;
      const input = $('.js-qty-input', btn.closest('.qty-stepper'));
      if (!input) return;
      const min = Number(input.min) || 1;
      const max = Number(input.max) || 50;
      const next = Number(input.value || 1) + (btn.classList.contains('js-qty-plus') ? 1 : -1);
      input.value = Math.max(min, Math.min(max, next));
      input.dispatchEvent(new Event('change', { bubbles: true }));
    });

    // Newsletter
    const form = $('#newsletterForm');
    const msg = $('#newsletterMsg');
    form?.addEventListener('submit', (e) => {
      e.preventDefault();
      const input = $('input[type="email"]', form);
      const ok = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.value.trim());
      msg.className = 'newsletter-msg ' + (ok ? 'is-ok' : 'is-error');
      msg.textContent = ok ? 'Subscribed! Watch your inbox for deals.' : 'Enter a valid email address, e.g. name@example.com';
      if (ok) form.reset();
    });

    // Close offcanvas menu on link click
    $$('#mobileMenu a').forEach((a) => a.addEventListener('click', () => {
      const oc = window.bootstrap && bootstrap.Offcanvas.getInstance($('#mobileMenu'));
      oc && oc.hide();
    }));

    // Show/hide password
    document.addEventListener('click', (e) => {
      const btn = e.target.closest('.js-toggle-pass');
      if (!btn) return;
      const input = $('input', btn.closest('.pass-wrap'));
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      btn.innerHTML = show ? '<i class="bi bi-eye-slash"></i>' : '<i class="bi bi-eye"></i>';
      btn.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
    });

    // Scroll reveal
    const revealEls = $$('.fade-up');
    if (!('IntersectionObserver' in window) || reduceMotion) {
      revealEls.forEach((el) => el.classList.add('is-visible'));
    } else {
      const io = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) { entry.target.classList.add('is-visible'); io.unobserve(entry.target); }
        });
      }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
      revealEls.forEach((el) => io.observe(el));
    }
  }

  /* ==========================================================
     SWIPERS
     ========================================================== */
  function initSwipers() {
    if (typeof Swiper === 'undefined') return;

    if ($('.hero-swiper')) new Swiper('.hero-swiper', {
      loop: true,
      speed: reduceMotion ? 0 : 700,
      effect: 'fade',
      fadeEffect: { crossFade: true },
      autoplay: reduceMotion ? false : { delay: 5500, disableOnInteraction: false, pauseOnMouseEnter: true },
      pagination: { el: '.hero-pagination', clickable: true }
    });

    if ($('.products-swiper')) new Swiper('.products-swiper', {
      slidesPerView: 2,
      grid: { rows: 2, fill: 'row' },
      spaceBetween: 10,
      speed: 500,
      pagination: { el: '.products-pagination', clickable: true },
      breakpoints: {
        768: { slidesPerView: 3, grid: { rows: 2, fill: 'row' }, spaceBetween: 16 },
        1200: { slidesPerView: 6, grid: { rows: 2, fill: 'row' }, spaceBetween: 20 }
      }
    });

    if ($('.deals-swiper')) new Swiper('.deals-swiper', {
      slidesPerView: 2,
      spaceBetween: 10,
      speed: 500,
      pagination: { el: '.deals-pagination', clickable: true },
      breakpoints: { 768: { slidesPerView: 3, spaceBetween: 16 }, 1200: { slidesPerView: 3, spaceBetween: 20 } }
    });

    if ($('.reviews-swiper')) new Swiper('.reviews-swiper', {
      slidesPerView: 1,
      spaceBetween: 14,
      speed: 500,
      autoplay: reduceMotion ? false : { delay: 6000, disableOnInteraction: true },
      pagination: { el: '.reviews-pagination', clickable: true },
      breakpoints: { 768: { slidesPerView: 2, spaceBetween: 20 }, 1200: { slidesPerView: 3, spaceBetween: 24 } }
    });

    if ($('.related-swiper')) new Swiper('.related-swiper', {
      slidesPerView: 2,
      spaceBetween: 10,
      speed: 500,
      pagination: { el: '.related-pagination', clickable: true },
      breakpoints: { 768: { slidesPerView: 3, spaceBetween: 16 }, 1200: { slidesPerView: 5, spaceBetween: 20 } }
    });
  }

  /* ==========================================================
     SHOP – filters, search, sort
     ========================================================== */
  function initShop() {
    const grid = $('#shopGrid');
    if (!grid) return;
    const items = $$('.shop-item', grid);
    const search = $('#shopSearch');
    const sort = $('#shopSort');
    const count = $('#shopCount');
    const empty = $('#shopEmpty');

    // Prefill from URL (?q=mozzarella&cat=slices)
    const params = new URLSearchParams(location.search);
    if (params.get('q')) search.value = params.get('q');
    if (params.get('cat')) $$('.js-filter-cat').forEach((c) => { c.checked = c.value === params.get('cat'); });

    const apply = () => {
      const q = search.value.trim().toLowerCase();
      const cats = $$('.js-filter-cat:checked').map((c) => c.value);
      const weights = $$('.js-filter-weight:checked').map((c) => c.value);
      const [min, max] = ($('.js-filter-price:checked')?.value || 'all') === 'all'
        ? [0, Infinity]
        : $('.js-filter-price:checked').value.split('-').map(Number);

      let visible = 0;
      items.forEach((item) => {
        const d = $('article', item).dataset;
        const price = Number(d.price);
        const show = (!q || `${d.name} ${d.weight} ${d.category}`.toLowerCase().includes(q))
          && (!cats.length || cats.includes(d.category))
          && (!weights.length || weights.includes(d.weight))
          && price >= min && price <= max;
        item.hidden = !show;
        if (show) visible += 1;
      });

      const sorted = [...items].sort((a, b) => {
        const A = $('article', a).dataset, B = $('article', b).dataset;
        switch (sort.value) {
          case 'price-asc': return A.price - B.price;
          case 'price-desc': return B.price - A.price;
          case 'name': return (A.name + A.weight).localeCompare(B.name + B.weight);
          default: return a.dataset.popular - b.dataset.popular;
        }
      });
      sorted.forEach((el) => grid.appendChild(el));

      count.textContent = visible;
      empty.hidden = visible > 0;
      grid.hidden = visible === 0;
    };

    $$('.js-filter-cat, .js-filter-weight, .js-filter-price').forEach((el) => el.addEventListener('change', apply));
    search.addEventListener('input', apply);
    sort.addEventListener('change', apply);
    $$('.js-filter-reset').forEach((btn) => btn.addEventListener('click', () => {
      search.value = '';
      sort.value = 'popular';
      $$('.js-filter-cat, .js-filter-weight').forEach((c) => { c.checked = false; });
      $('.js-filter-price[value="all"]').checked = true;
      history.replaceState(null, '', location.pathname);
      apply();
    }));
    apply();
  }

  /* ==========================================================
     PRODUCT DETAIL
     ========================================================== */
  function initProduct() {
    const source = $('#pdSource');
    if (!source) return;
    const mainImg = $('#pdMainImg');
    const priceEl = $('#pdPrice');

    const swapImage = (src, cover) => {
      if (mainImg.getAttribute('src') === src) return;
      mainImg.classList.add('is-swapping');
      setTimeout(() => {
        mainImg.src = src;
        mainImg.classList.toggle('is-cover', !!cover);
        mainImg.classList.remove('is-swapping');
      }, reduceMotion ? 0 : 180);
    };

    $$('.pd-thumb').forEach((thumb) => thumb.addEventListener('click', () => {
      $$('.pd-thumb').forEach((t) => t.classList.remove('is-active'));
      thumb.classList.add('is-active');
      swapImage(thumb.dataset.src, thumb.classList.contains('pd-thumb--cover'));
    }));

    $$('.js-weight-option').forEach((opt) => opt.addEventListener('change', () => {
      const d = opt.dataset;
      Object.assign(source.dataset, { id: d.id, weight: d.weight, price: d.price, img: d.img });
      priceEl.textContent = money(Number(d.price));
      const thumb = $$('.pd-thumb').find((t) => t.dataset.src === d.img);
      thumb ? thumb.click() : swapImage(d.img, false);
    }));
  }

  /* ==========================================================
     CART PAGE
     ========================================================== */
  function syncCitySelects() {
    $$('.js-city-select').forEach((sel) => { sel.value = getCity(); });
  }

  function initCartPage() {
    const list = $('#cartItems');
    if (!list) return;
    const layout = $('#cartLayout');
    const empty = $('#cartEmpty');

    const render = () => {
      const items = Cart.items();
      layout.hidden = items.length === 0;
      empty.hidden = items.length > 0;

      list.innerHTML = items.map((i) => `
        <div class="cart-item" data-id="${esc(i.id)}">
          <div class="cart-prod">
            <img src="${esc(i.img)}" alt="${esc(i.name)}" width="72" height="72">
            <div><h3>${esc(i.name)}</h3><span>${esc(i.weight)}</span></div>
          </div>
          <span class="cart-price">${money(i.price)}</span>
          <div class="qty-stepper qty-stepper--sm">
            <button type="button" class="js-qty-minus" aria-label="Decrease quantity"><i class="bi bi-dash"></i></button>
            <input type="number" class="js-qty-input js-cart-qty" value="${i.qty}" min="1" max="50" aria-label="Quantity for ${esc(i.name)}">
            <button type="button" class="js-qty-plus" aria-label="Increase quantity"><i class="bi bi-plus"></i></button>
          </div>
          <span class="cart-line">${money(i.price * i.qty)}</span>
          <button type="button" class="cart-remove js-cart-remove" aria-label="Remove ${esc(i.name)}"><i class="bi bi-x-lg"></i></button>
        </div>`).join('');

      const t = totals();
      $('#cartSubtotal').textContent = money(t.subtotal);
      $('#cartDelivery').textContent = money(t.delivery);
      $('#cartDiscountRow').hidden = !t.discount;
      $('#cartDiscount').textContent = '- ' + money(t.discount);
      $('#cartTotal').textContent = money(t.total);
      if (t.code) $('#couponInput').value = t.code;
    };

    list.addEventListener('change', (e) => {
      if (!e.target.classList.contains('js-cart-qty')) return;
      Cart.setQty(e.target.closest('.cart-item').dataset.id, Number(e.target.value) || 1);
      render();
    });
    list.addEventListener('click', (e) => {
      const btn = e.target.closest('.js-cart-remove');
      if (!btn) return;
      Cart.remove(btn.closest('.cart-item').dataset.id);
      render();
    });
    $('.js-clear-cart')?.addEventListener('click', () => { Cart.clear(); render(); });

    $('#cartCity').addEventListener('change', (e) => { store.set(KEYS.city, e.target.value); render(); });

    $('#couponForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const code = $('#couponInput').value.trim().toUpperCase();
      const msg = $('#couponMsg');
      if (COUPONS[code]) {
        store.set(KEYS.coupon, code);
        msg.className = 'coupon-msg is-ok';
        msg.textContent = `${code} applied – ${COUPONS[code] * 100}% off.`;
      } else {
        store.remove(KEYS.coupon);
        msg.className = 'coupon-msg is-error';
        msg.textContent = code ? 'This code is not valid.' : 'Enter a coupon code.';
      }
      render();
    });

    syncCitySelects();
    render();
  }

  /* ==========================================================
     CHECKOUT
     ========================================================== */
  function initCheckout() {
    const form = $('#checkoutForm');
    if (!form) return;
    const alertBox = $('#checkoutAlert');

    const render = () => {
      const items = Cart.items();
      $('#checkoutItems').innerHTML = items.length
        ? items.map((i) => `
          <li class="mini-item">
            <span class="mini-thumb"><img src="${esc(i.img)}" alt="" width="56" height="56"><b>${i.qty}</b></span>
            <div><h3>${esc(i.name)}</h3><span>${esc(i.weight)}</span></div>
            <strong>${money(i.price * i.qty)}</strong>
          </li>`).join('')
        : '<li class="summary-note">Your cart is empty. <a href="shop.html" class="text-link">Add products</a></li>';

      const t = totals();
      $('#coSubtotal').textContent = money(t.subtotal);
      $('#coCityLabel').textContent = t.city;
      $('#coDelivery').textContent = money(t.delivery);
      $('#coDiscountRow').hidden = !t.discount;
      $('#coDiscount').textContent = '- ' + money(t.discount);
      $('#coTotal').textContent = money(t.total);
    };

    $('#coCity').addEventListener('change', (e) => { store.set(KEYS.city, e.target.value); render(); });

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      alertBox.hidden = true;

      if (!Cart.items().length) {
        alertBox.textContent = 'Your cart is empty. Add products before placing an order.';
        alertBox.hidden = false;
        return;
      }
      form.classList.add('was-validated');
      if (!form.checkValidity()) {
        const firstInvalid = $(':invalid', form);
        firstInvalid?.focus();
        alertBox.textContent = 'Fill in the highlighted fields to place your order.';
        alertBox.hidden = false;
        return;
      }

      const data = new FormData(form);
      const t = totals();
      const order = {
        id: 'CH-' + Date.now().toString().slice(-6),
        items: Cart.items(),
        ...t,
        name: data.get('name'),
        phone: data.get('phone'),
        address: [data.get('area'), data.get('address')].filter(Boolean).join(', '),
        notes: data.get('notes'),
        payment: data.get('payment'),
        date: new Date().toISOString()
      };
      store.set(KEYS.order, order);
      Cart.clear();
      store.remove(KEYS.coupon);
      window.location.href = 'order-success.html';
    });

    syncCitySelects();
    render();
  }

  /* ==========================================================
     ORDER SUCCESS
     ========================================================== */
  function initSuccess() {
    if (!$('#successId')) return;
    const o = store.get(KEYS.order, null);
    if (!o) return;
    $('#successId').textContent = o.id;
    $('#successName').textContent = o.name ? ', ' + o.name.split(' ')[0] : '';
    $('#successPhone').textContent = o.phone;
    $('#successItems').innerHTML = o.items.map((i) => `
      <li class="mini-item">
        <span class="mini-thumb"><img src="${esc(i.img)}" alt="" width="56" height="56"><b>${i.qty}</b></span>
        <div><h3>${esc(i.name)}</h3><span>${esc(i.weight)}</span></div>
        <strong>${money(i.price * i.qty)}</strong>
      </li>`).join('');
    $('#successSubtotal').textContent = money(o.subtotal);
    $('#successDiscountRow').hidden = !o.discount;
    $('#successDiscount').textContent = '- ' + money(o.discount || 0);
    $('#successCity').textContent = o.city;
    $('#successDelivery').textContent = money(o.delivery);
    $('#successPayment').textContent = o.payment;
    $('#successTotal').textContent = money(o.total);
    $('#successSummary').hidden = false;

    // Pre-fill the WhatsApp button with the full order details
    const waBtn = $('#successWhatsApp');
    if (waBtn) waBtn.href = waLink(orderMessage(o));
  }

  /* ==========================================================
     CONTACT + ACCOUNT (demo forms)
     ========================================================== */
  function initDemoForms() {
    const handle = (form, success) => form.addEventListener('submit', (e) => {
      e.preventDefault();
      form.classList.add('was-validated');
      if (!form.checkValidity()) { $(':invalid', form)?.focus(); return; }
      success.hidden = false;
      form.classList.remove('was-validated');
      form.reset();
      setTimeout(() => { success.hidden = true; }, 4000);
    });

    const contact = $('#contactForm');
    if (contact) handle(contact, $('#contactSuccess'));
    $$('.js-demo-form').forEach((f) => handle(f, $('.form-success', f)));
  }

  /* ---------- Boot ---------- */
  document.addEventListener('DOMContentLoaded', () => {
    initGlobal();
    initSwipers();
    initShop();
    initProduct();
    initCartPage();
    initCheckout();
    initSuccess();
    initDemoForms();
  });
})();
