/* CB Perfume: live store layer (bag, accounts, checkout, orders, wishlist, contact).
   Loaded after site.js on the server-hosted storefront. */
(() => {
  'use strict';

  /* ---------- helpers ---------- */
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const inr = (v) => '₹' + Number(v || 0).toLocaleString('en-IN');

  async function api(url, { method = 'GET', body } = {}) {
    const r = await fetch(url, {
      method,
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'cb-fetch' },
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) {
      const e = new Error(data.error || 'Something went wrong. Please try again.');
      e.status = r.status;
      e.details = data.details;
      throw e;
    }
    return data;
  }

  let catalog = [];
  try {
    catalog = JSON.parse($('#products-data').textContent);
  } catch {
    catalog = [];
  }
  const bySlug = (slug) => catalog.find((p) => p.slug === slug);

  const toast = (msg) => {
    const t = $('#toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(t._t);
    t._t = setTimeout(() => t.classList.remove('show'), 2600);
  };

  /* ---------- state ---------- */
  const CART_KEY = 'cb_cart_v1';
  let user = null;
  let adminUrl = '';
  let cart = [];
  try {
    cart = JSON.parse(localStorage.getItem(CART_KEY) || '[]').filter((i) => i && i.slug && i.size && i.qty > 0);
  } catch {
    cart = [];
  }
  const saveCart = () => {
    try {
      localStorage.setItem(CART_KEY, JSON.stringify(cart));
    } catch {
      /* private mode */
    }
    renderCount();
  };
  const renderCount = () => {
    const c = $('#bagCount');
    if (c) c.textContent = cart.reduce((s, i) => s + i.qty, 0);
  };

  /* ---------- UI shell (drawer + modal) ---------- */
  document.body.insertAdjacentHTML(
    'beforeend',
    `<div class="cb-scrim" id="cbScrim" hidden></div>
     <aside class="cb-drawer" id="cbDrawer" aria-label="Your bag" aria-hidden="true">
       <header><h3>Your bag</h3><button class="cb-x" data-close aria-label="Close">×</button></header>
       <div class="cb-drawer-body" id="cbBagBody"></div>
       <footer id="cbBagFoot"></footer>
     </aside>
     <div class="cb-modal" id="cbModal" role="dialog" aria-modal="true" hidden>
       <div class="cb-card"><button class="cb-x" data-close aria-label="Close">×</button><div id="cbModalBody"></div></div>
     </div>`
  );
  const scrim = $('#cbScrim');
  const drawer = $('#cbDrawer');
  const modal = $('#cbModal');
  const mbody = $('#cbModalBody');

  function closeAll() {
    drawer.classList.remove('open');
    drawer.setAttribute('aria-hidden', 'true');
    modal.hidden = true;
    scrim.hidden = true;
    document.documentElement.classList.remove('cb-lock');
  }
  function openDrawer() {
    closeAll();
    scrim.hidden = false;
    drawer.classList.add('open');
    drawer.setAttribute('aria-hidden', 'false');
    document.documentElement.classList.add('cb-lock');
    renderBag();
  }
  function openModal(html) {
    drawer.classList.remove('open');
    scrim.hidden = false;
    modal.hidden = false;
    mbody.innerHTML = html;
    document.documentElement.classList.add('cb-lock');
    const first = mbody.querySelector('input,button');
    if (first) setTimeout(() => first.focus(), 50);
  }
  scrim.addEventListener('click', closeAll);
  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-close]')) closeAll();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeAll();
  });

  /* ---------- bag ---------- */
  function add(slug, size, name) {
    const p = bySlug(slug);
    if (!p) return toast('This perfume is not available right now.');
    const line = cart.find((i) => i.slug === slug && i.size === size);
    if (line) line.qty = Math.min(10, line.qty + 1);
    else cart.push({ slug, size, qty: 1 });
    saveCart();
    toast(`✦ ${name || p.n} added to your bag`);
  }

  let quoteSeq = 0;
  async function renderBag() {
    const body = $('#cbBagBody');
    const foot = $('#cbBagFoot');
    if (!cart.length) {
      body.innerHTML = `<div class="cb-empty"><p>Your bag is empty.</p><a href="#shop" class="cb-btn" data-close>Explore fragrances</a></div>`;
      foot.innerHTML = '';
      return;
    }
    body.innerHTML = cart
      .map((i, idx) => {
        const p = bySlug(i.slug) || {};
        const v = (p.variants || []).find((x) => x.size === i.size) || {};
        return `<div class="cb-line" data-idx="${idx}">
          <div class="cb-thumb" style="background-image:url('${esc(p.img || '')}')"></div>
          <div class="cb-line-info"><b>${esc(p.n || i.slug)}</b><small>${esc(i.size)} · ${esc(p.f || '')}</small>
            <div class="cb-qty"><button data-q="-1" aria-label="Less">−</button><span>${i.qty}</span><button data-q="1" aria-label="More">+</button><button class="cb-rm" data-rm>Remove</button></div></div>
          <div class="cb-line-price">${inr((v.price || p.p || 0) * i.qty)}</div></div>`;
      })
      .join('');
    foot.innerHTML = `<div class="cb-totals">Calculating…</div>`;
    const seq = ++quoteSeq;
    try {
      const q = await api('/api/cart/quote', { method: 'POST', body: { items: cart.map(({ slug, size, qty }) => ({ slug, size, qty })) } });
      if (seq !== quoteSeq) return;
      const left = q.freeShippingThreshold - q.subtotal;
      foot.innerHTML = `<div class="cb-totals">
          <div><span>Subtotal</span><span>${inr(q.subtotal)}</span></div>
          <div><span>Shipping</span><span>${q.shipping ? inr(q.shipping) : 'Free'}</span></div>
          <div class="cb-total"><span>Total</span><span>${inr(q.total)}</span></div>
          ${left > 0 ? `<p class="cb-note">Add ${inr(left)} more for free shipping.</p>` : ''}
        </div><button class="cb-btn cb-wide" id="cbCheckout">Checkout securely</button>`;
    } catch (e) {
      if (seq !== quoteSeq) return;
      const bad = (e.details || []).map((d) => `${esc((bySlug(d.slug) || {}).n || d.slug)} (${esc(d.size)}): ${d.reason === 'insufficient_stock' ? `only ${d.available} left` : 'not available'}`);
      foot.innerHTML = `<div class="cb-error">${esc(e.message)}${bad.length ? '<br>' + bad.join('<br>') : ''}</div>`;
    }
  }

  $('#cbBagBody').addEventListener('click', (e) => {
    const line = e.target.closest('.cb-line');
    if (!line) return;
    const i = cart[+line.dataset.idx];
    if (e.target.closest('[data-rm]')) cart.splice(+line.dataset.idx, 1);
    else if (e.target.closest('[data-q]')) {
      i.qty = Math.max(1, Math.min(10, i.qty + Number(e.target.closest('[data-q]').dataset.q)));
    } else return;
    saveCart();
    renderBag();
  });
  $('#cbBagFoot').addEventListener('click', (e) => {
    if (e.target.id === 'cbCheckout') startCheckout();
  });

  /* ---------- accounts ---------- */
  function authForm(mode = 'login', then = null) {
    const isLogin = mode === 'login';
    openModal(`<h3>${isLogin ? 'Welcome back' : 'Create your account'}</h3>
      <p class="cb-sub">${isLogin ? 'Log in to check out, track orders and save your wishlist.' : 'Join CB Perfume to check out and track your orders.'}</p>
      <form id="cbAuth" class="cb-form" novalidate>
        ${isLogin ? '' : '<label>Name<input name="name" autocomplete="name" required maxlength="80"></label>'}
        <label>Email<input name="email" type="email" autocomplete="email" required maxlength="120"></label>
        ${isLogin ? '' : '<label>Mobile (optional)<input name="phone" inputmode="numeric" autocomplete="tel" maxlength="13" placeholder="10-digit mobile"></label>'}
        <label>Password<input name="password" type="password" autocomplete="${isLogin ? 'current-password' : 'new-password'}" required minlength="${isLogin ? 1 : 8}" maxlength="128"></label>
        ${isLogin ? '' : '<small class="cb-hint">At least 8 characters, with a letter and a number.</small>'}
        <div class="cb-error" id="cbAuthErr" hidden></div>
        <button class="cb-btn cb-wide" type="submit">${isLogin ? 'Log in' : 'Create account'}</button>
      </form>
      <p class="cb-switch">${isLogin ? 'New to CB Perfume?' : 'Already have an account?'} <button class="cb-link" id="cbSwitch">${isLogin ? 'Create an account' : 'Log in'}</button></p>`);
    $('#cbSwitch').onclick = () => authForm(isLogin ? 'register' : 'login', then);
    $('#cbAuth').onsubmit = async (e) => {
      e.preventDefault();
      const f = Object.fromEntries(new FormData(e.target));
      if (!f.phone) delete f.phone;
      const err = $('#cbAuthErr');
      const btn = e.target.querySelector('button[type=submit]');
      btn.disabled = true;
      try {
        const r = await api(isLogin ? '/api/auth/login' : '/api/auth/register', { method: 'POST', body: f });
        setUser(r.user);
        adminUrl = (await api('/api/me').catch(() => ({}))).adminUrl || '';
        loadBell();
        toast(`✦ Hello, ${r.user.name.split(' ')[0]}`);
        if (then) then();
        else closeAll();
      } catch (ex) {
        err.hidden = false;
        err.textContent = ex.message;
        btn.disabled = false;
      }
    };
  }

  function setUser(u) {
    user = u;
    document.documentElement.classList.toggle('cb-logged-in', !!u);
    document.querySelectorAll('.wish[data-slug]').forEach((w) => {
      const p = bySlug(w.dataset.slug);
      w.classList.toggle('on', !!(u && p && p.id && u.wishlist.includes(p.id)));
    });
  }

  async function account() {
    if (!user) return authForm('login');
    openModal(`<h3>Hi, ${esc(user.name)}</h3><p class="cb-sub">${esc(user.email)}</p>
      ${adminUrl ? `<a class="cb-btn cb-sm cb-admin" href="${esc(adminUrl)}" target="_blank" rel="noopener">Admin dashboard ↗</a>` : ''}
      <div class="cb-tabs"><button class="on" data-tab="orders">Orders</button><button data-tab="wish">Wishlist</button><button data-tab="reviews">Reviews</button></div>
      <div id="cbAcc"><p class="cb-sub">Loading your orders…</p></div>
      <button class="cb-link" id="cbLogout">Log out</button>`);
    $('#cbLogout').onclick = async () => {
      await api('/api/auth/logout', { method: 'POST' }).catch(() => {});
      setUser(null);
      adminUrl = '';
      renderBell([]);
      closeAll();
      toast('You are logged out.');
    };
    mbody.querySelector('.cb-tabs').onclick = (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      mbody.querySelectorAll('.cb-tabs button').forEach((x) => x.classList.toggle('on', x === b));
      if (b.dataset.tab === 'orders') showOrders();
      else if (b.dataset.tab === 'wish') showWish();
      else showReviews();
    };
    showOrders();
  }

  const STATUS = { paid: 'Paid', needs_attention: 'Being reviewed', processing: 'Processing', shipped: 'Shipped', delivered: 'Delivered', cancelled: 'Cancelled', refunded: 'Refunded' };
  async function showOrders() {
    const box = $('#cbAcc');
    try {
      const { orders } = await api('/api/me/orders');
      box.innerHTML = orders.length
        ? orders
            .map(
              (o) => `<div class="cb-order"><div><b>${esc(o.number)}</b><small>${new Date(o.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })} · ${o.items.reduce((s, i) => s + i.qty, 0)} item(s)</small>
              ${o.tracking && o.tracking.number ? `<small>Tracking: ${esc(o.tracking.carrier || '')} ${esc(o.tracking.number)}</small>` : ''}</div>
              <div class="cb-order-r"><span class="cb-pill s-${esc(o.status)}">${STATUS[o.status] || esc(o.status)}</span><b>${inr(o.total)}</b></div></div>`
            )
            .join('')
        : '<p class="cb-sub">No orders yet.</p>';
    } catch (e) {
      box.innerHTML = `<div class="cb-error">${esc(e.message)}</div>`;
    }
  }
  function showWish() {
    const box = $('#cbAcc');
    const items = catalog.filter((p) => p.id && user.wishlist.includes(p.id));
    box.innerHTML = items.length
      ? items.map((p) => `<div class="cb-line"><div class="cb-thumb" style="background-image:url('${esc(p.img)}')"></div><div class="cb-line-info"><b>${esc(p.n)}</b><small>${esc(p.f)}</small></div><button class="cb-btn cb-sm" data-addw="${esc(p.slug)}">Add to bag</button></div>`).join('')
      : '<p class="cb-sub">Tap the heart on any perfume to save it here.</p>';
    box.onclick = (e) => {
      const b = e.target.closest('[data-addw]');
      if (!b) return;
      const p = bySlug(b.dataset.addw);
      add(p.slug, p.variants[0].size, p.n);
    };
  }

  /* ---------- reviews ---------- */
  const stars = (n) => '★'.repeat(n) + '☆'.repeat(5 - n);
  async function showReviews(focusId) {
    const box = $('#cbAcc');
    box.onclick = null;
    box.innerHTML = '<p class="cb-sub">Loading…</p>';
    try {
      const { items } = await api('/api/me/reviews');
      if (!items.length) {
        box.innerHTML = '<p class="cb-sub">Once an order is delivered, you can review its perfumes here.</p>';
        return;
      }
      box.innerHTML = items
        .map(
          (it) => `<div class="cb-review" data-rv="${esc(it.productId)}"><div class="cb-line"><div class="cb-thumb" style="background-image:url('${esc(it.image)}')"></div>
            <div class="cb-line-info"><b>${esc(it.name)}</b><small>${it.review ? 'Your review · ' + stars(it.review.rating) : 'Not reviewed yet'}</small></div>
            <button class="cb-btn cb-sm" data-rvopen>${it.review ? 'Edit' : 'Write review'}</button></div>
            <form class="cb-rvform" hidden novalidate>
              <div class="cb-stars" role="radiogroup" aria-label="Rating">${[1, 2, 3, 4, 5].map((n) => `<button type="button" role="radio" aria-label="${n} star${n > 1 ? 's' : ''}" data-star="${n}" class="${it.review && n <= it.review.rating ? 'on' : ''}">★</button>`).join('')}</div>
              <textarea name="text" rows="3" maxlength="1000" placeholder="What did you love about it? (optional)">${esc(it.review ? it.review.text : '')}</textarea>
              <div class="cb-error" hidden></div>
              <button class="cb-btn cb-sm" type="submit">Save review</button>
            </form></div>`
        )
        .join('');
      box.querySelectorAll('.cb-review').forEach((row) => {
        const form = row.querySelector('form');
        const it = items.find((x) => x.productId === row.dataset.rv);
        let rating = it.review ? it.review.rating : 0;
        row.querySelector('[data-rvopen]').onclick = () => (form.hidden = !form.hidden);
        form.querySelectorAll('[data-star]').forEach((s) => {
          s.onclick = () => {
            rating = Number(s.dataset.star);
            form.querySelectorAll('[data-star]').forEach((x) => x.classList.toggle('on', Number(x.dataset.star) <= rating));
          };
        });
        form.onsubmit = async (e) => {
          e.preventDefault();
          const err = form.querySelector('.cb-error');
          err.hidden = true;
          if (!rating) {
            err.textContent = 'Choose 1 to 5 stars.';
            err.hidden = false;
            return;
          }
          try {
            await api('/api/me/reviews', { method: 'POST', body: { productId: it.productId, rating, text: form.text.value } });
            toast('✦ Thank you for your review');
            loadBell();
            showReviews();
          } catch (ex) {
            err.textContent = ex.message;
            err.hidden = false;
          }
        };
        if (focusId && focusId === it.productId) {
          form.hidden = false;
          row.scrollIntoView({ block: 'nearest' });
        }
      });
    } catch (e) {
      box.innerHTML = `<div class="cb-error">${esc(e.message)}</div>`;
    }
  }

  /* ---------- notifications (bell next to Profile) ---------- */
  let notes = [];
  const seenKey = () => 'cb_notes_seen_' + (user ? user.id : '');
  const lastSeen = () => Number(localStorage.getItem(seenKey()) || 0);
  function renderBell(list) {
    notes = list;
    const c = $('#bellCount');
    if (!c) return;
    const n = user ? list.filter((x) => new Date(x.at).getTime() > lastSeen()).length : 0;
    c.textContent = n > 9 ? '9+' : n;
    c.hidden = !n;
  }
  async function loadBell() {
    if (!user) return renderBell([]);
    try {
      renderBell((await api('/api/me/notifications')).notifications);
    } catch {
      /* not critical */
    }
  }
  async function openBell() {
    if (!user) return authForm('login');
    await loadBell();
    const seen = lastSeen();
    const fmt = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
    openModal(`<h3>Notifications</h3>
      ${notes.length ? `<div class="cb-notes">${notes.map((x) => `<button class="cb-note ${new Date(x.at).getTime() > seen ? 'new' : ''}" data-note="${esc(x.id)}"><span class="cb-note-i">${x.kind === 'review' ? '★' : '✦'}</span><span><b>${esc(x.title)}</b><small>${esc(x.text)}</small></span><time>${fmt(x.at)}</time></button>`).join('')}</div>` : '<p class="cb-sub">No notifications yet. Order updates and review reminders will appear here.</p>'}`);
    try {
      localStorage.setItem(seenKey(), String(Date.now()));
    } catch {
      /* private mode */
    }
    renderBell(notes);
    mbody.querySelectorAll('[data-note]').forEach((b) => {
      b.onclick = async () => {
        const id = b.dataset.note;
        await account();
        mbody.querySelectorAll('.cb-tabs button').forEach((x) => x.classList.toggle('on', x.dataset.tab === (id.startsWith('review:') ? 'reviews' : 'orders')));
        if (id.startsWith('review:')) showReviews(id.slice(7));
      };
    });
  }

  async function toggleWish(slug, el) {
    if (!user) return authForm('login');
    try {
      const r = await api(`/api/me/wishlist/${encodeURIComponent(slug)}`, { method: 'POST' });
      user.wishlist = r.wishlist;
      if (el) el.classList.toggle('on', r.inWishlist);
      toast(r.inWishlist ? '✦ Saved to your wishlist' : 'Removed from your wishlist');
    } catch (e) {
      toast(e.message);
    }
  }

  /* ---------- checkout ---------- */
  function loadRazorpay() {
    if (window.Razorpay) return Promise.resolve();
    return new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = 'https://checkout.razorpay.com/v1/checkout.js';
      s.onload = res;
      s.onerror = () => rej(new Error('Could not load the payment window. Check your connection.'));
      document.head.appendChild(s);
    });
  }

  function startCheckout() {
    if (!cart.length) return;
    if (!user) return authForm('login', startCheckout);
    const a = user.address || {};
    openModal(`<h3>Delivery details</h3><p class="cb-sub">We deliver across India.</p>
      <form id="cbShip" class="cb-form cb-grid" novalidate>
        <label class="cb-full">Full name<input name="name" autocomplete="name" required maxlength="80" value="${esc(a.name || user.name)}"></label>
        <label>Mobile<input name="phone" inputmode="numeric" autocomplete="tel" required maxlength="13" value="${esc(a.phone || user.phone || '')}"></label>
        <label>PIN code<input name="pincode" inputmode="numeric" autocomplete="postal-code" required maxlength="6" value="${esc(a.pincode || '')}"></label>
        <label class="cb-full">Address<input name="line1" autocomplete="address-line1" required maxlength="160" value="${esc(a.line1 || '')}"></label>
        <label class="cb-full">Landmark / area (optional)<input name="line2" autocomplete="address-line2" maxlength="160" value="${esc(a.line2 || '')}"></label>
        <label>City<input name="city" autocomplete="address-level2" required maxlength="60" value="${esc(a.city || '')}"></label>
        <label>State<input name="state" autocomplete="address-level1" required maxlength="60" value="${esc(a.state || 'Kerala')}"></label>
        <div class="cb-error cb-full" id="cbShipErr" hidden></div>
        <button class="cb-btn cb-wide cb-full" type="submit">Continue to payment</button>
        <small class="cb-hint cb-full">Payments are processed securely by Razorpay (UPI, cards, net banking, wallets).</small>
      </form>`);
    $('#cbShip').onsubmit = async (e) => {
      e.preventDefault();
      const err = $('#cbShipErr');
      const btn = e.target.querySelector('button[type=submit]');
      const address = Object.fromEntries(new FormData(e.target));
      address.phone = address.phone.replace(/\D/g, '').slice(-10);
      btn.disabled = true;
      btn.textContent = 'Starting payment…';
      try {
        const r = await api('/api/orders', { method: 'POST', body: { items: cart.map(({ slug, size, qty }) => ({ slug, size, qty })), address, saveAddress: true } });
        user.address = address;
        await loadRazorpay();
        pay(r);
      } catch (ex) {
        err.hidden = false;
        err.textContent = ex.message + (ex.details && ex.details[0] && ex.details[0].reason ? ' Please review your bag.' : '');
        btn.disabled = false;
        btn.textContent = 'Continue to payment';
      }
    };
  }

  function pay({ order, razorpay }) {
    closeAll();
    const rzp = new window.Razorpay({
      key: razorpay.key,
      amount: razorpay.amount,
      currency: razorpay.currency,
      name: razorpay.name,
      description: razorpay.description,
      order_id: razorpay.orderId,
      prefill: razorpay.prefill,
      theme: { color: '#221a14' },
      handler: async (resp) => {
        openModal('<h3>Confirming your payment…</h3><p class="cb-sub">Please don’t close this window.</p>');
        try {
          const r = await api(`/api/orders/${order.id}/verify`, { method: 'POST', body: resp });
          cart = [];
          saveCart();
          openModal(`<div class="cb-done"><div class="cb-tick">✓</div><h3>Thank you!</h3>
            <p class="cb-sub">Order <b>${esc(r.order.number)}</b> is confirmed. We’ll email you when it ships.</p>
            <button class="cb-btn" id="cbSeeOrders">View my orders</button></div>`);
          $('#cbSeeOrders').onclick = account;
        } catch (e) {
          openModal(`<h3>We’re checking your payment</h3><p class="cb-sub">${esc(e.message)} If money was deducted, your order will be confirmed automatically within a few minutes. Order ${esc(order.number)}.</p>`);
        }
      },
      modal: { ondismiss: () => toast('Payment not completed. Your bag is saved.') },
    });
    rzp.on('payment.failed', (r) => toast(`Payment failed: ${(r.error && r.error.description) || 'please try again'}`));
    rzp.open();
  }

  /* ---------- contact form (added into the footer) ---------- */
  const footer = $('#contact');
  if (footer) {
    footer.insertAdjacentHTML(
      'afterbegin',
      `<div class="cb-contact"><div><div class="eyebrow">Contact us</div><h3>Questions about a scent or an order?</h3><p>Write to us and the CB team will reply by email.</p></div>
       <form id="cbContact" class="cb-form cb-grid" novalidate>
         <label>Name<input name="name" autocomplete="name" required maxlength="80"></label>
         <label>Email<input name="email" type="email" autocomplete="email" required maxlength="120"></label>
         <label class="cb-full">Mobile (optional)<input name="phone" inputmode="numeric" maxlength="13"></label>
         <label class="cb-full">Message<textarea name="message" rows="4" required maxlength="2000"></textarea></label>
         <div class="cb-error cb-full" id="cbContactErr" hidden></div>
         <button class="cb-btn cb-full" type="submit">Send message</button></form></div>`
    );
    $('#cbContact').onsubmit = async (e) => {
      e.preventDefault();
      const f = Object.fromEntries(new FormData(e.target));
      const err = $('#cbContactErr');
      try {
        await api('/api/contact', { method: 'POST', body: f });
        e.target.reset();
        err.hidden = true;
        toast('✦ Message sent. We’ll be in touch.');
      } catch (ex) {
        err.hidden = false;
        err.textContent = ex.message;
      }
    };
  }

  /* ---------- wire header buttons ---------- */
  const bagBtn = $('#bagBtn');
  if (bagBtn) bagBtn.addEventListener('click', openDrawer);
  const profileBtn = $('button[aria-label="Profile"]');
  if (profileBtn) profileBtn.addEventListener('click', account);
  const bellBtn = $('#bellBtn');
  if (bellBtn) bellBtn.addEventListener('click', openBell);
  const wishBtn = $('button[aria-label="Wishlist"]');
  if (wishBtn)
    wishBtn.addEventListener('click', async () => {
      if (!user) return authForm('login');
      await account();
      mbody.querySelector('[data-tab="wish"]').click();
    });

  /* ---------- quick buy + light/dark (icons next to Profile) ---------- */
  const ICON_BOLT = '<svg viewBox="0 0 24 24"><path d="M13 3 5 13.5h6L10 21l8-10.5h-6z"/></svg>';
  const ICON_MOON = '<svg viewBox="0 0 24 24"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>';
  const ICON_SUN = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
  const isDark = () => document.documentElement.getAttribute('data-theme') === 'dark';
  const anchorBtn = $('button[aria-label="Profile"]');
  if (anchorBtn) {
    anchorBtn.insertAdjacentHTML(
      'beforebegin',
      '<button class="cb-quick-btn" id="cbQuickBtn" aria-label="Quick buy" aria-expanded="false" aria-controls="cbQuick" data-hover>' + ICON_BOLT + '<span>Quick buy</span></button>' +
        '<button class="icon-btn cb-theme-btn" id="cbThemeBtn" aria-label="Switch to dark mode" title="Dark / light mode" data-hover></button>'
    );
  }
  const themeBtn = $('#cbThemeBtn');
  const paintThemeBtn = () => {
    if (!themeBtn) return;
    themeBtn.innerHTML = isDark() ? ICON_SUN : ICON_MOON;
    themeBtn.setAttribute('aria-label', isDark() ? 'Switch to light mode' : 'Switch to dark mode');
  };
  paintThemeBtn();
  if (themeBtn)
    themeBtn.addEventListener('click', () => {
      const dark = !isDark();
      const root = document.documentElement;
      root.classList.add('cb-theme-anim');
      if (dark) root.setAttribute('data-theme', 'dark');
      else root.removeAttribute('data-theme');
      try {
        localStorage.setItem('cb_theme', dark ? 'dark' : 'light');
      } catch {}
      paintThemeBtn();
      setTimeout(() => root.classList.remove('cb-theme-anim'), 700);
    });

  document.body.insertAdjacentHTML(
    'beforeend',
    '<section class="cb-qpop" id="cbQuick" role="dialog" aria-label="Quick buy" hidden>' +
      '<div class="cb-qpop-head"><div><b>⚡ Quick buy</b><small>Swipe, pick a size, buy in two taps</small></div><button class="cb-x" data-qclose aria-label="Close">×</button></div>' +
      '<div class="cb-quick-tools"><input id="cbQuickSearch" type="search" placeholder="Search perfume or note…" autocomplete="off" aria-label="Search perfumes"><div class="cb-quick-fams" id="cbQuickFams"></div></div>' +
      '<div class="cb-qtrack" id="cbQuickBody"></div>' +
      '<div class="cb-qhint" id="cbQuickHint">← swipe →</div></section>'
  );
  const quick = $('#cbQuick');
  const track = $('#cbQuickBody');
  const qState = { q: '', fam: 'All', size: {} };
  const fams = ['All', ...new Set(catalog.map((p) => p.f).filter(Boolean))];
  $('#cbQuickFams').innerHTML = fams.map((f) => '<button data-fam="' + esc(f) + '"' + (f === 'All' ? ' class="on"' : '') + '>' + esc(f) + '</button>').join('');
  const inStock = (p) => (p.variants || []).filter((v) => v.inStock);
  function renderQuick() {
    const q = qState.q.trim().toLowerCase();
    const list = catalog.filter(
      (p) => (qState.fam === 'All' || p.f === qState.fam) && (!q || (p.n + ' ' + p.f + ' ' + (p.notes || []).join(' ')).toLowerCase().includes(q))
    );
    track.innerHTML = list.length
      ? list
          .map((p) => {
            const vs = inStock(p);
            const sel = qState.size[p.slug] || (vs[0] && vs[0].size);
            const v = (p.variants || []).find((x) => x.size === sel) || {};
            return (
              '<article class="cb-qc" data-slug="' + esc(p.slug) + '">' +
              '<a class="cb-qc-ph" href="/perfume/' + esc(p.slug) + '" draggable="false" style="background-image:url(\'' + esc(p.img || '') + '\')" aria-label="' + esc(p.n) + '"><i>★ ' + Number(p.rating || 5).toFixed(1) + '</i></a>' +
              '<b>' + esc(p.n) + '</b><small>' + esc(p.f || '') + '</small>' +
              (vs.length
                ? '<div class="cb-qi-sizes">' + vs.map((x) => '<button data-size="' + esc(x.size) + '"' + (x.size === sel ? ' class="on"' : '') + '>' + esc(x.size) + '</button>').join('') + '</div>' +
                  '<div class="cb-qc-price">' + inr(v.price || p.p) + '</div>' +
                  '<button class="cb-btn cb-sm cb-qc-buy" data-buy>Buy now</button><button class="cb-link cb-qi-add" data-add>Add to bag</button>'
                : '<small class="cb-qi-out">Out of stock</small>') +
              '</article>'
            );
          })
          .join('')
      : '<div class="cb-empty cb-qempty"><p>No perfume matches “' + esc(qState.q) + '”.</p></div>';
    track.scrollLeft = 0;
    $('#cbQuickHint').hidden = list.length < 3;
  }
  const quickBtn = $('#cbQuickBtn');
  function placeQuick() {
    if (!quickBtn || matchMedia('(max-width:620px)').matches) {
      quick.style.top = quick.style.right = '';
      return;
    }
    const r = quickBtn.getBoundingClientRect();
    quick.style.top = Math.round(r.bottom + 14) + 'px';
    quick.style.right = Math.max(12, Math.round(innerWidth - r.right - 60)) + 'px';
    quick.style.setProperty('--arrow', Math.round(innerWidth - r.right - parseFloat(quick.style.right) + r.width / 2 - 8) + 'px');
  }
  function openQuick() {
    closeAll();
    renderQuick();
    placeQuick();
    quick.hidden = false;
    requestAnimationFrame(() => quick.classList.add('open'));
    if (quickBtn) quickBtn.setAttribute('aria-expanded', 'true');
  }
  function closeQuick() {
    if (quick.hidden) return;
    quick.classList.remove('open');
    if (quickBtn) quickBtn.setAttribute('aria-expanded', 'false');
    setTimeout(() => {
      if (!quick.classList.contains('open')) quick.hidden = true;
    }, 300);
  }
  window.addEventListener('resize', () => !quick.hidden && placeQuick());
  document.addEventListener('click', (e) => {
    if (quick.hidden) return;
    if (e.target.closest('[data-qclose]') || (!e.target.closest('#cbQuick') && !e.target.closest('#cbQuickBtn'))) closeQuick();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeQuick();
  });
  $('#cbQuickSearch').addEventListener('input', (e) => {
    qState.q = e.target.value;
    renderQuick();
  });
  $('#cbQuickFams').addEventListener('click', (e) => {
    const b = e.target.closest('[data-fam]');
    if (!b) return;
    qState.fam = b.dataset.fam;
    $('#cbQuickFams').querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
    renderQuick();
  });
  // the page's smooth scroller must not steal sideways swipes inside the box
  quick.setAttribute('data-lenis-prevent', '');
  // mouse drag-to-swipe (touch swipes natively)
  let drag = null;
  track.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    drag = { x: e.clientX, left: track.scrollLeft, moved: false };
  });
  window.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x;
    if (Math.abs(dx) > 4) {
      drag.moved = true;
      track.classList.add('dragging');
    }
    track.scrollLeft = drag.left - dx;
  });
  window.addEventListener('pointerup', () => {
    if (!drag) return;
    const moved = drag.moved;
    drag = null;
    track.classList.remove('dragging');
    if (moved) {
      const stop = (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
      };
      track.addEventListener('click', stop, { capture: true, once: true });
      setTimeout(() => track.removeEventListener('click', stop, { capture: true }), 50);
    }
  });
  // mouse wheel scrolls the cards sideways
  track.addEventListener(
    'wheel',
    (e) => {
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
        track.scrollLeft += e.deltaY;
        e.preventDefault();
      }
    },
    { passive: false }
  );
  track.addEventListener('click', (e) => {
    const card = e.target.closest('.cb-qc');
    if (!card) return;
    const slug = card.dataset.slug;
    const p = bySlug(slug);
    const sb = e.target.closest('[data-size]');
    if (sb) {
      qState.size[slug] = sb.dataset.size;
      const left = track.scrollLeft;
      renderQuick();
      track.scrollLeft = left;
      return;
    }
    const size = qState.size[slug] || (inStock(p)[0] || {}).size;
    if (!size) return;
    if (e.target.closest('[data-buy]')) {
      add(slug, size, p.n);
      closeQuick();
      openDrawer();
    } else if (e.target.closest('[data-add]')) add(slug, size, p.n);
  });
  if (quickBtn) quickBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    quick.hidden ? openQuick() : closeQuick();
  });

  /* ---------- boot ---------- */
  window.CBStore = { add, api, toggleWish, openBag: openDrawer, account, openQuick };
  renderCount();
  api('/api/me')
    .then((r) => {
      adminUrl = r.adminUrl || '';
      setUser(r.user);
      loadBell();
    })
    .catch(() => {});
})();
