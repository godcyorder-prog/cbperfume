/* CB Perfume: single perfume page (/perfume/<slug>). Runs before store.js, which adds the bag, account and wishlist. */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const inr = (v) => '₹' + Number(v || 0).toLocaleString('en-IN');
  const read = (id) => {
    try {
      return JSON.parse(document.getElementById(id).textContent);
    } catch {
      return null;
    }
  };

  const all = read('products-data') || [];
  const p = all.find((x) => x.slug === read('product-slug'));
  const main = $('#pp');
  if (!p) {
    location.replace('/#shop');
    return;
  }

  const photos = (p.imgs && p.imgs.length ? p.imgs : [p.img]).filter(Boolean);
  const firstOpen = Math.max(0, p.variants.findIndex((v) => v.inStock !== false));
  const anyStock = p.variants.some((v) => v.inStock !== false);
  // other perfumes: same family first, then the rest
  const more = [...all.filter((x) => x.slug !== p.slug && x.f === p.f), ...all.filter((x) => x.slug !== p.slug && x.f !== p.f)].slice(0, 4);

  main.innerHTML = `
    <a class="pp-back" href="/#shop">← All fragrances</a>
    <div class="pp-main">
      <div class="pp-photo pp-in">
        <div class="pp-img"><img id="ppImg" src="${esc(photos[0] || '')}" alt="${esc(p.n)} perfume by CB Perfume"></div>
        ${photos.length > 1 ? `<div class="pp-thumbs">${photos.map((u, i) => `<button class="${i ? '' : 'on'}" data-src="${esc(u)}" aria-label="Photo ${i + 1}"><img src="${esc(u)}" alt=""></button>`).join('')}</div>` : ''}
      </div>
      <div class="pp-info pp-in" style="animation-delay:.12s">
        <div class="eyebrow">${esc(p.f)} · Extrait de parfum</div>
        <h1>${esc(p.n)}</h1>
        <div class="pp-rev"><b class="st" style="--r:${(p.rating || 5) / 5 * 100}%">★★★★★</b>${esc(p.rating || 5)} · ${esc(p.reviews ?? 0)} reviews</div>
        <div class="pp-price" id="ppPrice"></div>
        <div class="pp-tax">Inclusive of all taxes</div>
        <div class="pp-label">Size</div>
        <div class="pp-sizes" id="ppSizes">${p.variants
          .map((v, i) => `<button data-i="${i}" class="${i === firstOpen ? 'on' : ''}" ${v.inStock === false ? 'disabled title="Sold out"' : ''}>${esc(v.size)}</button>`)
          .join('')}</div>
        <div class="pp-low" id="ppLow" hidden></div>
        <div class="pp-buy">
          <div class="pp-qty"><button id="ppMinus" aria-label="One less">−</button><span id="ppQty">1</span><button id="ppPlus" aria-label="One more">+</button></div>
          <button class="pp-add" id="ppAdd" ${anyStock ? '' : 'disabled'}>${anyStock ? 'Add to bag' : 'Sold out'}</button>
        </div>
        <button class="pp-wish wish" data-slug="${esc(p.slug)}" id="ppWish"><svg viewBox="0 0 24 24"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg>Save to wishlist</button>
        ${p.d ? `<p class="pp-desc">${esc(p.d)}</p>` : ''}
        ${(p.notes || []).length ? `<div class="pp-label">Key ingredients</div><div class="pp-notes">${p.notes.map((n) => `<span>${esc(n)}</span>`).join('')}</div>` : ''}
        <div class="pp-perks">
          <div><b>Long lasting</b>Extrait strength, made to stay with you all day.</div>
          <div><b>Free shipping</b>On every order over ₹500.</div>
          <div><b>Secure payment</b>UPI, cards and net banking.</div>
        </div>
      </div>
    </div>
    ${more.length ? `<section class="pp-more"><div class="eyebrow">You may also like</div><h2>More <em>characters</em></h2><div class="pp-grid">${more
      .map((x) => `<a class="pp-card" href="/perfume/${encodeURIComponent(x.slug)}"><div class="ph"><img src="${esc(x.img)}" alt="${esc(x.n)}" loading="lazy"></div><h3>${esc(x.n)}</h3><p>${esc(x.f)} · ${inr(x.p)}</p></a>`)
      .join('')}</div></section>` : ''}`;

  const wa = document.getElementById('waFloat');
  if (wa) wa.href = 'https://wa.me/918714149977?text=' + encodeURIComponent(`Hi CB Perfume, I'd like to know more about ${p.n}.`);

  let sel = firstOpen;
  let qty = 1;
  const show = () => {
    const v = p.variants[sel];
    $('#ppPrice').innerHTML = inr(v.price) + (v.mrp ? `<s>${inr(v.mrp)}</s>` : '');
    const low = $('#ppLow');
    low.hidden = !v.low;
    low.textContent = v.low ? `Only ${v.low} left in this size` : '';
    $('#ppQty').textContent = qty;
  };
  show();

  $('#ppSizes').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || b.disabled) return;
    sel = Number(b.dataset.i);
    document.querySelectorAll('#ppSizes button').forEach((x) => x.classList.toggle('on', x === b));
    show();
  });
  $('#ppMinus').onclick = () => {
    qty = Math.max(1, qty - 1);
    show();
  };
  $('#ppPlus').onclick = () => {
    qty = Math.min(10, qty + 1);
    show();
  };
  $('#ppAdd').onclick = () => {
    if (!window.CBStore) return;
    for (let i = 0; i < qty; i++) window.CBStore.add(p.slug, p.variants[sel].size, p.n);
    const b = $('#ppAdd');
    b.textContent = 'Added ✓';
    setTimeout(() => (b.textContent = 'Add to bag'), 1600);
  };
  $('#ppWish').onclick = (e) => window.CBStore && window.CBStore.toggleWish(p.slug, e.currentTarget);
  const thumbs = $('.pp-thumbs');
  if (thumbs)
    thumbs.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      $('#ppImg').src = b.dataset.src;
      thumbs.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
    });
})();
