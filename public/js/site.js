
/* ---------- bottle art (glass, liquid, metal) ---------- */
function bottleParts(id,c1,c2,name,shape){
  const S={square:{x:24,w:172,r:20},tall:{x:46,w:128,r:12},round:{x:20,w:180,r:90}}[shape||'square'];
  const y=118,h=300,ix=S.x+9,iw=S.w-18,ir=Math.max(5,S.r-9),lt=y+40,lb=y+h-26;
  const defs=`<defs>
    <linearGradient id="cap${id}" x1="0" x2="1"><stop offset="0" stop-color="#4a3418"/><stop offset=".14" stop-color="#9c7636"/><stop offset=".3" stop-color="#f8e7bb"/><stop offset=".4" stop-color="#d8b46e"/><stop offset=".66" stop-color="#8a6a32"/><stop offset=".86" stop-color="#cfa962"/><stop offset="1" stop-color="#3e2b12"/></linearGradient>
    <linearGradient id="act${id}" x1="0" x2="1"><stop offset="0" stop-color="#6f6f6f"/><stop offset=".35" stop-color="#f4f4f4"/><stop offset=".6" stop-color="#a9a9a9"/><stop offset="1" stop-color="#4b4b4b"/></linearGradient>
    <linearGradient id="liq${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient>
    <linearGradient id="sh${id}" x1="0" x2="1"><stop offset="0" stop-color="#000" stop-opacity=".55"/><stop offset=".2" stop-color="#000" stop-opacity="0"/><stop offset=".55" stop-color="#fff" stop-opacity=".09"/><stop offset=".82" stop-color="#000" stop-opacity=".08"/><stop offset="1" stop-color="#000" stop-opacity=".55"/></linearGradient>
    <linearGradient id="gl${id}" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity=".26"/><stop offset=".45" stop-color="#fff" stop-opacity=".05"/><stop offset="1" stop-color="#fff" stop-opacity=".2"/></linearGradient>
    <linearGradient id="hl${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".12" stop-color="#fff" stop-opacity=".9"/><stop offset=".8" stop-color="#fff" stop-opacity=".45"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
    <radialGradient id="caus${id}" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="${c1}" stop-opacity=".55"/><stop offset="1" stop-color="${c1}" stop-opacity="0"/></radialGradient>
    <clipPath id="in${id}"><rect x="${ix}" y="${y+9}" width="${iw}" height="${h-18}" rx="${ir}"/></clipPath>
  </defs>`;
  const glass=`
    <ellipse cx="110" cy="${y+h+4}" rx="${S.w/2+26}" ry="9" fill="url(#caus${id})"/>
    <ellipse cx="110" cy="${y+h+2}" rx="${S.w/2-4}" ry="5" fill="#000" opacity=".55"/>
    <rect x="${S.x}" y="${y}" width="${S.w}" height="${h}" rx="${S.r}" fill="url(#gl${id})"/>
    <g clip-path="url(#in${id})">
      <rect x="${ix}" y="${lt}" width="${iw}" height="${lb-lt}" fill="url(#liq${id})"/>
      <rect x="${ix}" y="${lt}" width="${iw}" height="${lb-lt}" fill="url(#sh${id})"/>
      <rect x="${ix}" y="${lt}" width="${iw}" height="3" fill="#fff" opacity=".4"/>
      <rect x="${ix}" y="${lt+3}" width="${iw}" height="10" fill="#fff" opacity=".08"/>
    </g>
    <line x1="110" y1="${y-6}" x2="110" y2="${lb-8}" stroke="#fff" stroke-opacity=".3" stroke-width="2.2"/>
    <rect x="${S.x}" y="${y}" width="${S.w}" height="${h}" rx="${S.r}" fill="none" stroke="#6e4f2c" stroke-opacity=".35" stroke-width="1.4"/>
    <rect x="${S.x+3.5}" y="${y+3.5}" width="${S.w-7}" height="${h-7}" rx="${Math.max(4,S.r-3)}" fill="none" stroke="#fff" stroke-opacity=".13" stroke-width="4"/>
    <rect x="${S.x+11}" y="${y+18}" width="5" height="${h-56}" rx="2.5" fill="url(#hl${id})"/>
    <rect x="${S.x+20}" y="${y+30}" width="2" height="${h-110}" rx="1" fill="#fff" opacity=".35"/>
    <rect x="${S.x+S.w-27}" y="${y+26}" width="13" height="${h-76}" rx="6.5" fill="#fff" opacity=".09"/>
    <rect x="${S.x+16}" y="${lb+8}" width="${S.w-32}" height="2" rx="1" fill="#fff" opacity=".45"/>
    <g>
      <rect x="62" y="226" width="96" height="98" fill="rgba(255,255,255,.07)" stroke="#d9bd84" stroke-opacity=".9" stroke-width=".9"/>
      <rect x="66" y="230" width="88" height="90" fill="none" stroke="#d9bd84" stroke-opacity=".45" stroke-width=".5"/>
      <text x="110" y="265" text-anchor="middle" font-family="Cormorant Garamond,serif" font-size="23" fill="#f6e9cc" letter-spacing="3">CB</text>
      <line x1="94" y1="274" x2="126" y2="274" stroke="#d9bd84" stroke-width=".6"/>
      <text x="110" y="290" text-anchor="middle" font-family="Jost,sans-serif" font-size="7.4" fill="#fff" letter-spacing="2.6">${name}</text>
      <text x="110" y="306" text-anchor="middle" font-family="Jost,sans-serif" font-size="5.4" fill="#fff" opacity=".7" letter-spacing="1.8">EAU DE PARFUM · 100 ML</text>
    </g>`;
  const collar=`<rect x="84" y="100" width="52" height="20" rx="2" fill="url(#cap${id})"/>
    <rect x="84" y="104" width="52" height="1.2" fill="#fff" opacity=".5"/><rect x="84" y="115" width="52" height="1" fill="#000" opacity=".35"/>`;
  const actuator=`<rect x="95" y="74" width="30" height="28" rx="3" fill="url(#act${id})"/>
    <rect x="95" y="74" width="30" height="4" rx="2" fill="#fff" opacity=".6"/><circle cx="121" cy="86" r="2.6" fill="#1a1a1a"/>`;
  const cap=`<rect x="70" y="8" width="80" height="94" rx="6" fill="url(#cap${id})"/>
    <rect x="70" y="8" width="80" height="6" rx="3" fill="#fff" opacity=".45"/>
    <rect x="70" y="96" width="80" height="6" rx="2" fill="#000" opacity=".3"/>
    <rect x="88" y="14" width="1" height="82" fill="#fff" opacity=".18"/><rect x="128" y="14" width="1" height="82" fill="#000" opacity=".18"/>`;
  return {defs,glass,collar,actuator,cap};
}
function bottle(id,c1,c2,name,shape){
  const b=bottleParts(id,c1,c2,name,shape);
  return `<svg viewBox="0 0 220 440" aria-hidden="true">${b.defs}${b.glass}${b.collar}${b.cap}</svg>`;
}

/* ---------- CB Perfume's real catalogue (from cbperfume.in/shop) ---------- */
const PIMG=k=>(window.PHOTO&&PHOTO[k])||k;
const PRODUCTS=(()=>{try{const el=document.getElementById('products-data');if(el)return JSON.parse(el.textContent)}catch(e){}return [
  {n:'Influence',f:'Woody',img:'',notes:['Agarwood','Labdanum','Vanilla'],d:'Deep agarwood and labdanum for confidence and unwavering determination, softened by sugar and vanilla.'},
  {n:'Power Code',f:'Woody',img:'',notes:['Saffron','Bulgarian Rose','Amber'],d:'Saffron and bergamot open onto agarwood and Bulgarian rose, warmed by tonka, amber and white musk.'},
  {n:'Edge',f:'Woody',img:'',notes:['Pink Pepper','Agarwood','Leather'],d:'Bergamot and pink pepper, a heart of davana and agarwood, finished with white amber, leather and musk.'},
  {n:'Executive Aura',f:'Oriental',img:'',notes:['Tobacco Leaf','Cocoa','Tonka Bean'],d:'Tobacco leaf and spice with vanilla, cocoa and tonka. Made for evenings, meetings and big moments.'},
  {n:'Bond No End',f:'Oriental',img:'',notes:['Pear','Jasmine','Coffee'],d:'Pear and pink pepper, a heart of vanilla, jasmine and coffee, over almond, patchouli and cedar.'},
  {n:'Suite and Scent',f:'Oriental',img:'',notes:['Grapefruit','Cardamom','Orange Blossom'],d:'Grapefruit, basil, ginger and cardamom with orange blossom, grounded by amber, tobacco and cedar.'},
  {n:'Moonlit',f:'Floral',img:'',notes:['Bergamot','Gardenia','Jasmine'],d:'Bergamot and tangerine with gardenia, magnolia, jasmine and freesia, on patchouli, musk and vanilla.'},
  {n:'Romancia',f:'Floral',img:'',notes:['Mandarin','Orange Blossom','Vanilla'],d:'Mandarin, lavender and blackcurrant, a romantic heart of orange blossom and jasmine, vanilla and cedar.'},
  {n:'Inspire',f:'Floral',img:'',notes:['Lavender','Sugar','Agarwood'],d:'The scent of confidence and achievement: lavender, a sweet touch of sugar, and a rich agarwood base.'},
  {n:'Just Me',f:'Fruity',img:'',notes:['Red Apple','Lychee','Raspberry'],d:'Red apple, lychee, blackcurrant and raspberry, softened by sugar and musk, deepened by amber and moss.'},
  {n:'Fusion',f:'Fruity',img:'',notes:['Passion Fruit','Peach','Sandalwood'],d:'Passion fruit, peach and raspberry with lily of the valley, over musk, sandalwood and vanilla.'},
  {n:'Haze',f:'Fresh',img:'',notes:['Bergamot','Lavender','Vetiver'],d:'Bergamot and pink pepper, a heart of lavender and vetiver, and a rustic base of ambroxan and cedarwood. Day or night.',isNew:1},
  {n:'Breeze Valley',f:'Fresh',img:'',notes:['Lemon','Bulgarian Rose','Praline'],d:'Bergamot and lemon, almond and coffee, a heart of Bulgarian rose and orris, on tonka, cocoa, vanilla and praline.',isNew:1},
  {n:'Lexaria',f:'Fresh',img:'',notes:['Lemon','Sage','Cinnamon'],d:'Uplifting lemon and sage, a warm heart of praline, cinnamon and tolu balsam, over patchouli, rosewood and black amber.',isNew:1},
  {n:'Art of Love',f:'Fruity',img:'',notes:['Pear','Peony','Tonka Bean'],d:'Almond, pear and lime lead to peony and sugar, then amber, vanilla, mahogany and tonka bean.'}
]})();
const PBY=n=>PRODUCTS.find(x=>x.n===n);
const inr=v=>'₹'+Number(v).toLocaleString('en-IN');
const esc=v=>String(v==null?'':v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
/* ---------- ingredients (real photos) ---------- */
const IMG=(id)=>`/img/${id}.webp`;
const ING={
  rose:{id:'photo-1707317061323-d7967684713c',n:'Bulgarian Rose',f:'Heart · Floral',d:'Velvety and deep, the classic heart of a romantic character.',in:'Power Code'},
  jasmine:{id:'photo-1778083493495-2371e531e72e',n:'Jasmine',f:'Heart · Floral',d:'Night-blooming and creamy, the scent of a Kerala evening.',in:'Moonlit · Romancia · Bond No End'},
  vanilla:{id:'photo-1682482198446-4cbf92f85a4b',n:'Vanilla',f:'Base · Gourmand',d:'Soft, warm and addictive. It makes everything linger.',in:'Influence · Romancia · Moonlit'},
  saffron:{id:'photo-1656568866961-03e9dcc0fbc6',n:'Saffron',f:'Heart · Spice',d:'Golden threads with a leathery, honeyed glow.',in:'Power Code'},
  orange:{id:'photo-1580052614034-c55d20bfee3b',n:'Bergamot',f:'Top · Citrus',d:'The bright first breath, sparkling and clean.',in:'Power Code · Edge · Moonlit'},
  oud:{id:'photo-1635351610543-752b8abe48aa',n:'Agarwood',f:'Base · Woody',d:'Rare agarwood resin, smoky, dark and unforgettable.',in:'Influence · Power Code · Edge · Inspire'},
  cinnamon:{id:'photo-1765117849007-10692cb39068',n:'Warm Spices',f:'Heart · Spice',d:'Cardamom, ginger and Malabar spice that add warmth and quiet confidence.',in:'Executive Aura · Suite and Scent'},
  lavender:{id:'photo-1611625105602-42ee06be977e',n:'Lavender',f:'Top · Aromatic',d:'Herbal and calm, a deep exhale in a bottle.',in:'Inspire · Romancia'},
  sandal:{id:'photo-1702001145743-094b0b7ead51',n:'Sandalwood',f:'Base · Woody',d:'Creamy Mysore-style wood that hugs the skin for hours.',in:'Fusion'},
  peony:{id:'photo-1511201173873-c327e63eb6c4',n:'Peony',f:'Heart · Floral',d:'Fresh, rosy and playful, like laughter in spring.',in:'Art of Love'}
};

// hero ingredient orbs
(function(){
  const spec=[['rose',13,22,16,0],['orange',80,16,11,0],['vanilla',84,64,15,0],['jasmine',9,66,12,0],['saffron',31,80,8,2],['cinnamon',67,82,9,1],['peony',58,9,7,3],['lavender',24,12,6,4]];
  document.getElementById('heroOrbs').innerHTML=spec.map(([k,x,y,s,b],i)=>`<div class="orb" data-depth="${(5-b)/5}" style="left:${x}%;top:${y}%;width:${s}vmin;height:${s}vmin;margin:-${s/2}vmin;background-image:url(${IMG(ING[k].id,360)});filter:blur(${b}px)">${b<1&&s>=11?`<label>${ING[k].n}</label>`:''}</div>`).join('');
  document.getElementById('rOrbs').innerHTML=[['lavender',8,86,10,3],['peony',92,20,12,2],['saffron',90,80,7,0],['jasmine',30,92,8,4],['orange',70,6,6,5]].map(([k,x,y,s,b])=>`<div class="orb r-orb" style="left:${x}%;top:${y}%;width:${s}vmin;height:${s}vmin;margin:-${s/2}vmin;background-image:url(${IMG(ING[k].id,300)});filter:blur(${b}px)"></div>`).join('');
})();

// rotating notes wheel
(function(){
  const keys=Object.keys(ING),n=keys.length;
  document.getElementById('spin').innerHTML=keys.map((k,i)=>{const a=(-90+i*360/n)*Math.PI/180;
    return `<div class="ing" data-i="${i}" style="left:${50+50*Math.cos(a)}%;top:${50+50*Math.sin(a)}%"><div class="ph" style="background-image:url(${IMG(ING[k].id,300)})"></div><span>${ING[k].n}</span></div>`}).join('');
})();
function setNote(i){
  const keys=Object.keys(ING),k=keys[i],x=ING[k];
  document.querySelectorAll('.ing').forEach((e,j)=>e.classList.toggle('on',j===i));
  // the perfumes made with this note, as a 3D ring; each one opens its own page
  const list=x.in.split(' · ').map(n=>PBY(n)).filter(Boolean), ring=document.getElementById('wRing'), m=list.length;
  const w=(document.querySelector('.w-pf')||{}).offsetWidth||Math.max(64,Math.min(124,Math.min(innerWidth,innerHeight)*.13));
  const R=m<3?w*1.15:Math.max(w*1.3,(w+22)/(2*Math.tan(Math.PI/m)));
  const ang=m===1?[0]:m===2?[-32,32]:list.map((_,q)=>q*360/m);
  ring.className='w-ring'+(m<3?' sway':'');
  ring.innerHTML=list.map((p,q)=>`<a class="w-pf in" href="/perfume/${encodeURIComponent(p.slug)}" style="transform:rotateY(${ang[q]}deg) translateZ(${m===1?0:R}px);animation-delay:${q*.08}s" aria-label="${esc(p.n)}: open this perfume"><span class="im" style="background-image:url('${PIMG(p.img)}')"></span><b>${esc(p.n)}</b></a>`).join('');
  document.getElementById('wFam').textContent=x.f;document.getElementById('wName').textContent=x.n;
  document.getElementById('wDesc').textContent=x.d;document.getElementById('wIn').textContent=m?`Found in ${m} perfume${m>1?'s':''} · tap to explore`:'';
}
setNote(0);

// menu photos
(function(){
  const box=document.getElementById('mPhoto');
  ['rose','jasmine','saffron','peony','vanilla','sandal'].forEach((k,i)=>box.insertAdjacentHTML('afterbegin',`<div data-k="${k}" class="${i?'':'on'}" style="background-image:url(${IMG(ING[k].id,900)})"></div>`));
  document.querySelectorAll('.menu li a').forEach(a=>{
    a.addEventListener('mouseenter',()=>{box.querySelectorAll('div').forEach(d=>d.classList.toggle('on',d.dataset.k===a.dataset.img));document.getElementById('mLabel').textContent=ING[a.dataset.img].n;});
  });
})();

/* hero product carousel */
let HERO=['Influence','Moonlit','Haze','Power Code','Romancia','Just Me','Executive Aura','Breeze Valley','Art of Love'].map(PBY).filter(Boolean);
if(HERO.length<3) HERO=PRODUCTS.slice(0,9);
const hStage=document.getElementById('heroStage');
hStage.innerHTML=HERO.map((x,i)=>`<div class="hcard" data-i="${i}" style="background-image:url('${PIMG(x.img)}')" role="img" aria-label="${x.n} perfume"></div>`).join('');
let hIdx=0;
function layoutHero(anim){
  const n=HERO.length,cards=[...hStage.children];
  cards.forEach((c,i)=>{let d=i-hIdx;if(d>n/2)d-=n;if(d<-n/2)d+=n;const a=Math.abs(d);
    const st={xPercent:d*68,yPercent:a*7,scale:a===0?1:a===1?.78:.6,rotation:d*7,zIndex:10-a,opacity:a>2?0:a===2?.75:1};
    if(window.gsap) gsap.to(c,{...st,duration:anim?1.1:0,ease:'expo.out'}); else Object.assign(c.style,{transform:`translate(${d*68}%,${a*7}%) rotate(${d*7}deg) scale(${st.scale})`,zIndex:st.zIndex,opacity:st.opacity});});
  const x=HERO[hIdx];if(!x)return;document.getElementById('hnName').textContent=x.n;document.getElementById('hnFam').textContent=x.f;
  const pr=document.getElementById('hnPrice');if(pr)pr.innerHTML=(x.o?`<s>${inr(x.o)}</s> `:'')+inr(x.p||1899);
}
layoutHero(false);
let hTimer=setInterval(()=>{hIdx=(hIdx+1)%HERO.length;layoutHero(true)},3200);
hStage.addEventListener('click',e=>{const c=e.target.closest('.hcard');if(!c)return;hIdx=+c.dataset.i;layoutHero(true);clearInterval(hTimer);hTimer=setInterval(()=>{hIdx=(hIdx+1)%HERO.length;layoutHero(true)},4200);});
const vialsEl=document.getElementById('vials');if(vialsEl)vialsEl.innerHTML = [['#7a1a14','#1a0504','BOLD'],['#cfe0dc','#4f6f6b','CALM'],['#ffc2cc','#b8405a','PLAYFUL'],['#5b3a86','#0e0718','MYSTERY']].map((c,i)=>bottle('v'+i,c[0],c[1],c[2],'tall')).join('');

/* menu open/close */
const menu=document.getElementById('menu');
function toggleMenu(open){
  open = open===undefined ? !menu.classList.contains('open') : open;
  menu.classList.toggle('open',open); document.body.classList.toggle('menu-open',open);
  if(open && window.gsap) gsap.fromTo('.menu li a',{yPercent:110},{yPercent:0,stagger:.06,duration:1,ease:'expo.out',delay:.25});
}
document.getElementById('menuBtn').addEventListener('click',()=>toggleMenu());
document.querySelectorAll('.menu a').forEach(a=>a.addEventListener('click',()=>toggleMenu(false)));
addEventListener('keydown',e=>{if(e.key==='Escape')toggleMenu(false)});

/* marquee */
const words=['Bold','✦','Calm','✦','Playful','✦','Mysterious','✦','Romantic','✦','Driven','✦'];
document.getElementById('mq').innerHTML=[...words,...words,...words].map(w=>`<span>${w}</span>`).join('');

/* characters */
const chars=[
  {p:'Power Code',t:'The <em>Bold</em>',bg:'#f5e6e0',halo:'#d9905f'},
  {p:'Moonlit',t:'The <em>Calm</em>',bg:'#e6efec',halo:'#9cc7bc'},
  {p:'Just Me',t:'The <em>Playful</em>',bg:'#fbe9ec',halo:'#f29aac'},
  {p:'Bond No End',t:'The <em>Mysterious</em>',bg:'#ece6f3',halo:'#a888d4'}
].filter(c=>PBY(c.p)).map(c=>({...c,...PBY(c.p)}));
document.getElementById('hTrack').innerHTML=chars.map((c,i)=>`
  <div class="panel" data-bg="${c.bg}">
    <div class="art"><div class="halo" style="background:${c.halo}"></div><a class="pc" href="/perfume/${c.slug}" aria-label="View ${c.n}" style="background-image:url('${PIMG(c.img)}')"></a></div>
    <div class="info">
      <div class="num">0${i+1} — Character · ${c.n}</div>
      <h3>${c.t}</h3>
      <p class="desc">${c.d}</p>
      <div class="notes">${c.notes.map(x=>`<span>${x}</span>`).join('')}</div>
      <a class="btn" href="/perfume/${c.slug}" data-hover>Shop ${c.n} →</a>
    </div>
  </div>`).join('');

/* families */
const fams=[
  {n:'Woody',k:'Family 01',bg:'linear-gradient(135deg,#ece0cf,#c9ab86)',fg:'#2a1a0e',p:'Agarwood, labdanum, leather and amber. Grounded, warm and quietly powerful.',img:(PBY('Influence')||{}).img||'',in:'Influence · Power Code · Edge'},
  {n:'Oriental',k:'Family 02',bg:'linear-gradient(135deg,#f6dfc8,#dc9f70)',fg:'#2a1205',p:'Tobacco leaf, cocoa, coffee and spice. Rich, magnetic and made for the evening.',img:(PBY('Executive Aura')||{}).img||'',in:'Executive Aura · Bond No End · Suite and Scent'},
  {n:'Floral',k:'Family 03',bg:'linear-gradient(135deg,#f0d5d2,#c98b8f)',fg:'#2a1216',p:'Gardenia, jasmine and orange blossom, soft and romantic, for days that feel like a love letter.',img:(PBY('Moonlit')||{}).img||'',in:'Moonlit · Romancia · Inspire'},
  {n:'Fresh',k:'Family 04',bg:'linear-gradient(135deg,#e3efe8,#9fc2b3)',fg:'#0e2420',p:'Bergamot, lemon, sage and lavender. Clean, bright and made for the modern day.',img:(PBY('Haze')||{}).img||'',in:'Haze · Breeze Valley · Lexaria'},
  {n:'Fruity',k:'Family 05',bg:'linear-gradient(135deg,#f6c98a,#d9603a)',fg:'#2a0f05',p:'Red apple, lychee, passion fruit and pear. Juicy, sunlit and impossible to ignore.',img:(PBY('Just Me')||{}).img||'',in:'Just Me · Fusion · Art of Love'}
];
document.getElementById('cards').innerHTML=fams.map((f,i)=>`
  <div class="card" style="background:${f.bg};color:${f.fg}">
    <div class="txt"><div class="k">${f.k}</div><h3>${f.n}</h3><div><p>${f.p}</p><p style="margin-top:10px;font-size:13px;opacity:.7">${f.in}</p><a class="btn" style="margin-top:24px;border-color:${f.fg}" href="#shop" data-hover>Shop ${f.n} →</a></div></div>
    <div class="vis"><div class="ring"></div><div class="fph" style="background-image:url('${PIMG(f.img)}')"></div></div>
  </div>`).join('');

/* shop */
const slugOf=n=>n.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const prods=PRODUCTS.map(x=>{const variants=(x.variants&&x.variants.length)?x.variants:[{size:'100 ml',price:x.p||1899,mrp:x.o||2400,inStock:true}];
  const v=variants[0],off=v.mrp&&v.mrp>v.price?Math.floor((1-v.price/v.mrp)*100):0;
  return {...x,slug:x.slug||slugOf(x.n),variants,p:v.price,o:v.mrp,b:x.isNew?'Latest creation':(off?`−${off}%`:'')};});
function renderGrid(filter){
  const list=prods.filter(x=>filter==='All'||x.f===filter);
  document.getElementById('grid').innerHTML=list.map((x,i)=>{
    const open=x.variants.find(v=>v.inStock!==false), url='/perfume/'+encodeURIComponent(x.slug||'');
    return `
  <div class="prod" data-url="${esc(url)}">
    <div class="ph" style="background-image:url('${PIMG(x.img)}')">
      <div class="cap">
        <div class="cap-l"><h4><a href="${esc(url)}">${esc(x.n)}</a></h4><div class="rate" aria-label="Rated ${x.rating||5} out of 5"><span class="st" style="--r:${(x.rating||5)/5*100}%">★★★★★</span>${x.reviews?`<i>(${x.reviews})</i>`:''}</div><div class="sub">${esc(x.f)} · ${esc((x.notes||[]).slice(0,2).join(', '))}</div></div>
        <div class="price">${inr(x.p)}${x.o?`<s>${inr(x.o)}</s>`:''}</div>
      </div>
      <button class="add" data-name="${esc(x.n)}" data-slug="${esc(x.slug)}" data-size="${esc(open?open.size:'')}" ${open?'':'disabled'}>${open?'Add to bag':'Sold out'}</button>
    </div>
  </div>`;}).join('');
  if(window.gsap) gsap.from('#grid .prod',{y:50,opacity:0,stagger:.07,duration:.9,ease:'expo.out'});
}
renderGrid('All');
document.getElementById('tabs').addEventListener('click',e=>{
  const b=e.target.closest('button'); if(!b) return;
  document.querySelectorAll('#tabs button').forEach(x=>x.classList.toggle('on',x===b)); renderGrid(b.textContent);
});
/* lab: a live mini demo of the Perfume Studio, cycling through blends */
(()=>{const d=document.getElementById('labDemo');if(!d)return;
  const B=[[['rose','saffron','oud'],'Velvet Ember',['#f0b3a6','#c0542f','#4a2a16']],[['orange','lavender','sandal'],'Morning Linen',['#fff1b8','#b9a6dc','#d8b98c']],[['jasmine','vanilla','peony'],'Silk Promise',['#fbf3e0','#f2d39b','#f1b6c4']],[['cinnamon','oud','vanilla'],'Midnight Spice',['#e8a25f','#8c4a1e','#3a2214']]];
  let k=0;const ns=d.querySelectorAll('.ld-n');
  const show=()=>{const [keys,name,c]=B[k%B.length];k++;
    keys.forEach((key,i)=>{ns[i].querySelector('i').style.backgroundImage='url('+IMG(ING[key].id)+')';ns[i].querySelector('span').textContent=ING[key].n;});
    ['ldA','ldB','ldC'].forEach((id,i)=>document.getElementById(id).setAttribute('stop-color',c[i]));
    d.querySelector('.ld-name').textContent='“'+name+'”';d.classList.remove('swap');void d.offsetWidth;d.classList.add('swap');};
  show();setInterval(()=>{if(!document.hidden)show();},3600);})();

/* delivery scene: play when it scrolls into view, reset once it is fully out of view */
(()=>{const d=document.getElementById('deliver');if(!d||!('IntersectionObserver' in window)){if(d)d.classList.add('play');return;}
  new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting&&e.intersectionRatio>.2)d.classList.add('play');else if(!e.isIntersecting)d.classList.remove('play');}),{threshold:[0,.2]}).observe(d);})();
let bag=0;
document.getElementById('grid').addEventListener('click',e=>{
  const w=e.target.closest('.wish'); if(w){if(window.CBStore)CBStore.toggleWish(w.dataset.slug,w);else w.classList.toggle('on');return;}
  const sz=e.target.closest('.sizes button'); if(sz){sz.parentNode.querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===sz));
    const pr=sz.closest('.prod').querySelector('.price');pr.innerHTML=inr(+sz.dataset.price)+(sz.dataset.mrp?`<s>${inr(+sz.dataset.mrp)}</s>`:'');return;}
  const a=e.target.closest('.add');
  if(!a){const card=e.target.closest('.prod');if(card&&card.dataset.url&&!e.target.closest('a'))location.href=card.dataset.url;return;}
  if(a.disabled) return;
  const size=a.dataset.size||'100 ml';
  const r=a.getBoundingClientRect(), t=document.getElementById('bagBtn').getBoundingClientRect();
  const d=document.createElement('div'); d.className='fly-dot'; d.style.left=(r.left+r.width/2)+'px'; d.style.top=(r.top)+'px'; document.body.appendChild(d);
  const done=()=>{d.remove();if(window.CBStore){CBStore.add(a.dataset.slug,size,a.dataset.name)}else{bag++;document.getElementById('bagCount').textContent=bag}const c=document.getElementById('bagCount');
    if(window.gsap) gsap.fromTo(c,{scale:1.8},{scale:1,duration:.5,ease:'back.out(3)'});
    const ts=document.getElementById('toast');ts.innerHTML='✦ '+a.dataset.name+' added to your bag';ts.classList.add('show');clearTimeout(ts._t);ts._t=setTimeout(()=>ts.classList.remove('show'),2200);};
  if(window.gsap) gsap.to(d,{left:t.left+t.width/2,top:t.top+t.height/2,scale:.4,duration:.8,ease:'power3.in',onComplete:done}); else done();
  a.textContent='Added ✓'; setTimeout(()=>a.textContent='Add to bag',1600);
});

/* quick-shop links: jump to shop and filter by family */
document.addEventListener('click',e=>{const a=e.target.closest('[data-fam]');if(!a)return;const f=a.dataset.fam;
  document.querySelectorAll('#tabs button').forEach(b=>b.classList.toggle('on',b.textContent===f));renderGrid(f);});

/* scenture traits */
const matches={Bold:'Oud · Black Pepper',Calm:'Iris · White Tea',Playful:'Lychee · Peony',Mysterious:'Incense · Plum',Romantic:'Rose · Vanilla',Driven:'Vetiver · Bergamot'};
document.querySelectorAll('#traits button').forEach(b=>b.addEventListener('click',()=>{
  b.classList.toggle('on');
  const on=[...document.querySelectorAll('#traits .on')].map(x=>x.textContent);
  document.getElementById('match').textContent = on.length ? 'Your accord: '+on.map(t=>matches[t]).join(' · ') : 'Pick a trait or two.';
}));

/* cursor */
const cur=document.querySelector('.cursor');
window.addEventListener('mousemove',e=>{cur.style.left=e.clientX+'px';cur.style.top=e.clientY+'px'});
document.addEventListener('mouseover',e=>{cur.classList.toggle('big',!!e.target.closest('a,button,[data-hover]'))});

/* nav hide / solid */
let lastY=0;const nav=document.querySelector('header.site');
window.addEventListener('scroll',()=>{const y=scrollY;nav.classList.toggle('solid',y>60);lastY=y},{passive:true});

/* ---------- animation ---------- */
if(window.gsap && window.ScrollTrigger){
  gsap.registerPlugin(ScrollTrigger);

  // smooth scroll
  if(window.Lenis){
    const lenis=new Lenis({lerp:.09});window.__lenis=lenis;
    lenis.on('scroll',ScrollTrigger.update);
    gsap.ticker.add(t=>lenis.raf(t*1000));gsap.ticker.lagSmoothing(0);
    document.querySelectorAll('a[href^="#"]').forEach(a=>a.addEventListener('click',e=>{const id=a.getAttribute('href');if(id.length>1){e.preventDefault();lenis.scrollTo(id)}}));
  }

  // progress
  gsap.to('.progress',{scaleX:1,ease:'none',scrollTrigger:{start:0,end:'max',scrub:true}});

  // loader + hero intro
  const intro=gsap.timeline();
  intro.from('.loader .mono span',{yPercent:110,stagger:.12,duration:.9,ease:'power4.out'})
       .to('.loader .bar i',{scaleX:1,duration:1,ease:'power2.inOut'},'<')
       .to('.loader',{yPercent:-100,duration:1.1,ease:'expo.inOut'},'+=.15')
       .from('.hero-stage',{y:120,opacity:0,duration:1.6,ease:'expo.out'},'-=.55')
       .from('.hero-now',{y:40,opacity:0,duration:1,ease:'expo.out'},'-=1')
       .from('.t-left',{xPercent:-40,opacity:0,duration:1.4,ease:'expo.out'},'<.1')
       .from('.t-right',{xPercent:40,opacity:0,duration:1.4,ease:'expo.out'},'<')
       .from('nav, .hero-meta',{opacity:0,y:20,duration:1,stagger:.1},'-=.9');

  // floating bottle idle


  // hero scroll: words part, bottle rotates & drops
  // The scroll animation is built only after the intro has shown everything, so its starting point is the
  // visible state (built earlier, it recorded the intro's hidden state and left the hero empty when
  // scrolling back to the top). The pin is created now so the page layout never jumps.
  document.querySelectorAll('#heroMark .hm-word > span').forEach(w=>{w.innerHTML=[...w.textContent].map(c=>'<span class="ch">'+c+'</span>').join('');});
  let heroTl=null;
  const heroST=ScrollTrigger.create({trigger:'.hero',start:'top top',end:'+=90%',pin:true,
    onUpdate:self=>{if(heroTl)gsap.to(heroTl,{progress:self.progress,duration:1,ease:'power3.out',overwrite:true});}});
  intro.eventCallback('onComplete',()=>{
    heroTl=gsap.timeline({paused:true})
      .to('.t-left',{xPercent:-60,opacity:0},0)
      .to('.t-right',{xPercent:60,opacity:0},0)
      .to('.hero-stage',{scale:1.15},0)
      .to('.hero-now',{opacity:0,y:30},0)
      .to('.hero .glow',{scale:2.4,opacity:.3},0)
      .to('.hero-meta',{opacity:0,y:-40},0)
      .to('.hero-stage',{y:300,opacity:0},.6)
      // CB PERFUME rises into the empty middle, one letter at a time, then the gold line and tagline
      .fromTo('#heroMark .ch',{yPercent:110,rotationX:-80,opacity:0,filter:'blur(8px)'},{yPercent:0,rotationX:0,opacity:1,filter:'blur(0px)',stagger:.045,duration:.45,ease:'power3.out'},.42)
      .fromTo('#heroMark .hm-word',{letterSpacing:'.3em'},{letterSpacing:'.04em',duration:.7,ease:'power2.out'},.42)
      .to('#heroMark .hm-line',{scaleX:1,duration:.35},.85)
      .fromTo('#heroMark .hm-tag',{opacity:0,y:14},{opacity:1,y:0,duration:.3},.95);
    heroTl.progress(heroST.progress);
  });

  // marquee
  gsap.to('#mq',{xPercent:-33.33,ease:'none',duration:30,repeat:-1});
  gsap.to('.marquee',{skewX:-4,scrollTrigger:{trigger:'.marquee',scrub:true}});

  // manifesto word reveal
  const m=document.getElementById('manifesto');
  m.innerHTML=m.innerHTML.replace(/(<em>.*?<\/em>)|([^\s<]+)/g,(x)=>`<span class="w">${x}</span>`);
  gsap.to('#manifesto .w',{opacity:1,stagger:.1,ease:'none',scrollTrigger:{trigger:'.manifesto',start:'top 70%',end:'bottom 70%',scrub:true}});

// ---------- ritual: real photos + mist from the nozzle onto the wrist ----------
  const steps=[...document.querySelectorAll('.r-steps li')];
  const chip=document.getElementById('fchip');
  const chipTxt=['One gentle puff','It settles on the skin','Close your eyes and smell','And there you are']
  gsap.set('.ntag',{x:40});
  const rt=gsap.timeline({defaults:{ease:'none'},scrollTrigger:{trigger:'.ritual',start:'top top',end:'+=340%',pin:true,scrub:1,
    onUpdate:s=>{const p=s.progress;const i=p<.3?0:p<.46?1:p<.72?2:3;steps.forEach((l,j)=>l.classList.toggle('on',j===i));
      if(chip.dataset.i!=i){chip.dataset.i=i;gsap.fromTo(chip,{opacity:0,y:8},{opacity:1,y:0,duration:.4});chip.textContent=chipTxt[i];}}}});
  rt.to({},{duration:1},0)
    .fromTo('.frame .p1',{scale:1.1},{scale:1,duration:.46},0)
    .to('.frame .p2',{opacity:1,duration:.06},.46).fromTo('.frame .p2',{scale:1.14},{scale:1,duration:.3},.46)
    .to('.frame .p3',{opacity:1,duration:.06},.72).fromTo('.frame .p3',{scale:1.14},{scale:1.02,duration:.28},.72)
    .to('.ntag',{opacity:1,x:0,stagger:.05,duration:.06},.5)
    .to('.ntag',{opacity:0,x:-20,duration:.05},.7)
    .to('.r-final',{opacity:1,y:-10,duration:.08},.8)
    .to('.r-orb',{yPercent:-80,duration:1},0);
  gsap.from('.frame',{scale:.86,opacity:.3,ease:'none',scrollTrigger:{trigger:'.ritual',start:'top bottom',end:'top top',scrub:true}});

  // canvas: coordinates are in the spray photo's own pixels (1000 x 1460)
  const cv=document.getElementById('mist'),cx=cv.getContext('2d');
  let rnd=(()=>{let a=11;return()=>{a=(a*16807)%2147483647;return a/2147483647}})();
  const gauss=()=>{let u=0,v=0;while(!u)u=rnd();while(!v)v=rnd();return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v)};
  const NZ={x:500,y:590};                                  // nozzle of the atomizer in the photo
  const land=x=>(x>30&&x<430)?938+Math.abs(x-250)*.07:1e9;  // top of the wrist / fist
  const P=[];for(let i=0;i<1100;i++){const big=i<70,a=(20+gauss()*7)*Math.PI/180,sp=big?260+rnd()*420:380+rnd()*620;
    P.push({te:rnd()*.24,vx:-Math.cos(a)*sp,vy:Math.sin(a)*sp,k:big?3:2.3+rnd()*.5,g:big?40:120+rnd()*70,r:big?26+rnd()*44:1.1+rnd()*2.6,big,ph:rnd()*6.283,al:big?.12+rnd()*.12:.5+rnd()*.45});}
  const AR=[];for(let i=0;i<170;i++)AR.push({x:220+rnd()*560,sp:70+rnd()*110,off:rnd()*1600,amp:15+rnd()*55,ph:rnd()*6.28,r:1+rnd()*2.6});
  const SP=[];for(let i=0;i<30;i++)SP.push({x:120+rnd()*760,y:180+rnd()*1000,ph:rnd()*6.28,s:5+rnd()*12,w:1.5+rnd()*2});
  const sprite=document.createElement('canvas');sprite.width=sprite.height=64;{const g=sprite.getContext('2d'),rg=g.createRadialGradient(32,32,0,32,32,32);rg.addColorStop(0,'rgba(236,206,150,.95)');rg.addColorStop(.45,'rgba(240,214,165,.4)');rg.addColorStop(1,'rgba(240,214,165,0)');g.fillStyle=rg;g.fillRect(0,0,64,64);}
  const env=(p,a,b,c,d)=>p<a||p>d?0:p<b?(p-a)/(b-a):p>c?(d-p)/(d-c):1;
  function size(){const r=cv.getBoundingClientRect(),d=Math.min(2,devicePixelRatio||1);cv.width=Math.max(1,r.width*d);cv.height=Math.max(1,r.height*d);}
  size();addEventListener('resize',size);
  let visible=true;new IntersectionObserver(e=>visible=e[0].isIntersecting).observe(cv);
  function draw(now){
    requestAnimationFrame(draw); if(!visible) return;
    const p=rt.progress(),sc=cv.width/1000,t=now/1000;
    cx.setTransform(1,0,0,1,0,0);cx.clearRect(0,0,cv.width,cv.height);cx.setTransform(sc,0,0,sc,0,0);
    // 1) spray + settle (photo 1)
    const T=(p-.09)*8.5;
    if(T>0&&p<.5){
      const fade=env(p,0,.0001,.38,.48);
      if(T<.3){cx.globalCompositeOperation='source-over';cx.globalAlpha=(1-T/.3);cx.drawImage(sprite,NZ.x-80,NZ.y-80,160,160);}
      cx.globalCompositeOperation='source-over';
      for(const q of P){const tau=T-q.te;if(tau<=0)continue;
        const e=(1-Math.exp(-q.k*tau))/q.k;
        let x=NZ.x+q.vx*e+Math.sin(t*1.3+q.ph)*5*Math.min(tau,1.5);
        let y=NZ.y+q.vy*e+q.g*tau*tau*.5+Math.cos(t*1.1+q.ph)*4*Math.min(tau,1.5);
        let a=q.al;
        if(q.big){a*=Math.min(1,tau*6)*Math.max(0,1-tau/2.4)*fade;const rr=q.r*(1+tau*1.4);if(a<=0)continue;cx.globalAlpha=a;cx.drawImage(sprite,x-rr,y-rr,rr*2,rr*2);continue;}
        const L=land(x);let stuck=false;
        if(y>=L){y=L+(q.ph%1)*30+Math.abs(x-250)*.04;stuck=true;}
        else if(tau>2.3) a*=Math.max(0,1-(tau-2.3)*1.6);
        a*=Math.min(1,tau*10)*fade; if(a<=.01)continue;
        if(stuck) a*=.6+.4*Math.sin(t*3+q.ph*3);
        cx.globalAlpha=Math.min(1,a);cx.fillStyle=stuck?'#e9bf6e':(q.ph>3.1?'#fff7e8':'#e6c88e');
        cx.beginPath();cx.arc(x,y,q.r,0,6.283);cx.fill();}
      const gw=env(p,.3,.38,.42,.48);
      if(gw>0){const g=cx.createRadialGradient(250,930,0,250,930,170);g.addColorStop(0,'rgba(255,220,150,.55)');g.addColorStop(1,'rgba(255,220,150,0)');cx.globalAlpha=gw;cx.fillStyle=g;cx.fillRect(60,740,380,380);}
    }
    // 2) aroma rising (photo 2)
    const ea=Math.max(env(p,.46,.52,.7,.76),env(p,.72,.78,1,1.01)*.45);
    if(ea>0){cx.globalCompositeOperation='lighter';
      for(const q of AR){const y=1520-((t*q.sp+q.off)%1700);const x=q.x+Math.sin(y/140+q.ph+t*.6)*q.amp;
        const a=ea*.75*Math.min(1,(1520-y)/300)*Math.min(1,(y+60)/400);if(a<=0)continue;
        cx.globalAlpha=a;cx.fillStyle='#f3d38f';cx.beginPath();cx.arc(x,y,q.r,0,6.283);cx.fill();}}
    // 3) sparkles (photo 3)
    const es=env(p,.74,.82,1,1.01);
    if(es>0){cx.globalCompositeOperation='lighter';cx.strokeStyle='#ffeec2';
      for(const q of SP){const tw=Math.pow(Math.max(0,Math.sin(t*1.8+q.ph)),3);const a=es*tw;if(a<.02)continue;
        cx.globalAlpha=a;cx.lineWidth=q.w;cx.beginPath();cx.moveTo(q.x-q.s,q.y);cx.lineTo(q.x+q.s,q.y);cx.moveTo(q.x,q.y-q.s);cx.lineTo(q.x,q.y+q.s);cx.stroke();
        cx.drawImage(sprite,q.x-q.s,q.y-q.s,q.s*2,q.s*2);}}
    cx.globalAlpha=1;cx.globalCompositeOperation='source-over';
  }
  requestAnimationFrame(draw);

  // notes wheel: scroll turns it, one note per step
  const nIng=Object.keys(ING).length, step=360/nIng; let curNote=0;
  const wst=gsap.timeline({scrollTrigger:{trigger:'.notes-sec',start:'top top',end:'+=260%',pin:true,scrub:1,snap:{snapTo:1/(nIng-1),duration:.5,ease:'power2.inOut'}}})
    .to('#spin',{rotation:-step*(nIng-1),ease:'none',duration:1,onUpdate(){
      const r=gsap.getProperty('#spin','rotation');gsap.set('.ing',{rotation:-r});
      const i=Math.max(0,Math.min(nIng-1,Math.round(-r/step)));if(i!==curNote){curNote=i;setNote(i);gsap.fromTo('.w-center',{opacity:.3,scale:.96},{opacity:1,scale:1,duration:.5});}}});
  document.getElementById('spin').addEventListener('click',e=>{const it=e.target.closest('.ing');if(!it)return;
    const st=wst.scrollTrigger,y=st.start+(+it.dataset.i/(nIng-1))*(st.end-st.start);window.__lenis?window.__lenis.scrollTo(y):scrollTo({top:y,behavior:'smooth'});});
  // lab: the camera slowly moves in towards the bottle while you scroll; the title arrives word by word
  gsap.fromTo('.lab-frame',{scale:1.02},{scale:1.16,ease:'none',transformOrigin:'50% 48%',scrollTrigger:{trigger:'.lab',start:'top bottom',end:'bottom top',scrub:true}});
  const labTitle=document.getElementById('labTitle');
  if(labTitle){
    labTitle.querySelectorAll('em').forEach(em=>{em.innerHTML=em.textContent.split(' ').map(w=>'<span class="w">'+w+'</span>').join(' ');});
    [...labTitle.childNodes].forEach(n=>{if(n.nodeType===3&&n.textContent.trim()){const f=document.createElement('span');f.innerHTML=n.textContent.split(/(\s+)/).map(w=>w.trim()?'<span class="w">'+w+'</span>':w).join('');n.replaceWith(...f.childNodes);}});
    gsap.from('#labTitle .w',{yPercent:60,opacity:0,stagger:.08,duration:1,ease:'expo.out',scrollTrigger:{trigger:'.lab',start:'top 45%',toggleActions:'play none none reverse'}});
    gsap.from('.lab-copy .eyebrow, .lab-btn',{y:24,opacity:0,stagger:.5,duration:.9,ease:'expo.out',scrollTrigger:{trigger:'.lab',start:'top 45%',toggleActions:'play none none reverse'}});
  }
  gsap.from('.notes-head > *',{y:40,opacity:0,stagger:.1,duration:1,ease:'expo.out',scrollTrigger:{trigger:'.notes-sec',start:'top 60%'}});

  // hero orbs: drift, mouse parallax, scroll scatter
  gsap.utils.toArray('#heroOrbs .orb').forEach((o,i)=>{
    gsap.to(o,{y:'+=18',x:'+=8',duration:3+i*.4,yoyo:true,repeat:-1,ease:'sine.inOut'});
    gsap.from(o,{scale:0,opacity:0,duration:1.4,delay:2.2+i*.08,ease:'back.out(1.6)'});
    const d=+o.dataset.depth;gsap.to(o,{yPercent:-120*d-40,ease:'none',scrollTrigger:{trigger:'.hero',start:'top top',end:'bottom top',scrub:true}});
  });
  const orbBox=document.getElementById('heroOrbs');
  addEventListener('mousemove',e=>{const dx=e.clientX/innerWidth-.5,dy=e.clientY/innerHeight-.5;gsap.to(orbBox,{x:dx*-40,y:dy*-30,duration:1.2,ease:'power3.out'});});

  // drifting real rose petals
  const pBox=document.getElementById('petals');
  const petalImgs=['photo-1585768750637-ada36319a484','photo-1514705317873-a581bea1dfc7','photo-1762328872690-83c41dd9cae1'];
  const nPet=innerWidth<700?7:12;
  for(let i=0;i<nPet;i++){
    const el=document.createElement('div');el.className='petal';const w=14+Math.random()*26,far=Math.random()<.35;
    el.style.cssText+=`width:${w}px;height:${w*1.4}px;background-image:linear-gradient(160deg,rgba(255,255,255,.28),transparent 45%,rgba(0,0,0,.35)),url(${IMG(petalImgs[i%3],300)});background-position:${Math.random()*100}% ${Math.random()*100}%;opacity:${far?.55:.92};filter:${far?'blur(2px)':'none'}`;
    pBox.appendChild(el);
    const fall=()=>{gsap.set(el,{x:Math.random()*innerWidth,y:-80,rotation:Math.random()*360});
      gsap.to(el,{y:innerHeight+100,x:'+='+(Math.random()*300-150),rotation:'+='+(Math.random()*360-180),duration:14+Math.random()*16,ease:'none',onComplete:fall});};
    gsap.delayedCall(Math.random()*14,fall);
    gsap.to(el,{rotationX:'+=180',rotationY:'+=120',duration:3+Math.random()*3,repeat:-1,yoyo:true,ease:'sine.inOut'});
  }

  // horizontal characters  // horizontal characters
  const track=document.getElementById('hTrack');
  const panels=gsap.utils.toArray('.panel');
  const sec=document.querySelector('.characters');
  sec.style.backgroundColor=panels[0].dataset.bg;
  const hTween=gsap.to(track,{x:()=>-(panels.length-1)*innerWidth,ease:'none',
    scrollTrigger:{trigger:sec,start:'top top',end:()=>'+='+(panels.length-1)*innerWidth,pin:true,scrub:1,invalidateOnRefresh:true,
      onUpdate:s=>{const i=Math.min(panels.length-1,Math.round(s.progress*(panels.length-1)));
        document.getElementById('cNum').textContent='0'+(i+1);sec.style.backgroundColor=panels[i].dataset.bg;}}});
  panels.forEach(p=>{
    gsap.from(p.querySelector('.pc'),{rotate:-14,yPercent:20,opacity:0,ease:'none',scrollTrigger:{trigger:p,containerAnimation:hTween,start:'left 85%',end:'left 25%',scrub:true}});
    p.querySelectorAll('.info > *').forEach((el,k)=>gsap.fromTo(el,{x:120,opacity:0},{x:0,opacity:1,ease:'none',scrollTrigger:{trigger:p,containerAnimation:hTween,start:'left '+(80-k*4)+'%',end:'left '+(36-k*4)+'%',scrub:true}}));
  });

  // families intro
  gsap.from('.families h2, .families .intro p',{y:80,opacity:0,stagger:.15,duration:1.2,ease:'expo.out',scrollTrigger:{trigger:'.families',start:'top 75%'}});
  // stacked cards scale down as next arrives
  const cards=gsap.utils.toArray('.card');
  cards.forEach((c,i)=>{
    gsap.from(c.querySelector('.fph'),{y:100,rotate:10,opacity:0,duration:1.4,ease:'expo.out',scrollTrigger:{trigger:c,start:'top 70%'}});
    gsap.to(c.querySelector('.ring'),{rotate:360,scale:1.15,ease:'none',scrollTrigger:{trigger:c,start:'top bottom',end:'bottom top',scrub:true}});
    if(i<cards.length-1){
      gsap.fromTo(c,{scale:1,filter:'brightness(1)'},{scale:.93,filter:'brightness(.93)',ease:'none',immediateRender:false,scrollTrigger:{trigger:cards[i+1],start:'top bottom',end:'top 12%',scrub:true}});
    }
  });

  // scenture orbits
  gsap.utils.toArray('.orbit .o').forEach((o,i)=>gsap.to(o,{rotate:i%2?-360:360,duration:30+i*14,repeat:-1,ease:'none'}));
  gsap.from('.scenture .inner > *',{y:60,opacity:0,stagger:.12,duration:1.2,ease:'expo.out',scrollTrigger:{trigger:'.scenture',start:'top 60%'}});
  gsap.from('.orbit',{scale:.4,opacity:0,ease:'none',scrollTrigger:{trigger:'.scenture',start:'top bottom',end:'center center',scrub:true}});

  // counters
  document.querySelectorAll('.cnt').forEach(el=>{
    const o={v:0};gsap.to(o,{v:+el.dataset.to,duration:2,ease:'power3.out',onUpdate:()=>el.textContent=Math.round(o.v),scrollTrigger:{trigger:el,start:'top 85%'}});
  });
  gsap.from('.benefit',{y:60,opacity:0,stagger:.12,duration:1.1,ease:'expo.out',scrollTrigger:{trigger:'.benefits',start:'top 80%'}});

  // quotes
  gsap.utils.toArray('.quote').forEach((q,i)=>{
    gsap.from(q,{xPercent:i%2?20:-20,opacity:0,ease:'none',scrollTrigger:{trigger:q,start:'top 95%',end:'top 50%',scrub:true}});
  });

  // footer
  gsap.from('.f-huge',{yPercent:60,opacity:0,ease:'none',scrollTrigger:{trigger:'.f-huge',start:'top bottom',end:'bottom 90%',scrub:true}});

  window.addEventListener('load',()=>ScrollTrigger.refresh());

  // ---- extra polish animations (each isolated so one failure never breaks the page) ----
  const safe=f=>{try{f()}catch(e){console.warn('anim skipped',e)}};
  safe(()=>{ // headings rise out of a mask
    gsap.utils.toArray('.shop-head h2, .r-head h2, .characters .head h2, .o-txt h3').forEach(h=>{
      gsap.fromTo(h,{clipPath:'inset(-10% -5% 100% -5%)',y:50},{clipPath:'inset(-10% -5% -30% -5%)',y:0,duration:1.3,ease:'expo.out',scrollTrigger:{trigger:h,start:'top 88%'}});});
  });
  safe(()=>{ // offer photo wipes open, vials rise
    gsap.fromTo('.o-ph',{clipPath:'inset(100% 0% 0% 0%)'},{clipPath:'inset(0% 0% 0% 0%)',duration:1.4,ease:'expo.inOut',scrollTrigger:{trigger:'.offer',start:'top 75%'}});
    gsap.from('#vials svg',{y:80,opacity:0,stagger:.1,duration:1.2,ease:'back.out(1.5)',scrollTrigger:{trigger:'.offer',start:'top 65%'}});
    gsap.from('.trust div',{y:40,opacity:0,stagger:.08,duration:1,ease:'expo.out',scrollTrigger:{trigger:'.trust',start:'top 90%'}});
  });
  safe(()=>{ // 3D tilt on product photos
    if(matchMedia('(pointer:fine)').matches){
      document.getElementById('grid').addEventListener('mousemove',e=>{const ph=e.target.closest('.ph');if(!ph)return;const r=ph.getBoundingClientRect();
        gsap.to(ph,{rotationY:((e.clientX-r.left)/r.width-.5)*10,rotationX:-((e.clientY-r.top)/r.height-.5)*10,transformPerspective:900,duration:.6,ease:'power3.out'});});
      document.getElementById('grid').addEventListener('mouseout',e=>{const ph=e.target.closest('.ph');if(ph&&!ph.contains(e.relatedTarget))gsap.to(ph,{rotationX:0,rotationY:0,duration:.8,ease:'power3.out'});});
    }
  });
  safe(()=>{ // magnetic buttons
    if(!matchMedia('(pointer:fine)').matches) return;
    document.querySelectorAll('.btn,.nav-cta,.menu-btn').forEach(b=>{
      b.addEventListener('mousemove',e=>{const r=b.getBoundingClientRect();gsap.to(b,{x:(e.clientX-r.left-r.width/2)*.25,y:(e.clientY-r.top-r.height/2)*.3,duration:.4,ease:'power3.out'});});
      b.addEventListener('mouseleave',()=>gsap.to(b,{x:0,y:0,duration:.7,ease:'elastic.out(1,.4)'}));});
  });
  safe(()=>{ // benefit + voices gentle float
    gsap.utils.toArray('.quote blockquote').forEach(q=>gsap.fromTo(q,{letterSpacing:'.04em'},{letterSpacing:'0em',ease:'none',scrollTrigger:{trigger:q,start:'top bottom',end:'center center',scrub:true}}));
  });
}else{
  document.documentElement.classList.add('no-anim');
}
