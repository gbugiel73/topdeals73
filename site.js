(() => {
  'use strict';
  const catalogue = window.HHP_PRODUCTS || [];
  // Editorial pauses: VonHaus listing unavailable; four owner-retired accessory picks, 27 Dec 2026.
  const pausedAsins = new Map([
    ['td-vonhaus-92-piece-tool-set','B01N7HENMW'],
    ['td-stanley-5m-tape-measure','B000Y8W54C'],
    ['td-oxo-kitchen-herb-scissors','B000KILLXM'],
    ['td-scrub-daddy-damp-duster','B0B2SD9ZXW'],
    ['td-oxo-jar-opener','B09ZC55TP2']
  ]);
  const paused = catalogue.filter(p => pausedAsins.has(p.id) && p.url.includes('/dp/'+pausedAsins.get(p.id)+'?'));
  const products = catalogue.filter(p => !paused.includes(p));
  const firstPicks = ["td-snowpea-basic-shoe-dryer","td-leebein-ans8050-spin-scrubber","td-songmics-vacuum-storage-bags","td-depstech-ds300-dual-lens","td-topdon-tc004-mini","td-yicen-hinge-repair-plates","karcher-wv1"];
  const ordered = [
    ...firstPicks.map(id => products.find(p => p.id === id)).filter(Boolean),
    ...products.filter(p => !firstPicks.includes(p.id))
  ];
  const prefix = document.body.classList.contains('guide-page') ? '../../' : '';
  const esc = v => String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
  function card(p) {
    const item = document.createElement('article');
    item.className = 'product-card';
    item.id = 'product-'+p.id;
    item.dataset.category = p.category;
    item.dataset.tags = (p.tags || [p.category]).join(' ');
    const photo = p.scene && p.scene+'.webp';
    const guideUrl = p.guideSlug && /^[a-z0-9-]+$/.test(p.guideSlug) ? prefix+'guides/'+p.guideSlug+'/' : '';
    const guideWrap = content => guideUrl ? `<a href="${esc(guideUrl)}" aria-label="Open ${esc(p.name)} buying guide">${content}</a>` : content;
    const artwork = photo ? `<div class="product-art">${guideWrap(`<img src="${prefix}assets/photos/${esc(photo)}" width="720" height="480" loading="lazy" decoding="async" alt="${esc(p.alt || 'Kitchen scene')}">`)}<span class="image-tag">AI illustration</span></div>` : '';
    item.innerHTML = `${artwork}
      <div class="product-copy"><span class="product-label">${esc(p.label)}</span>
      <h3>${guideUrl?'<a href="'+esc(guideUrl)+'" style="color:inherit;text-decoration:underline;text-underline-offset:4px">'+esc(p.seoTitle||p.name)+'</a>':esc(p.seoTitle || p.name)}</h3>${p.seoTitle ? `<p><strong>${esc(p.name)}</strong></p>` : ''}<p>${esc(p.description)}</p>${p.seoContext ? `<p>${esc(p.seoContext)}</p>` : ''}
      <p class="before-buy"><strong>Check before buying</strong> ${esc(p.check)}</p>
      ${guideUrl?'<a href="'+esc(guideUrl)+'" class="text-link" style="display:inline-block;margin-bottom:12px;font-weight:700">Explore the buying guide →</a>':''}<a class="amazon-button" href="${esc(p.url)}" target="_blank" rel="sponsored nofollow noopener" aria-label="Check price on Amazon UK · Ad — ${esc(p.name)}, affiliate link, opens in a new tab">Check price on Amazon UK · Ad <span aria-hidden="true">↗</span></a></div>`;
    return item;
  }
  const guide = document.querySelector('#guide-products');
  if (guide) guide.replaceChildren(...guide.dataset.productIds.split(',').map(id=>products.find(p=>p.id===id)).filter(Boolean).map(card));
  const grid = document.querySelector('#featured-products');
  if (grid) {
    const items = ordered.map(card);
    grid.replaceChildren(...items);
    const buttons = [...document.querySelectorAll('.filter-chip')];
    const find = document.querySelector('#find');
    const clear = document.querySelector('#clear');
    const normal = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
      .replace(/[-–‑]/g,' ').replace(/(\d)\s+(mm|cm|m|ml|l)\b/g,'$1$2').trim();
    const words = ordered.map(p=>normal([p.name,p.seoTitle||'',p.seoContext||'',p.label,p.description,p.check,...(p.tags||[p.category])].join(' ')));
    let active='all';
    function filter(key) {
      active=key;
      buttons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.filter===key)));
      const terms=normal(find.value).split(/\s+/);
      let n=0;
      items.forEach((item,i)=>{
        const p=ordered[i];
        item.hidden = !(key==='all'||(p.tags||[p.category]).includes(key)) || !terms.every(t=>words[i].includes(t));
        if(!item.hidden) n++;
      });
      document.querySelector('#count').textContent=n ? n+' of '+items.length+' finds' : 'No matches. Try a different word or clear the filters.';
      clear.hidden = active==='all' && !find.value;
    }
    function sync() {
      const hashId = location.hash.slice(1);
      const notice = document.getElementById('pick-notice');
      if (notice) {
        const skipped = paused.find(p => hashId === 'product-'+p.id);
        notice.hidden = !skipped;
        if (skipped) {
          notice.textContent = skipped.name + ' is not in our current selection. Browse our other finds below.';
          find.value = ''; filter('all');
          notice.scrollIntoView({block:'start'});
          return;
        }
      }
      const target=document.getElementById(hashId);
      const button=buttons.find(b=>b===target);
      if(button || target?.classList.contains('product-card') || location.hash==='#picks' || !location.hash) {
        find.value=''; filter(button?.dataset.filter||'all');
        if(button) {
          const reveal=()=>document.querySelector('.affiliate-note').scrollIntoView({block:'start',behavior:'instant'});
          if(document.readyState==='complete')requestAnimationFrame(reveal);
          else window.addEventListener('load',()=>requestAnimationFrame(reveal),{once:true});
        }
        if(target?.classList.contains('product-card'))target.scrollIntoView({block:'start'});
      }
    }
    function setFilter(button){
      const notice = document.getElementById('pick-notice');
      if (notice) notice.hidden = true;
      filter(button.dataset.filter);
      if(location.protocol!=='file:')history.replaceState(null,'','#'+button.id);
    }
    buttons.forEach(b=>b.addEventListener('click',()=>setFilter(b)));
    find.addEventListener('input',()=>filter(active));
    clear.addEventListener('click',()=>{find.value='';setFilter(buttons[0]);find.focus()});
    window.addEventListener('hashchange',sync);
    document.querySelectorAll('a[href^="#finds-filter-"],a[href="#picks"]').forEach(a=>a.addEventListener('click',()=>{if(a.hash===location.hash)sync()}));
    filter('all');sync();
  }
  const toggle=document.querySelector('.menu-toggle'),nav=document.querySelector('#main-nav');
  function menu(show){
    toggle.setAttribute('aria-expanded',String(show));
    toggle.setAttribute('aria-label',show?'Close menu':'Open menu');
    nav.classList.toggle('open',show);
  }
  toggle.addEventListener('click',()=>menu(!nav.classList.contains('open')));
  nav.addEventListener('click',e=>{if(e.target.closest('a'))menu(false)});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&nav.classList.contains('open')){menu(false);toggle.focus()}});
  document.addEventListener('click',e=>{if(!e.target.closest('.site-header'))menu(false)});
  const form=document.querySelector('#fit');
  if(form){
    const output=form.querySelector('output');
    form.querySelector('button').disabled=false;
    form.addEventListener('input',()=>output.textContent='');
    form.addEventListener('submit',e=>{
      e.preventDefault();
      const a=Array.from(form.querySelectorAll('input'),el=>Math.round(el.valueAsNumber*10));
      const delta=a.slice(0,3).map((n,i)=>n-a[i+3]);
      const bad=['width','depth','height'].filter((_,i)=>delta[i]<=0);
      output.textContent=bad.length ? 'No clearance for '+bad.join(', ')+'. Try a smaller organiser.' :
        'Space left in cm — width '+delta[0]/10+', depth '+delta[1]/10+', height '+delta[2]/10+'. Try the cardboard test before buying.';
    });
  }
})();
