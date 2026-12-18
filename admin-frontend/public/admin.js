/* CB Perfume admin panel. Talks to /api/admin/* (admins only). */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const inr = (v) => '₹' + Number(v || 0).toLocaleString('en-IN');
  const date = (d) => (d ? new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '');
  const STATUS = { pending_payment: 'Awaiting payment', paid: 'Paid', needs_attention: 'Needs attention', processing: 'Processing', shipped: 'Shipped', delivered: 'Delivered', cancelled: 'Cancelled', refunded: 'Refunded' };
  const FAMILIES = ['Woody', 'Oriental', 'Floral', 'Fruity', 'Fresh'];

  async function api(url, { method = 'GET', body, form } = {}) {
    const headers = { 'X-Requested-With': 'cb-fetch' };
    if (body) headers['Content-Type'] = 'application/json';
    const r = await fetch(url, { method, headers, credentials: 'same-origin', body: form || (body ? JSON.stringify(body) : undefined) });
    const data = await r.json().catch(() => ({}));
    if (r.status === 401 || r.status === 403) {
      showLogin();
      throw new Error(data.error || 'Please sign in.');
    }
    if (!r.ok) throw new Error(data.error || 'Request failed.');
    return data;
  }
  const toast = (m) => {
    const t = $('#toast');
    t.textContent = m;
    t.classList.add('show');
    clearTimeout(t._t);
    t._t = setTimeout(() => t.classList.remove('show'), 2400);
  };
  const dlg = (html) => {
    $('#dlgBody').innerHTML = html;
    $('#dlg').hidden = false;
  };
  const closeDlg = () => ($('#dlg').hidden = true);
  function downloadCsv(filename, header, rows) {
    const cell = (v) => {
      let s = v == null ? '' : String(v);
      if (/^[=+\-@]/.test(s)) s = "'" + s; // stop spreadsheet formulas
      return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    };
    const csv = [header, ...rows].map((r) => r.map(cell).join(',')).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' }));
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  const today = () => new Date().toISOString().slice(0, 10);

  /* ---------- shared filter bar: date chips, month picker, custom range, status chips ---------- */
  const isoDay = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  const newDates = () => ({ range: 'all', month: isoDay(new Date()).slice(0, 7), from: '', to: '' });
  const monthName = (ym) => {
    const [y, m] = ym.split('-').map(Number);
    return new Date(y, m - 1, 1).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
  };
  function dateSpan(d) {
    const n = new Date();
    const t = isoDay(n);
    if (d.range === 'today') return { from: t, to: t };
    if (d.range === 'yesterday') {
      const y = isoDay(new Date(n.getFullYear(), n.getMonth(), n.getDate() - 1));
      return { from: y, to: y };
    }
    if (d.range === '7') return { from: isoDay(new Date(n.getFullYear(), n.getMonth(), n.getDate() - 6)), to: t };
    if (d.range === 'month') {
      const [y, m] = d.month.split('-').map(Number);
      return { from: isoDay(new Date(y, m - 1, 1)), to: isoDay(new Date(y, m, 0)) };
    }
    if (d.range === 'custom') return { from: d.from, to: d.to };
    return { from: '', to: '' };
  }
  function addDates(qs, d) {
    const { from, to } = dateSpan(d);
    if (from) qs.set('from', from);
    if (to) qs.set('to', to);
  }
  function showingText(d) {
    const f = (x) => new Date(x + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
    if (d.range === 'today') return 'Today';
    if (d.range === 'yesterday') return 'Yesterday';
    if (d.range === '7') return 'Last 7 days';
    if (d.range === 'month') return monthName(d.month);
    if (d.range === 'custom') return d.from && d.to ? `${f(d.from)} – ${f(d.to)}` : d.from ? 'From ' + f(d.from) : d.to ? 'Up to ' + f(d.to) : 'Custom range: pick dates';
    return 'All time';
  }
  function dateBar(d, label) {
    const chip = (r, text) => `<button type="button" class="chip ${d.range === r ? 'on' : ''}" data-dr="${r}">${text}</button>`;
    const max = isoDay(new Date());
    return `<div class="fbar">${label ? `<span class="clabel">${label}</span>` : ''}${chip('all', 'All time')}${chip('today', 'Today')}${chip('yesterday', 'Yesterday')}${chip('7', 'Last 7 days')}
      <span class="chip month ${d.range === 'month' ? 'on' : ''}"><button type="button" data-mon="-1" aria-label="Previous month">‹</button><button type="button" data-dr="month">${monthName(d.month)}</button><button type="button" data-mon="1" aria-label="Next month" ${d.month >= max.slice(0, 7) ? 'disabled' : ''}>›</button></span>
      ${chip('custom', 'Custom range')}
      ${d.range === 'custom' ? `<span class="customdates"><input type="date" data-cd="from" value="${esc(d.from)}" max="${max}" aria-label="From date"><span>to</span><input type="date" data-cd="to" value="${esc(d.to)}" max="${max}" aria-label="To date"></span>` : ''}
      <span class="showing">Showing: ${esc(showingText(d))}</span></div>`;
  }
  function bindDateBar(d, rerun) {
    document.querySelectorAll('[data-dr]').forEach((b) => (b.onclick = () => ((d.range = b.dataset.dr), rerun())));
    document.querySelectorAll('[data-mon]').forEach((b) => {
      b.onclick = () => {
        const [y, m] = d.month.split('-').map(Number);
        d.month = isoDay(new Date(y, m - 1 + Number(b.dataset.mon), 1)).slice(0, 7);
        d.range = 'month';
        rerun();
      };
    });
    document.querySelectorAll('[data-cd]').forEach((i) => (i.onchange = () => ((d[i.dataset.cd] = i.value), rerun())));
  }
  // A labelled group of toggle chips; clicking the selected chip again clears it.
  const chipGroup = (label, key, value, options) =>
    `<span class="cgroup"><span class="clabel">${label}</span>${options.map(([v, t]) => `<button type="button" class="chip ${value === v ? 'on' : ''}" data-cg="${key}" data-v="${v}">${t}</button>`).join('')}</span>`;
  function bindChipGroups(onPick) {
    document.querySelectorAll('[data-cg]').forEach((b) => (b.onclick = () => onPick(b.dataset.cg, b.classList.contains('on') ? '' : b.dataset.v)));
  }
  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-close]') || e.target.id === 'dlg') closeDlg();
  });

  /* ---------- auth ---------- */
  function showCard(id) {
    $('#app').hidden = true;
    $('#login').hidden = false;
    ['loginForm', 'forgotForm', 'resetForm'].forEach((f) => ($('#' + f).hidden = f !== id));
  }
  function showLogin() {
    showCard('loginForm');
  }
  async function post(url, body) {
    const r = await fetch(url, {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'cb-fetch' },
      body: JSON.stringify(body),
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.error || 'Request failed.');
    return d;
  }
  document.querySelectorAll('#login [data-back]').forEach((b) => (b.onclick = showLogin));
  $('#forgotLink').onclick = () => {
    $('#forgotForm').email.value = $('#loginForm').email.value;
    $('#forgotForm .ok').hidden = true;
    showCard('forgotForm');
  };
  $('#forgotForm').onsubmit = async (e) => {
    e.preventDefault();
    const f = e.target;
    const err = f.querySelector('.err');
    const ok = f.querySelector('.ok');
    err.hidden = ok.hidden = true;
    try {
      const d = await post('/api/auth/forgot', { email: f.email.value });
      ok.textContent = d.message + ' Check your spam folder too.';
      ok.hidden = false;
    } catch (ex) {
      err.textContent = ex.message;
      err.hidden = false;
    }
  };
  let resetToken = null;
  $('#resetForm').onsubmit = async (e) => {
    e.preventDefault();
    const f = e.target;
    const err = f.querySelector('.err');
    err.hidden = true;
    try {
      if (f.password.value !== f.confirm.value) throw new Error('The two passwords don’t match.');
      const d = await post('/api/auth/reset', { token: resetToken, password: f.password.value });
      f.reset();
      if (d.user.role !== 'admin') throw new Error('Password changed, but this account is not an admin.');
      toast('Password changed');
      boot(d.user);
    } catch (ex) {
      err.textContent = ex.message;
      err.hidden = false;
    }
  };
  $('#loginForm').onsubmit = async (e) => {
    e.preventDefault();
    const err = $('#loginErr');
    err.hidden = true;
    try {
      const r = await fetch('/api/auth/login', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'cb-fetch' },
        body: JSON.stringify(Object.fromEntries(new FormData(e.target))),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || 'Sign in failed.');
      if (d.user.role !== 'admin') throw new Error('This account is not an admin.');
      boot(d.user);
    } catch (ex) {
      err.textContent = ex.message;
      err.hidden = false;
    }
  };
  $('#logout').onclick = async () => {
    await api('/api/auth/logout', { method: 'POST' }).catch(() => {});
    showLogin();
  };

  /* ---------- router ---------- */
  const views = { dashboard, orders, products, customers, messages };
  function route() {
    const v = (location.hash || '#dashboard').slice(1);
    const fn = views[v] || dashboard;
    document.querySelectorAll('#nav a').forEach((a) => a.classList.toggle('on', a.dataset.view === (views[v] ? v : 'dashboard')));
    $('#main').innerHTML = '<p class="muted">Loading…</p>';
    fn().catch((e) => ($('#main').innerHTML = `<p class="err">${esc(e.message)}</p>`));
  }
  addEventListener('hashchange', route);

  async function refreshBadges() {
    try {
      const s = await api('/api/admin/stats');
      const a = $('#navToShip');
      a.hidden = !(s.toShip + s.attention);
      a.textContent = s.toShip + s.attention;
      const m = $('#navMsgs');
      m.hidden = !s.newMessages;
      m.textContent = s.newMessages;
      return s;
    } catch {
      return null;
    }
  }

  /* ---------- dashboard ---------- */
  async function dashboard() {
    const s = await refreshBadges();
    const { orders: recent } = await api('/api/admin/orders?limit=8');
    const hour = new Date().getHours();
    const greet = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
    const first = esc(((me && me.name) || '').split(' ')[0] || 'there');
    const today = new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    const aov = s.orders30 ? Math.round(s.revenue30 / s.orders30) : 0;
    const kpi = (value, label, alert) => `<div class="kpi ${alert ? 'alert' : ''}"><b>${value}</b><span>${label}</span></div>`;
    const lowPanel = s.lowStock.length
      ? `<div><div class="section-title"><h2>Low stock</h2><span class="muted">5 or fewer left</span></div>
         <div class="table"><table><tr><th>Perfume</th><th>Size</th><th>Left</th></tr>${s.lowStock.map((l) => `<tr><td><b>${esc(l.name)}</b></td><td>${esc(l.size)}</td><td class="low">${l.stock}</td></tr>`).join('')}</table></div></div>`
      : '';
    $('#main').innerHTML = `
      <section class="hero">
        <div class="hero-row">
          <div>
            <div class="eyebrow">CB Perfume · Maison dashboard</div>
            <h1>${greet}, <em>${first}</em></h1>
            <p>${today}</p>
          </div>
          <div class="hero-figure"><b>${inr(s.revenue30)}</b><span>Revenue · last 30 days</span></div>
        </div>
      </section>
      <div class="kpis">
        ${kpi(s.orders30, 'Paid orders · 30 days')}
        ${kpi(inr(aov), 'Average order value')}
        ${kpi(s.toShip, 'Orders to pack and ship', s.toShip)}
        ${kpi(s.attention, 'Need attention', s.attention)}
        ${kpi(s.customers, 'Customers')}
        ${kpi(s.newMessages, 'New messages', s.newMessages)}
        ${kpi(s.lowStock.length, 'Sizes low on stock', s.lowStock.length)}
      </div>
      <div class="dash-grid ${lowPanel ? '' : 'single'}">
        <div><div class="section-title"><h2>Recent orders</h2><a class="link" href="#orders">View all orders</a></div>${orderTable(recent)}</div>
        ${lowPanel}
      </div>`;
    bindOrderRows();
  }

  /* ---------- orders ---------- */
  let orderQuery = { status: '', q: '', dates: newDates(), page: 1 };
  function orderTable(list) {
    if (!list.length) return '<div class="table"><p class="empty">No orders yet.</p></div>';
    return `<div class="table"><table><tr><th>Order</th><th>Date</th><th>Customer</th><th>Items</th><th>Total</th><th>Status</th></tr>
      ${list.map((o) => `<tr class="click" data-order="${o._id}"><td><b>${esc(o.number)}</b></td><td>${date(o.createdAt)}</td><td>${esc(o.address?.name || o.email)}<div class="muted">${esc(o.address?.city || '')}</div></td><td>${o.items.reduce((s, i) => s + i.qty, 0)}</td><td>${inr(o.total)}</td><td><span class="pill s-${o.status}">${STATUS[o.status] || o.status}</span></td></tr>`).join('')}</table></div>`;
  }
  function bindOrderRows() {
    document.querySelectorAll('[data-order]').forEach((r) => (r.onclick = () => openOrder(r.dataset.order)));
  }
  async function orders() {
    const qs = new URLSearchParams({ page: orderQuery.page, limit: 25 });
    if (orderQuery.status) qs.set('status', orderQuery.status);
    if (orderQuery.q) qs.set('q', orderQuery.q);
    addDates(qs, orderQuery.dates);
    const d = await api('/api/admin/orders?' + qs);
    $('#main').innerHTML = `<div class="head"><h1>Orders</h1></div>
      <div class="fpanel"><div class="frow">
        <input id="oq" type="search" placeholder="Search order no., name, phone, email" value="${esc(orderQuery.q)}">
        <select id="os"><option value="">All (except unpaid)</option>${Object.entries(STATUS).map(([k, v]) => `<option value="${k}" ${orderQuery.status === k ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
        ${dateBar(orderQuery.dates)}
      </div>
      ${orderTable(d.orders)}
      <div class="tools" style="margin-top:14px;justify-content:space-between"><span class="muted">${d.total} order(s)</span><span>
        <button class="btn ghost sm" id="prev" ${d.page <= 1 ? 'disabled' : ''}>← Prev</button> <button class="btn ghost sm" id="next" ${d.page >= d.pages ? 'disabled' : ''}>Next →</button></span></div>`;
    bindOrderRows();
    let t;
    $('#oq').oninput = (e) => {
      clearTimeout(t);
      t = setTimeout(() => {
        orderQuery = { ...orderQuery, q: e.target.value, page: 1 };
        orders();
      }, 350);
    };
    $('#os').onchange = (e) => {
      orderQuery = { ...orderQuery, status: e.target.value, page: 1 };
      orders();
    };
    bindDateBar(orderQuery.dates, () => ((orderQuery.page = 1), orders()));
    $('#prev').onclick = () => {
      orderQuery.page--;
      orders();
    };
    $('#next').onclick = () => {
      orderQuery.page++;
      orders();
    };
  }
  async function openOrder(id) {
    const { order: o } = await api('/api/admin/orders/' + id);
    const a = o.address || {};
    dlg(`<h2>${esc(o.number)} <span class="pill s-${o.status}">${STATUS[o.status]}</span></h2>
      <p class="muted">${date(o.createdAt)} · ${esc(o.user?.email || o.email)}${o.payment?.razorpayPaymentId ? ' · Razorpay ' + esc(o.payment.razorpayPaymentId) : ''}</p>
      <div class="grid2" style="margin:16px 0">
        <div><h3>Ship to</h3><p>${esc(a.name)}<br>${esc(a.line1)}${a.line2 ? '<br>' + esc(a.line2) : ''}<br>${esc(a.city)}, ${esc(a.state)} ${esc(a.pincode)}<br>${esc(a.phone)}</p></div>
        <div class="items"><h3>Items</h3>${o.items.map((i) => `<div><span>${esc(i.name)} · ${esc(i.size)} × ${i.qty}</span><b>${inr(i.lineTotal)}</b></div>`).join('')}
          <div><span>Shipping</span><span>${o.shipping ? inr(o.shipping) : 'Free'}</span></div><div><b>Total</b><b>${inr(o.total)}</b></div></div>
      </div>
      <form id="stForm" class="form grid2">
        <label>Status<select name="status">${Object.entries(STATUS).filter(([k]) => k !== 'pending_payment').map(([k, v]) => `<option value="${k}" ${o.status === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
        <label>Note (optional)<input name="note" maxlength="300"></label>
        <label>Courier<input name="carrier" value="${esc(o.tracking?.carrier || '')}" maxlength="60"></label>
        <label>Tracking number<input name="number" value="${esc(o.tracking?.number || '')}" maxlength="60"></label>
        <p class="muted full">Cancelling or refunding a paid order puts its stock back. Refund the money itself in the Razorpay dashboard.</p>
        <button class="btn full" type="submit">Save</button></form>
      <div class="hist">${(o.history || []).map((h) => `<span>${date(h.at)} · ${esc(STATUS[h.status] || h.status)}${h.note ? ' · ' + esc(h.note) : ''}</span>`).join('')}</div>`);
    $('#stForm').onsubmit = async (e) => {
      e.preventDefault();
      const f = Object.fromEntries(new FormData(e.target));
      try {
        await api(`/api/admin/orders/${id}/status`, { method: 'PATCH', body: { status: f.status, note: f.note || undefined, tracking: { carrier: f.carrier, number: f.number } } });
        toast('Order updated');
        closeDlg();
        route();
      } catch (ex) {
        toast(ex.message);
      }
    };
  }

  /* ---------- products ---------- */
  let productCache = [];
  let productFilter = { q: '', family: '', status: '', stock: '' };
  let bulkMode = false;
  const bulkChanges = new Map(); // "productId:variantId" -> new stock
  const REASON_LABEL = { restock: 'Restock', damaged: 'Damaged / lost', correction: 'Correction', returned: 'Customer return', other: 'Other', set: 'Stock set', bulk: 'Bulk update', edit: 'Product edit', sale: 'Sale', order_cancelled: 'Order cancelled / refunded' };

  async function products() {
    const { products: list } = await api('/api/admin/products');
    productCache = list;
    bulkChanges.clear();
    const f = productFilter;
    $('#main').innerHTML = `<div class="head"><h1>Products &amp; stock</h1><div class="tools">
        <button class="btn ghost" id="pHist">Stock history</button>
        <button class="btn ghost" id="pCsv">Export CSV</button>
        <button class="btn ghost ${bulkMode ? 'active' : ''}" id="pBulk">${bulkMode ? 'Exit bulk edit' : 'Bulk edit stock'}</button>
        <button class="btn" id="newP">+ Add perfume</button></div></div>
      <div class="fpanel"><div class="frow">
        <input id="pq" type="search" placeholder="Search perfume, SKU or note" value="${esc(f.q)}">
        <select id="pf"><option value="">All families</option>${FAMILIES.map((x) => `<option ${f.family === x ? 'selected' : ''}>${x}</option>`).join('')}</select>
        <span class="showing" id="pCount"></span></div>
        <div class="frow chips-row" id="pChips"></div>
      </div>
      ${bulkMode ? '<p class="note">Bulk edit: change any stock numbers, then press <b>Save all</b>. Nothing is saved until then.</p>' : ''}
      <div id="pTable"></div>
      <div class="savebar" id="pSave" hidden><span id="pSaveText"></span><span><button class="btn ghost sm" id="pDiscard">Discard</button> <button class="btn sm" id="pSaveAll">Save all</button></span></div>
      ${bulkMode ? '' : '<p class="muted" style="margin-top:10px">Type a stock number and press Enter to set it, or use <b>±</b> to add or remove stock with a reason.</p>'}`;
    renderProductTable();
    let t;
    $('#pq').oninput = (e) => {
      clearTimeout(t);
      t = setTimeout(() => {
        productFilter.q = e.target.value;
        renderProductTable();
      }, 200);
    };
    $('#pf').onchange = (e) => ((productFilter.family = e.target.value), renderProductTable());
    renderProductChips();
    $('#newP').onclick = () => editProduct(null);
    $('#pHist').onclick = () => stockHistory();
    $('#pCsv').onclick = () => exportProducts();
    $('#pBulk').onclick = () => {
      if (bulkMode && bulkChanges.size && !confirm('Leave bulk edit without saving your changes?')) return;
      bulkMode = !bulkMode;
      products();
    };
    $('#pDiscard').onclick = () => products();
    $('#pSaveAll').onclick = saveBulk;
  }

  function renderProductChips() {
    const f = productFilter;
    $('#pChips').innerHTML =
      chipGroup('Stock status', 'stock', f.stock, [['in', 'In stock'], ['low', 'Low stock'], ['out', 'Out of stock']]) +
      chipGroup('Status', 'status', f.status, [['live', 'Live'], ['hidden', 'Hidden']]);
    bindChipGroups((k, v) => {
      productFilter[k] = v;
      renderProductChips();
      renderProductTable();
    });
  }

  function filteredProducts() {
    const f = productFilter;
    const q = f.q.trim().toLowerCase();
    const stockOk = (v) => !f.stock || (f.stock === 'low' && v.stock > 0 && v.stock <= 5) || (f.stock === 'out' && v.stock === 0) || (f.stock === 'in' && v.stock > 0);
    return productCache
      .filter((p) => !f.family || p.family === f.family)
      .filter((p) => !f.status || (f.status === 'live' ? p.isActive : !p.isActive))
      .filter((p) => !q || [p.name, p.slug, ...(p.notes || []), ...p.variants.map((v) => v.sku || '')].join(' ').toLowerCase().includes(q))
      .map((p) => ({ p, vs: p.variants.filter(stockOk) }))
      .filter((r) => r.vs.length);
  }

  function renderProductTable() {
    const rows = filteredProducts();
    $('#pCount').textContent = `${rows.length} of ${productCache.length} perfumes`;
    if (!rows.length) {
      $('#pTable').innerHTML = '<div class="table"><p class="empty">No perfumes match these filters.</p></div>';
      return;
    }
    $('#pTable').innerHTML = `<div class="table"><table><tr><th></th><th>Perfume</th><th>Family</th><th>Size</th><th>Price</th><th>Stock</th><th>Status</th><th></th></tr>
      ${rows
        .map(({ p, vs }) =>
          vs
            .map((v, j) => {
              const key = p._id + ':' + v._id;
              const val = bulkChanges.has(key) ? bulkChanges.get(key) : v.stock;
              return `<tr>${j === 0 ? `<td rowspan="${vs.length}"><div class="thumb" style="background-image:url('${esc(p.images[0] || '')}')"></div></td><td rowspan="${vs.length}"><b>${esc(p.name)}</b>${p.isLatest ? ' <span class="pill">Latest</span>' : ''}<div class="muted">${esc(p.slug)}</div></td><td rowspan="${vs.length}">${esc(p.family)}</td>` : ''}
              <td>${esc(v.size)}${v.sku ? `<div class="muted">${esc(v.sku)}</div>` : ''}</td><td>${inr(v.price)}${v.mrp ? ` <s class="muted">${inr(v.mrp)}</s>` : ''}</td>
              <td><span class="stockcell"><input class="stock ${val <= 5 ? 'low' : ''} ${bulkChanges.has(key) ? 'dirty' : ''}" type="number" min="0" step="1" value="${val}" data-p="${p._id}" data-v="${v._id}" data-was="${v.stock}" aria-label="Stock for ${esc(p.name)} ${esc(v.size)}">${bulkMode ? '' : `<button class="btn ghost sm adj" data-adj="${key}" title="Add or remove stock">±</button>`}</span></td>
              ${j === 0 ? `<td rowspan="${vs.length}"><span class="pill ${p.isActive ? 's-paid' : 's-cancelled'}">${p.isActive ? 'Live' : 'Hidden'}</span></td><td rowspan="${vs.length}"><span class="rowbtns"><button class="btn ghost sm" data-edit="${p._id}">Edit</button><button class="btn ghost sm" data-hist="${p._id}">History</button></span></td>` : ''}</tr>`;
            })
            .join('')
        )
        .join('')}</table></div>`;
    document.querySelectorAll('[data-edit]').forEach((b) => (b.onclick = () => editProduct(productCache.find((p) => p._id === b.dataset.edit))));
    document.querySelectorAll('[data-hist]').forEach((b) => (b.onclick = () => stockHistory(productCache.find((p) => p._id === b.dataset.hist))));
    document.querySelectorAll('[data-adj]').forEach((b) => {
      const [pid, vid] = b.dataset.adj.split(':');
      b.onclick = () => adjustStock(pid, vid);
    });
    document.querySelectorAll('input.stock').forEach((inp) => {
      const key = inp.dataset.p + ':' + inp.dataset.v;
      if (bulkMode) {
        inp.oninput = () => {
          const n = Number(inp.value);
          if (inp.value !== '' && Number.isInteger(n) && n >= 0 && n !== Number(inp.dataset.was)) bulkChanges.set(key, n);
          else bulkChanges.delete(key);
          inp.classList.toggle('dirty', bulkChanges.has(key));
          inp.classList.toggle('low', n <= 5);
          updateSaveBar();
        };
      } else {
        inp.onchange = async () => {
          const n = Number(inp.value);
          if (!Number.isInteger(n) || n < 0) return toast('Stock must be a whole number, 0 or more.');
          try {
            const r = await api(`/api/admin/products/${inp.dataset.p}/stock`, { method: 'PATCH', body: { variantId: inp.dataset.v, stock: n } });
            replaceProduct(r.product);
            inp.dataset.was = n;
            inp.classList.toggle('low', n <= 5);
            toast('Stock saved');
          } catch (e) {
            toast(e.message);
          }
        };
      }
    });
    updateSaveBar();
  }

  function replaceProduct(p) {
    const i = productCache.findIndex((x) => x._id === p._id);
    if (i >= 0) productCache[i] = p;
  }

  function updateSaveBar() {
    const bar = $('#pSave');
    if (!bar) return;
    bar.hidden = !bulkMode || !bulkChanges.size;
    $('#pSaveText').textContent = `${bulkChanges.size} stock change${bulkChanges.size === 1 ? '' : 's'} not saved yet`;
  }

  async function saveBulk() {
    const items = [...bulkChanges].map(([k, stock]) => {
      const [productId, variantId] = k.split(':');
      return { productId, variantId, stock };
    });
    if (!items.length) return;
    $('#pSaveAll').disabled = true;
    try {
      const r = await api('/api/admin/products/stock-bulk', { method: 'POST', body: { items } });
      toast(`Saved ${r.saved} stock change${r.saved === 1 ? '' : 's'}${r.missing ? `, ${r.missing} not found` : ''}`);
      products();
    } catch (e) {
      toast(e.message);
      $('#pSaveAll').disabled = false;
    }
  }

  function adjustStock(pid, vid) {
    const p = productCache.find((x) => x._id === pid);
    const v = p && p.variants.find((x) => x._id === vid);
    if (!v) return;
    dlg(`<h2>Adjust stock</h2><p class="muted">${esc(p.name)} · ${esc(v.size)} · currently <b>${v.stock}</b> in stock</p>
      <form id="adjForm" class="form grid2" style="margin-top:16px" novalidate>
        <label>Action<select name="dir"><option value="1">Add stock</option><option value="-1">Remove stock</option></select></label>
        <label>Quantity<input name="qty" type="number" min="1" step="1" value="1" required></label>
        <label>Reason<select name="reason"><option value="restock">Restock (new delivery)</option><option value="returned">Customer return</option><option value="damaged">Damaged / lost</option><option value="correction">Correction (stock count)</option><option value="other">Other</option></select></label>
        <label>Note (optional)<input name="note" maxlength="200" placeholder="e.g. supplier invoice no."></label>
        <p class="muted full" id="adjPreview"></p>
        <p class="err full" hidden></p>
        <button class="btn full" type="submit">Save adjustment</button></form>`);
    const form = $('#adjForm');
    const preview = () => {
      const n = Math.max(0, Math.floor(Number(form.qty.value) || 0)) * Number(form.dir.value);
      $('#adjPreview').innerHTML = `New stock will be <b>${v.stock + n}</b>`;
    };
    // Picking a reason sets the usual direction.
    form.reason.onchange = () => {
      if (form.reason.value === 'restock' || form.reason.value === 'returned') form.dir.value = '1';
      if (form.reason.value === 'damaged') form.dir.value = '-1';
      preview();
    };
    form.oninput = preview;
    preview();
    form.onsubmit = async (e) => {
      e.preventDefault();
      const err = form.querySelector('.err');
      err.hidden = true;
      const qty = Number(form.qty.value);
      if (!Number.isInteger(qty) || qty < 1) {
        err.textContent = 'Enter a whole number of 1 or more.';
        err.hidden = false;
        return;
      }
      try {
        const r = await api(`/api/admin/products/${pid}/stock-adjust`, { method: 'POST', body: { variantId: vid, change: qty * Number(form.dir.value), reason: form.reason.value, note: form.note.value } });
        replaceProduct(r.product);
        closeDlg();
        renderProductTable();
        toast('Stock adjusted');
      } catch (ex) {
        err.textContent = ex.message;
        err.hidden = false;
      }
    };
  }

  async function stockHistory(p) {
    dlg(`<h2>Stock history${p ? ' · ' + esc(p.name) : ''}</h2><p class="muted">Every stock change, newest first.</p><div id="histBody" style="margin-top:14px"><p class="muted">Loading…</p></div>`);
    try {
      const { logs } = await api('/api/admin/stock-log?limit=300' + (p ? '&product=' + encodeURIComponent(p._id) : ''));
      $('#histBody').innerHTML = logs.length
        ? `<div class="table"><table><tr><th>When</th>${p ? '' : '<th>Perfume</th>'}<th>Size</th><th>Change</th><th>After</th><th>Reason</th><th>By</th></tr>
          ${logs
            .map(
              (l) => `<tr><td>${date(l.createdAt)}</td>${p ? '' : `<td>${esc(l.productName)}</td>`}<td>${esc(l.size)}</td>
              <td class="${l.change > 0 ? 'plus' : 'minus'}">${l.change > 0 ? '+' : ''}${l.change}</td><td>${l.after == null ? '—' : l.after}</td>
              <td>${esc(REASON_LABEL[l.reason] || l.reason)}${l.ref ? ` <span class="muted">${esc(l.ref)}</span>` : ''}${l.note ? `<div class="muted">${esc(l.note)}</div>` : ''}</td><td>${esc(l.by || 'System')}</td></tr>`
            )
            .join('')}</table></div>`
        : '<p class="empty">No stock changes recorded yet.</p>';
    } catch (e) {
      $('#histBody').innerHTML = `<p class="err">${esc(e.message)}</p>`;
    }
  }

  function exportProducts() {
    const rows = [];
    filteredProducts().forEach(({ p, vs }) => vs.forEach((v) => rows.push([p.name, p.slug, p.family, v.size, v.sku || '', v.price, v.mrp || '', v.stock, p.isActive ? 'Live' : 'Hidden'])));
    downloadCsv(`cb-products-stock-${today()}.csv`, ['Perfume', 'Slug', 'Family', 'Size', 'SKU', 'Price', 'MRP', 'Stock', 'Status'], rows);
  }

  function editProduct(p) {
    const isNew = !p;
    p = p || { name: '', slug: '', family: 'Woody', notes: [], description: '', character: '', images: [], variants: [{ size: '100 ml', price: 1899, mrp: 2400, stock: 0 }], isLatest: false, isActive: true, sortOrder: productCache.length, reviewCount: 0 };
    let images = [...p.images];
    const vrow = (v = {}) => `<div class="vrow"><input type="hidden" name="vid" value="${esc(v._id || '')}">
        <label>Size<input name="vsize" value="${esc(v.size || '')}" placeholder="100 ml" required></label>
        <label>Price ₹<input name="vprice" type="number" min="0" value="${v.price ?? ''}" required></label>
        <label>MRP ₹<input name="vmrp" type="number" min="0" value="${v.mrp ?? ''}"></label>
        <label>SKU<input name="vsku" value="${esc(v.sku || '')}"></label>
        <label>Stock<input name="vstock" type="number" min="0" value="${v.stock ?? 0}" required></label>
        <button type="button" class="btn ghost sm" data-rmv>Remove</button></div>`;
    dlg(`<h2>${isNew ? 'Add perfume' : 'Edit ' + esc(p.name)}</h2>
      <form id="pForm" class="form" style="margin-top:14px" novalidate>
        <div class="grid2">
          <label>Name<input name="name" value="${esc(p.name)}" required maxlength="80"></label>
          <label>Slug (web address)<input name="slug" value="${esc(p.slug)}" required pattern="[a-z0-9-]+" maxlength="80"></label>
          <label>Family<select name="family">${FAMILIES.map((f) => `<option ${p.family === f ? 'selected' : ''}>${f}</option>`).join('')}</select></label>
          <label>Character (e.g. Bold)<input name="character" value="${esc(p.character || '')}" maxlength="40"></label>
          <label class="full">Key notes (comma separated)<input name="notes" value="${esc(p.notes.join(', '))}"></label>
          <label class="full">Description<textarea name="description" rows="4" maxlength="2000">${esc(p.description || '')}</textarea></label>
        </div>
        <div><b>Photos</b><div class="imgs" id="imgs" style="margin:8px 0"></div><input type="file" id="up" accept="image/jpeg,image/png,image/webp,image/avif" multiple></div>
        <div><b>Sizes, prices &amp; stock</b><div id="vrows" class="form" style="margin-top:8px">${p.variants.map(vrow).join('')}</div>
          <button type="button" class="btn ghost sm" id="addV" style="margin-top:8px">+ Add size</button></div>
        <div class="grid2">
          <label>Sort order<input name="sortOrder" type="number" value="${p.sortOrder || 0}"></label>
          <label>Review count<input name="reviewCount" type="number" min="0" value="${p.reviewCount || 0}"></label>
          <label class="check"><input type="checkbox" name="isLatest" ${p.isLatest ? 'checked' : ''}> Show "Latest creation" badge</label>
          <label class="check"><input type="checkbox" name="isActive" ${p.isActive ? 'checked' : ''}> Live on the website</label>
        </div>
        <p class="err" id="pErr" hidden></p>
        <button class="btn" type="submit">${isNew ? 'Create perfume' : 'Save changes'}</button>
      </form>`);
    const drawImgs = () => {
      $('#imgs').innerHTML = images.map((u, i) => `<div class="im"><div class="thumb" style="background-image:url('${esc(u)}')"></div><button type="button" data-rmi="${i}" aria-label="Remove photo">×</button></div>`).join('') || '<span class="muted">No photos yet.</span>';
    };
    drawImgs();
    $('#imgs').onclick = (e) => {
      const b = e.target.closest('[data-rmi]');
      if (!b) return;
      images.splice(+b.dataset.rmi, 1);
      drawImgs();
    };
    $('#up').onchange = async (e) => {
      const fd = new FormData();
      [...e.target.files].forEach((f) => fd.append('images', f));
      try {
        const r = await api('/api/admin/media', { method: 'POST', form: fd });
        images = images.concat(r.images.map((i) => i.url));
        drawImgs();
        toast('Photo uploaded');
      } catch (ex) {
        toast(ex.message);
      }
      e.target.value = '';
    };
    $('#addV').onclick = () => $('#vrows').insertAdjacentHTML('beforeend', vrow());
    $('#vrows').onclick = (e) => {
      if (e.target.closest('[data-rmv]') && $('#vrows').children.length > 1) e.target.closest('.vrow').remove();
    };
    const f = $('#pForm');
    f.name.oninput = () => {
      if (isNew) f.slug.value = f.name.value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    };
    f.onsubmit = async (e) => {
      e.preventDefault();
      const rows = [...$('#vrows').children].map((r) => ({
        _id: r.querySelector('[name=vid]').value || undefined,
        size: r.querySelector('[name=vsize]').value.trim(),
        price: Number(r.querySelector('[name=vprice]').value),
        mrp: r.querySelector('[name=vmrp]').value ? Number(r.querySelector('[name=vmrp]').value) : null,
        sku: r.querySelector('[name=vsku]').value.trim() || undefined,
        stock: Number(r.querySelector('[name=vstock]').value),
      }));
      const body = {
        name: f.name.value.trim(),
        slug: f.slug.value.trim(),
        family: f.family.value,
        character: f.character.value.trim(),
        notes: f.notes.value.split(',').map((s) => s.trim()).filter(Boolean),
        description: f.description.value.trim(),
        images,
        variants: rows,
        isLatest: f.isLatest.checked,
        isActive: f.isActive.checked,
        sortOrder: Number(f.sortOrder.value) || 0,
        reviewCount: Number(f.reviewCount.value) || 0,
      };
      try {
        await api(isNew ? '/api/admin/products' : `/api/admin/products/${p._id}`, { method: isNew ? 'POST' : 'PUT', body });
        toast(isNew ? 'Perfume created' : 'Saved');
        closeDlg();
        products();
      } catch (ex) {
        const er = $('#pErr');
        er.textContent = ex.message;
        er.hidden = false;
      }
    };
  }

  /* ---------- customers ---------- */
  let customerQuery = { q: '', status: '', dates: newDates(), page: 1 };
  function customerParams(qs) {
    if (customerQuery.q) qs.set('q', customerQuery.q);
    if (customerQuery.status) qs.set('status', customerQuery.status);
    addDates(qs, customerQuery.dates);
    return qs;
  }
  async function customers() {
    const qs = customerParams(new URLSearchParams({ page: customerQuery.page, limit: 50 }));
    const d = await api('/api/admin/customers?' + qs);
    const filtered = customerQuery.q || customerQuery.status || customerQuery.dates.range !== 'all';
    $('#main').innerHTML = `<div class="head"><h1>Customers</h1><div class="tools"><button class="btn ghost" id="cCsv">Export CSV</button></div></div>
      <div class="fpanel"><div class="frow"><input id="cq" type="search" placeholder="Search name, email or phone" value="${esc(customerQuery.q)}"><span class="showing">${d.total} customer${d.total === 1 ? '' : 's'}</span></div>
        ${dateBar(customerQuery.dates, 'Joined')}
        <div class="frow chips-row">${chipGroup('Account', 'status', customerQuery.status, [['active', 'Active'], ['blocked', 'Blocked']])}</div>
      </div>
      <div class="table">${
        d.customers.length
          ? `<table><tr><th>Name</th><th>Email</th><th>Phone</th><th>City</th><th>Joined</th><th>Last login</th><th>Status</th></tr>
        ${d.customers.map((c) => `<tr class="click" data-cust="${esc(c.id)}"><td><b>${esc(c.name)}</b></td><td>${esc(c.email)}</td><td>${esc(c.phone)}</td><td>${esc(c.address?.city || '')}</td><td>${date(c.createdAt)}</td><td>${date(c.lastLoginAt)}</td><td>${c.blocked ? '<span class="pill s-cancelled">Blocked</span>' : '<span class="pill s-paid">Active</span>'}</td></tr>`).join('')}</table>`
          : `<p class="empty">${filtered ? 'No customers match these filters.' : 'No customers yet.'}</p>`
      }</div>
      <div class="tools" style="margin-top:14px;justify-content:flex-end"><button class="btn ghost sm" id="cprev" ${d.page <= 1 ? 'disabled' : ''}>← Prev</button> <button class="btn ghost sm" id="cnext" ${d.page >= d.pages ? 'disabled' : ''}>Next →</button></div>`;
    let t;
    const cq = $('#cq');
    if (customerQuery.q) {
      cq.focus();
      cq.setSelectionRange(cq.value.length, cq.value.length);
    }
    cq.oninput = (e) => {
      clearTimeout(t);
      t = setTimeout(() => {
        customerQuery = { ...customerQuery, q: e.target.value, page: 1 };
        customers();
      }, 350);
    };
    bindDateBar(customerQuery.dates, () => ((customerQuery.page = 1), customers()));
    bindChipGroups((k, v) => ((customerQuery[k] = v), (customerQuery.page = 1), customers()));
    $('#cprev').onclick = () => (customerQuery.page--, customers());
    $('#cnext').onclick = () => (customerQuery.page++, customers());
    document.querySelectorAll('[data-cust]').forEach((r) => (r.onclick = () => openCustomer(r.dataset.cust)));
    $('#cCsv').onclick = async () => {
      const qs2 = customerParams(new URLSearchParams({ export: '1' }));
      const all = await api('/api/admin/customers?' + qs2);
      const a = (c) => c.address || {};
      downloadCsv(
        `cb-customers-${today()}.csv`,
        ['Name', 'Email', 'Phone', 'Address', 'City', 'State', 'PIN', 'Joined', 'Last login', 'Status'],
        all.customers.map((c) => [c.name, c.email, c.phone, [a(c).line1, a(c).line2].filter(Boolean).join(', '), a(c).city, a(c).state, a(c).pincode, c.createdAt ? new Date(c.createdAt).toISOString().slice(0, 10) : '', c.lastLoginAt ? new Date(c.lastLoginAt).toISOString().slice(0, 10) : '', c.blocked ? 'Blocked' : 'Active'])
      );
    };
  }

  async function openCustomer(id) {
    const { customer: c, orders: list, spent } = await api('/api/admin/customers/' + encodeURIComponent(id));
    const a = c.address;
    dlg(`<h2>${esc(c.name)} ${c.blocked ? '<span class="pill s-cancelled">Blocked</span>' : ''}</h2>
      <p class="muted">Customer since ${date(c.createdAt)} · last login ${c.lastLoginAt ? date(c.lastLoginAt) : 'never'}</p>
      <div class="kpis mini" style="margin:16px 0">
        <div class="kpi"><b>${list.length}</b><span>Orders</span></div>
        <div class="kpi"><b>${inr(spent)}</b><span>Total spent</span></div>
        <div class="kpi"><b>${list.length ? inr(Math.round(spent / Math.max(1, list.filter((o) => ['paid', 'processing', 'shipped', 'delivered'].includes(o.status)).length))) : inr(0)}</b><span>Average order</span></div>
      </div>
      <div class="grid2">
        <div><h3>Contact</h3><p>${esc(c.email)}${c.phone ? '<br>' + esc(c.phone) : ''}</p></div>
        <div><h3>Saved address</h3><p>${a ? `${esc(a.name)}<br>${esc(a.line1)}${a.line2 ? '<br>' + esc(a.line2) : ''}<br>${esc(a.city)}, ${esc(a.state)} ${esc(a.pincode)}<br>${esc(a.phone)}` : '<span class="muted">None saved</span>'}</p></div>
      </div>
      <h3 style="margin:18px 0 8px">Orders</h3>
      ${list.length ? `<div class="table"><table><tr><th>Order</th><th>Date</th><th>Items</th><th>Total</th><th>Status</th></tr>${list.map((o) => `<tr class="click" data-corder="${o._id}"><td><b>${esc(o.number)}</b></td><td>${date(o.createdAt)}</td><td>${o.items}</td><td>${inr(o.total)}</td><td><span class="pill s-${o.status}">${STATUS[o.status] || o.status}</span></td></tr>`).join('')}</table></div>` : '<p class="muted">No orders yet.</p>'}
      <div class="dangerzone">
        <div><b>${c.blocked ? 'Unblock this customer' : 'Block this customer'}</b><p class="muted">${c.blocked ? 'They will be able to log in and order again.' : 'They will be logged out and can no longer log in or order. Their past orders stay.'}</p></div>
        <button class="btn ${c.blocked ? '' : 'danger'} sm" id="cBlock">${c.blocked ? 'Unblock' : 'Block'}</button>
      </div>`);
    document.querySelectorAll('[data-corder]').forEach((r) => (r.onclick = () => openOrder(r.dataset.corder)));
    $('#cBlock').onclick = async () => {
      if (!c.blocked && !confirm(`Block ${c.name} (${c.email})? They will be logged out and cannot log in or order.`)) return;
      try {
        await api(`/api/admin/customers/${encodeURIComponent(id)}/block`, { method: 'PATCH', body: { blocked: !c.blocked } });
        toast(c.blocked ? 'Customer unblocked' : 'Customer blocked');
        closeDlg();
        if ((location.hash || '').slice(1) === 'customers') customers();
      } catch (e) {
        toast(e.message);
      }
    };
  }

  /* ---------- messages ---------- */
  async function messages() {
    const { messages: list } = await api('/api/admin/messages');
    $('#main').innerHTML = `<div class="head"><h1>Messages</h1></div>
      <div class="table">${list.length ? `<table><tr><th>From</th><th>Message</th><th>Received</th><th>Status</th></tr>
      ${list.map((m) => `<tr><td><b>${esc(m.name)}</b><div class="muted">${esc(m.email)}${m.phone ? ' · ' + esc(m.phone) : ''}</div></td><td style="max-width:420px">${esc(m.message)}</td><td>${date(m.createdAt)}</td>
        <td><select data-msg="${m._id}">${['new', 'read', 'replied'].map((s) => `<option ${m.status === s ? 'selected' : ''}>${s}</option>`).join('')}</select></td></tr>`).join('')}</table>` : '<p class="empty">No messages yet.</p>'}</div>`;
    document.querySelectorAll('[data-msg]').forEach((s) => {
      s.onchange = async () => {
        await api(`/api/admin/messages/${s.dataset.msg}`, { method: 'PATCH', body: { status: s.value } });
        toast('Updated');
        refreshBadges();
      };
    });
  }

  /* ---------- boot ---------- */
  let me = null;
  function boot(user) {
    me = user;
    $('#login').hidden = true;
    $('#app').hidden = false;
    $('#meName').textContent = user.email;
    route();
  }
  // Reset link from email: <admin site>/#reset=<token>. Take it out of the address bar straight away.
  const resetMatch = /^#reset=([a-f0-9]{64})$/.exec(location.hash);
  if (resetMatch) {
    resetToken = resetMatch[1];
    history.replaceState(null, '', location.pathname + '#dashboard');
    showCard('resetForm');
  } else {
    fetch('/api/me', { credentials: 'same-origin' })
      .then((r) => r.json())
      .then((d) => (d.user && d.user.role === 'admin' ? boot(d.user) : showLogin()))
      .catch(showLogin);
  }
})();
