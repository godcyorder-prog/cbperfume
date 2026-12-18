/* CB Perfume Studio (/create): pick a character, blend up to three notes, name the bottle, reveal.
   The bottle on the left fills and changes colour live. The result suggests the closest CB perfume
   and lets the customer request the custom blend on WhatsApp. Runs before store.js (bag, account). */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const inr = (v) => '₹' + Number(v || 0).toLocaleString('en-IN');
  let products = [];
  try {
    products = JSON.parse($('#products-data').textContent);
  } catch {
    products = [];
  }
  const WA = '918714149977';

  // notes: layer, liquid colour, photo, word used in the generated name, CB perfumes that contain it
  const NOTES = {
    bergamot: { n: 'Bergamot', t: 'Top', c: '#f4cf55', img: 'photo-1580052614034-c55d20bfee3b', w: 'Morning', in: ['Power Code', 'Edge', 'Moonlit'] },
    lavender: { n: 'Lavender', t: 'Top', c: '#a893d3', img: 'photo-1611625105602-42ee06be977e', w: 'Linen', in: ['Inspire', 'Romancia'] },
    rose: { n: 'Bulgarian Rose', t: 'Heart', c: '#b8323f', img: 'photo-1707317061323-d7967684713c', w: 'Rose', in: ['Power Code'] },
    jasmine: { n: 'Jasmine', t: 'Heart', c: '#f1e6c8', img: 'photo-1778083493495-2371e531e72e', w: 'Bloom', in: ['Moonlit', 'Romancia', 'Bond No End'] },
    peony: { n: 'Peony', t: 'Heart', c: '#eaa2b6', img: 'photo-1511201173873-c327e63eb6c4', w: 'Petal', in: ['Art of Love'] },
    saffron: { n: 'Saffron', t: 'Heart', c: '#c4562a', img: 'photo-1656568866961-03e9dcc0fbc6', w: 'Ember', in: ['Power Code'] },
    spices: { n: 'Warm Spices', t: 'Heart', c: '#b5652c', img: 'photo-1765117849007-10692cb39068', w: 'Spice', in: ['Executive Aura', 'Suite and Scent'] },
    vanilla: { n: 'Vanilla', t: 'Base', c: '#e6c48a', img: 'photo-1682482198446-4cbf92f85a4b', w: 'Promise', in: ['Influence', 'Romancia', 'Moonlit'] },
    sandal: { n: 'Sandalwood', t: 'Base', c: '#cfa874', img: 'photo-1702001145743-094b0b7ead51', w: 'Grove', in: ['Fusion'] },
    oud: { n: 'Agarwood', t: 'Base', c: '#5a3520', img: 'photo-1635351610543-752b8abe48aa', w: 'Smoke', in: ['Influence', 'Power Code', 'Edge', 'Inspire'] },
  };
  const CHARS = {
    Bold: { d: 'Confident, magnetic, first into the room.', fam: 'Woody', w: 'Velvet', g: 'linear-gradient(150deg,#6b3a1f,#2a170c)', rec: ['oud', 'saffron', 'rose'] },
    Calm: { d: 'Quiet strength, clear head, soft edges.', fam: 'Fresh', w: 'Still', g: 'linear-gradient(150deg,#8fb3a5,#3f6158)', rec: ['lavender', 'sandal', 'bergamot'] },
    Romantic: { d: 'Warm, tender and a little dreamy.', fam: 'Floral', w: 'Silk', g: 'linear-gradient(150deg,#d98b97,#7d3446)', rec: ['rose', 'jasmine', 'vanilla'] },
    Playful: { d: 'Bright, curious and full of energy.', fam: 'Fruity', w: 'Sunlit', g: 'linear-gradient(150deg,#f0a85a,#c0502e)', rec: ['peony', 'bergamot', 'vanilla'] },
    Mysterious: { d: 'Deep, rare and hard to read.', fam: 'Oriental', w: 'Midnight', g: 'linear-gradient(150deg,#5b4166,#1f1426)', rec: ['oud', 'spices', 'vanilla'] },
    Driven: { d: 'Focused, sharp and always moving.', fam: 'Fresh', w: 'Bright', g: 'linear-gradient(150deg,#c9a25e,#6b4f22)', rec: ['bergamot', 'sandal', 'saffron'] },
  };
  const STRENGTH = [
    { k: 'Light', s: 'Eau de toilette · 4–6 hrs', label: 'EAU DE TOILETTE', dots: 1 },
    { k: 'Balanced', s: 'Eau de parfum · 6–8 hrs', label: 'EAU DE PARFUM', dots: 2 },
    { k: 'Intense', s: 'Extrait · 10+ hrs', label: 'EXTRAIT DE PARFUM', dots: 3 },
  ];
  const ORDER = { Top: 0, Heart: 1, Base: 2 };

  const state = { step: 0, char: '', notes: [], strength: 2, name: '' };
  const body = $('#stBody');
  const next = $('#stNext');
  const back = $('#stBack');
  const stage = $('#stStage');

  /* ---------- the live bottle ---------- */
  const autoName = () => (state.char ? CHARS[state.char].w : 'Your') + ' ' + (state.notes[0] ? NOTES[state.notes[0]].w : 'Scent');
  const finalName = () => state.name.trim() || autoName();
  function paintBottle() {
    const picked = state.notes.map((k) => NOTES[k]).sort((a, b) => ORDER[a.t] - ORDER[b.t]);
    const top = (picked.find((x) => x.t === 'Top') || picked[0] || {}).c || '#f3e3c3';
    const heart = (picked.find((x) => x.t === 'Heart') || picked[1] || picked[0] || {}).c || '#e9cf9e';
    const base = (picked.find((x) => x.t === 'Base') || picked[picked.length - 1] || {}).c || '#d9b77a';
    $('#stTop').style.stopColor = top;
    $('#stHeart').style.stopColor = heart;
    $('#stBase').style.stopColor = base;
    // the level rises with every choice
    const level = state.step === 3 ? 1 : Math.min(0.92, (state.char ? 0.22 : 0.04) + state.notes.length * 0.2 + (state.step >= 2 ? 0.1 : 0));
    $('#stLiq').style.transform = `scaleY(${level})`;
    $('#stLabel').textContent = (state.name.trim() || (state.step >= 2 ? autoName() : 'YOUR NAME')).toUpperCase().slice(0, 16);
    $('#stStrength').textContent = STRENGTH[state.strength].label;
    // chosen notes orbit the bottle
    const orbit = $('#stOrbit');
    const have = [...orbit.children].map((o) => o.dataset.k).join();
    if (have !== state.notes.join()) {
      orbit.innerHTML = state.notes
        .map((k, i) => {
          const a = (-90 + i * (360 / Math.max(3, state.notes.length))) * (Math.PI / 180);
          return `<span class="st-orb" data-k="${k}" style="left:${50 + 38 * Math.cos(a)}%;top:${50 + 38 * Math.sin(a)}%;background-image:url('/img/${NOTES[k].img}.webp')"></span>`;
        })
        .join('');
    }
    $('#stHint').textContent = state.step === 3 ? `“${finalName()}” · made for you` : 'Your bottle fills as you choose';
  }

  function sparkle() {
    for (let i = 0; i < 26; i++) {
      const s = document.createElement('span');
      s.className = 'st-spark';
      const a = Math.random() * Math.PI * 2;
      const d = 120 + Math.random() * 180;
      s.style.cssText = `left:50%;top:48%;--x:${Math.cos(a) * d}px;--y:${Math.sin(a) * d}px;animation-delay:${Math.random() * 0.3}s`;
      stage.appendChild(s);
      setTimeout(() => s.remove(), 2000);
    }
  }

  /* ---------- closest CB perfume ---------- */
  function bestMatch() {
    const fam = state.char ? CHARS[state.char].fam : '';
    let best = null;
    for (const p of products) {
      let score = 0;
      for (const k of state.notes) if (NOTES[k].in.includes(p.n)) score += 2;
      if (p.f === fam) score += 1.5;
      if (!best || score > best.score) best = { p, score };
    }
    return best && best.p;
  }

  /* ---------- steps ---------- */
  const steps = [
    () => `<div class="eyebrow">Step 1 of 4 · Character</div><h1>Who are you <em>today?</em></h1>
      <p class="st-lead">Every CB fragrance starts with a personality. Pick the one that sounds like you.</p>
      <div class="st-chars">${Object.entries(CHARS)
        .map(([k, c]) => `<button class="st-char ${state.char === k ? 'on' : ''}" data-char="${k}" style="background:${c.g}"><span class="ini">${k[0]}</span><b>${k}</b><small>${c.d}</small></button>`)
        .join('')}</div>`,
    () => {
      const rec = state.char ? CHARS[state.char].rec : [];
      return `<div class="eyebrow">Step 2 of 4 · Notes</div><h2>Blend up to <em>three notes</em></h2>
      <p class="st-lead">Top notes greet, heart notes linger, base notes stay all day. Watch your bottle change colour.</p>
      <div class="st-notes">${Object.entries(NOTES)
        .map(([k, x]) => `<button class="st-note ${state.notes.includes(k) ? 'on' : ''} ${rec.includes(k) ? 'rec' : ''}" data-note="${k}"><i style="background-image:url('/img/${x.img}.webp')"></i>${esc(x.n)}<em>${x.t}</em></button>`)
        .join('')}</div>
      <div class="st-count" id="stCount">${state.notes.length}/3 chosen</div>`;
    },
    () => `<div class="eyebrow">Step 3 of 4 · Make it yours</div><h2>Strength &amp; <em>name</em></h2>
      <p class="st-lead">Choose how long it lasts, then put a name on your bottle.</p>
      <div class="st-seg">${STRENGTH.map((s, i) => `<button data-str="${i}" class="${state.strength === i ? 'on' : ''}"><b>${s.k}</b><small>${s.s}</small><div class="st-dots">${[1, 2, 3].map((d) => `<i class="${d <= s.dots ? 'on' : ''}"></i>`).join('')}</div></button>`).join('')}</div>
      <label class="st-field">Name on your bottle<input id="stName" maxlength="16" placeholder="${esc(autoName())}" value="${esc(state.name)}" autocomplete="off"></label>`,
    () => {
      const picked = state.notes.map((k) => NOTES[k]);
      const layer = (t) => picked.filter((x) => x.t === t).map((x) => x.n).join(' · ') || '—';
      const m = bestMatch();
      const open = m && m.variants.find((v) => v.inStock !== false);
      const msg = `Hi CB Perfume! I created my own fragrance in your Perfume Studio:\n• Name: ${finalName()}\n• Character: ${state.char}\n• Notes: ${picked.map((x) => x.n).join(', ')}\n• Strength: ${STRENGTH[state.strength].k} (${STRENGTH[state.strength].s})\nCan you make this blend for me?`;
      return `<div class="eyebrow">Your fragrance is ready</div><h2>“${esc(finalName())}”</h2>
      <p class="st-lead">A ${esc(state.char.toLowerCase())} character in a bottle. ${esc(CHARS[state.char].d)}</p>
      <div class="st-pyr"><div><span>Top</span>${esc(layer('Top'))}</div><div><span>Heart</span>${esc(layer('Heart'))}</div><div><span>Base</span>${esc(layer('Base'))}</div></div>
      <div class="st-meta"><span>${esc(state.char)}</span><span>${esc(STRENGTH[state.strength].k)} · ${esc(STRENGTH[state.strength].s)}</span><span>${esc(CHARS[state.char].fam)} family</span></div>
      ${m ? `<div class="st-match"><a class="im" href="/perfume/${encodeURIComponent(m.slug)}" style="background-image:url('${esc(m.img)}')" aria-label="${esc(m.n)}"></a>
        <div><small>Closest CB perfume · ready today</small><b>${esc(m.n)}</b><p>${esc(m.f)} · ${esc((m.notes || []).slice(0, 3).join(', '))} · ${inr(m.p)}</p></div>
        <div class="acts"><a class="st-btn ghost" href="/perfume/${encodeURIComponent(m.slug)}">View</a>${open ? `<button class="st-btn" id="stAdd" data-slug="${esc(m.slug)}" data-size="${esc(open.size)}" data-name="${esc(m.n)}">Add to bag</button>` : ''}</div></div>` : ''}
      <a class="st-btn wa" href="https://wa.me/${WA}?text=${encodeURIComponent(msg)}" target="_blank" rel="noopener"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91C21.95 6.45 17.5 2 12.04 2zm4.52 11.99c-.25-.12-1.47-.72-1.69-.81-.23-.08-.39-.12-.56.12-.17.25-.64.81-.78.97-.14.17-.29.19-.54.06-.25-.12-1.05-.39-1.99-1.23-.74-.66-1.23-1.47-1.38-1.72-.14-.25-.02-.38.11-.51.11-.11.25-.29.37-.43.12-.14.17-.25.25-.41.08-.17.04-.31-.02-.43-.06-.12-.56-1.34-.76-1.84-.2-.48-.41-.42-.56-.43h-.48c-.17 0-.43.06-.66.31-.22.25-.86.85-.86 2.07 0 1.22.89 2.4 1.01 2.56.12.17 1.75 2.67 4.23 3.74.59.26 1.05.41 1.41.52.59.19 1.13.16 1.56.1.48-.07 1.47-.6 1.67-1.18.21-.58.21-1.07.14-1.18-.06-.1-.22-.16-.47-.28z"/></svg>Order this custom blend on WhatsApp</a>
      <button class="st-again" id="stAgain">↺ Start again</button>`;
    },
  ];

  const canNext = () => [!!state.char, state.notes.length > 0, true, false][state.step];
  function render() {
    body.innerHTML = `<div class="st-step">${steps[state.step]()}</div>`;
    document.querySelectorAll('#stProg i').forEach((i, n) => i.classList.toggle('on', n <= state.step));
    back.hidden = state.step === 0 || state.step === 3;
    next.hidden = state.step === 3;
    $('#stNav').style.display = state.step === 3 ? 'none' : '';
    next.textContent = state.step === 2 ? 'Reveal my fragrance ✦' : 'Next →';
    next.disabled = !canNext();
    stage.classList.toggle('done', state.step === 3);
    paintBottle();
    if (state.step === 3) sparkle();
    if (innerWidth < 980 && state.step > 0) $('.st-panel').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  const go = (n) => {
    state.step = Math.max(0, Math.min(3, n));
    render();
  };

  body.addEventListener('click', (e) => {
    const c = e.target.closest('[data-char]');
    if (c) {
      state.char = c.dataset.char;
      // start them off with the notes that suit this character
      if (!state.notes.length) state.notes = CHARS[state.char].rec.slice();
      document.querySelectorAll('.st-char').forEach((x) => x.classList.toggle('on', x === c));
      next.disabled = false;
      paintBottle();
      setTimeout(() => state.step === 0 && go(1), 450); // fast: picking a character moves on by itself
      return;
    }
    const nt = e.target.closest('[data-note]');
    if (nt) {
      const k = nt.dataset.note;
      if (state.notes.includes(k)) state.notes = state.notes.filter((x) => x !== k);
      else if (state.notes.length < 3) state.notes.push(k);
      else {
        state.notes.shift();
        state.notes.push(k);
      }
      document.querySelectorAll('.st-note').forEach((x) => x.classList.toggle('on', state.notes.includes(x.dataset.note)));
      $('#stCount').textContent = `${state.notes.length}/3 chosen`;
      next.disabled = !canNext();
      paintBottle();
      return;
    }
    const s = e.target.closest('[data-str]');
    if (s) {
      state.strength = Number(s.dataset.str);
      document.querySelectorAll('[data-str]').forEach((x) => x.classList.toggle('on', x === s));
      paintBottle();
      return;
    }
    if (e.target.closest('#stAdd')) {
      const a = e.target.closest('#stAdd');
      if (window.CBStore) window.CBStore.add(a.dataset.slug, a.dataset.size, a.dataset.name);
      a.textContent = 'Added ✓';
      return;
    }
    if (e.target.closest('#stAgain')) {
      Object.assign(state, { step: 0, char: '', notes: [], strength: 2, name: '' });
      render();
    }
  });
  body.addEventListener('input', (e) => {
    if (e.target.id === 'stName') {
      state.name = e.target.value;
      paintBottle();
    }
  });
  body.addEventListener('keydown', (e) => {
    if (e.target.id === 'stName' && e.key === 'Enter') go(3);
  });
  next.addEventListener('click', () => canNext() && go(state.step + 1));
  back.addEventListener('click', () => go(state.step - 1));

  render();
})();
