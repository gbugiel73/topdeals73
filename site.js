(() => {
  const icons = {
    organiser: '<svg viewBox="0 0 120 120" fill="none"><rect x="19" y="34" width="82" height="57" rx="7" fill="#d4a27b"/><rect x="26" y="42" width="27" height="42" rx="4" fill="#f2e8d8"/><rect x="57" y="42" width="37" height="18" rx="4" fill="#f2e8d8"/><rect x="57" y="65" width="37" height="19" rx="4" fill="#f2e8d8"/><path d="M32 28h56" stroke="#6b8a71" stroke-width="4" stroke-linecap="round"/></svg>',
    frame: '<svg viewBox="0 0 120 120" fill="none"><rect x="27" y="20" width="66" height="78" rx="3" fill="#fffefa" stroke="#a66e54" stroke-width="7"/><path d="M35 79l17-20 12 12 10-13 16 21" stroke="#82977f" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="70" cy="43" r="7" fill="#e7bc82"/><path d="M22 104h76" stroke="#9a7d62" stroke-width="5" stroke-linecap="round"/></svg>',
    window: '<svg viewBox="0 0 120 120" fill="none"><rect x="24" y="18" width="72" height="82" rx="3" fill="#f5faf7" stroke="#748c7d" stroke-width="5"/><path d="M60 20v78M26 59h68" stroke="#748c7d" stroke-width="4"/><path d="M35 38h14M71 80h14" stroke="#bdd8df" stroke-width="6" stroke-linecap="round"/><path d="M25 106h70" stroke="#ae815f" stroke-width="5" stroke-linecap="round"/></svg>',
    squeegee: '<svg viewBox="0 0 120 120" fill="none"><path d="M44 73l18-17 16 16-19 18z" fill="#edbd61"/><rect x="54" y="79" width="12" height="32" rx="6" transform="rotate(-42 54 79)" fill="#658a77"/><path d="M30 28h59v27H30z" rx="6" fill="#e7f1f0" stroke="#6d8f88" stroke-width="4"/><path d="M38 38h43" stroke="#b9d5d4" stroke-width="4" stroke-linecap="round"/><circle cx="88" cy="88" r="5" fill="#e48169"/></svg>',
    scissors: '<svg viewBox="0 0 120 120" fill="none"><circle cx="31" cy="83" r="15" fill="#f2e8d8" stroke="#6b8a71" stroke-width="6"/><circle cx="58" cy="91" r="13" fill="#f2e8d8" stroke="#d27c68" stroke-width="6"/><path d="M42 72L88 28M67 78L89 45M43 76L91 91" stroke="#596c60" stroke-width="7" stroke-linecap="round"/><circle cx="59" cy="60" r="5" fill="#d4a27b"/></svg>',
    'pet-brush': '<svg viewBox="0 0 120 120" fill="none"><rect x="26" y="25" width="68" height="48" rx="16" fill="#f2e8d8" stroke="#6b8a71" stroke-width="5"/><path d="M39 43h42M42 53h36M46 63h28" stroke="#d27c68" stroke-width="5" stroke-linecap="round"/><path d="M59 73v35" stroke="#a66e54" stroke-width="12" stroke-linecap="round"/><path d="M44 107h30" stroke="#a66e54" stroke-width="6" stroke-linecap="round"/></svg>',
    'tape-measure': '<svg viewBox="0 0 120 120" fill="none"><rect x="25" y="30" width="70" height="62" rx="18" fill="#e7bc82" stroke="#a66e54" stroke-width="5"/><circle cx="60" cy="60" r="19" fill="#fffefa" stroke="#748c7d" stroke-width="5"/><path d="M60 42v18l15 10M29 45H15M29 58H15M29 71H15" stroke="#748c7d" stroke-width="4" stroke-linecap="round"/><path d="M77 91h22" stroke="#a66e54" stroke-width="7" stroke-linecap="round"/></svg>',
    'dish-wand': '<svg viewBox="0 0 120 120" fill="none"><rect x="31" y="22" width="58" height="35" rx="12" fill="#e7bc82" stroke="#a66e54" stroke-width="5"/><path d="M41 34h38M41 44h38" stroke="#fffefa" stroke-width="4" stroke-linecap="round"/><path d="M60 58v48" stroke="#6b8a71" stroke-width="12" stroke-linecap="round"/><path d="M48 106h24" stroke="#596c60" stroke-width="5" stroke-linecap="round"/></svg>',
    'lid-holders': '<svg viewBox="0 0 120 120" fill="none"><path d="M23 50a20 20 0 0 1 40 0v28H23zM57 50a20 20 0 0 1 40 0v28H57zM40 78a20 20 0 0 1 40 0v20H40z" fill="#f2e8d8" stroke="#6b8a71" stroke-width="5"/><path d="M29 91h63" stroke="#a66e54" stroke-width="5" stroke-linecap="round"/></svg>',
    'tin-opener': '<svg viewBox="0 0 120 120" fill="none"><path d="M31 37h45v58H31z" rx="8" fill="#e7f1f0" stroke="#748c7d" stroke-width="5"/><path d="M34 52h39M41 30h27" stroke="#748c7d" stroke-width="5" stroke-linecap="round"/><circle cx="87" cy="45" r="12" fill="#e7bc82" stroke="#a66e54" stroke-width="5"/><path d="M80 56L62 79" stroke="#a66e54" stroke-width="8" stroke-linecap="round"/><circle cx="60" cy="80" r="8" fill="#d27c68"/></svg>',
    'tool-kit': '<svg viewBox="0 0 120 120" fill="none"><rect x="22" y="43" width="76" height="55" rx="8" fill="#d27c68" stroke="#a66e54" stroke-width="5"/><path d="M43 43V31h34v12M23 60h74M53 58h14v14H53z" stroke="#fffefa" stroke-width="5" stroke-linejoin="round"/></svg>',
    'jar-opener': '<svg viewBox="0 0 120 120" fill="none"><path d="M43 27h34v12H43zM37 43h46v52H37z" fill="#f2e8d8" stroke="#748c7d" stroke-width="5"/><path d="M43 57h34M43 68h34M43 79h34" stroke="#a66e54" stroke-width="4" stroke-linecap="round"/><path d="M28 38h64" stroke="#d27c68" stroke-width="7" stroke-linecap="round"/></svg>',
    'microfibre-pad': '<svg viewBox="0 0 120 120" fill="none"><rect x="25" y="25" width="70" height="70" rx="13" fill="#e7f1f0" stroke="#748c7d" stroke-width="5"/><path d="M39 39h42M39 52h42M39 65h42M39 78h42" stroke="#bdd8df" stroke-width="5" stroke-linecap="round"/><path d="M48 26v68M67 26v68" stroke="#fffefa" stroke-width="3"/></svg>',
    'under-sink-caddy': '<svg viewBox="0 0 120 120" fill="none"><path d="M21 43h78M26 48v50M94 48v50M24 98h72" stroke="#748c7d" stroke-width="6" stroke-linecap="round"/><path d="M37 25h20v56H37zM66 32h19v49H66z" fill="#e7f1f0" stroke="#6b8a71" stroke-width="4"/><path d="M41 33h12M70 41h11" stroke="#d27c68" stroke-width="4" stroke-linecap="round"/></svg>',
    dustpan: '<svg viewBox="0 0 120 120" fill="none"><path d="M23 73h59l-8 25H33z" fill="#d4a27b" stroke="#a66e54" stroke-width="5" stroke-linejoin="round"/><path d="M51 73L76 34" stroke="#6b8a71" stroke-width="9" stroke-linecap="round"/><path d="M29 102h55M81 32h23" stroke="#748c7d" stroke-width="5" stroke-linecap="round"/><path d="M92 33l9-12" stroke="#748c7d" stroke-width="4" stroke-linecap="round"/></svg>',
    'damp-duster': '<svg viewBox="0 0 120 120" fill="none"><rect x="28" y="24" width="64" height="31" rx="10" fill="#bdd8df" stroke="#748c7d" stroke-width="5"/><path d="M42 33v13M55 33v13M68 33v13M81 33v13" stroke="#fffefa" stroke-width="4" stroke-linecap="round"/><path d="M60 56v49" stroke="#a66e54" stroke-width="10" stroke-linecap="round"/><path d="M47 105h26" stroke="#a66e54" stroke-width="5" stroke-linecap="round"/></svg>',
    'spice-rack': '<svg viewBox="0 0 120 120" fill="none"><path d="M22 47h76M22 91h76" stroke="#a66e54" stroke-width="6" stroke-linecap="round"/><path d="M31 26h18v21H31zM54 19h18v28H54zM77 29h15v18H77zM31 61h18v30H31zM54 56h18v35H54zM77 65h15v26H77z" fill="#f2e8d8" stroke="#748c7d" stroke-width="4"/><circle cx="40" cy="34" r="3" fill="#d27c68"/><circle cx="63" cy="28" r="3" fill="#d4a27b"/><circle cx="84" cy="37" r="3" fill="#6b8a71"/></svg>'
  };
  const grid = document.querySelector('#product-grid');
  let filters = [...document.querySelectorAll('[data-filter]')];
  const categoryNames = {organising:'Organising',walls:'Walls & hanging',draughts:'Draughts',cleaning:'Cleaning',kitchen:'Kitchen & prep',tools:'Tools & DIY'};

  // Add category filters only when the first product in that category is live.
  const present = new Set(filters.map(button => button.dataset.filter));
  [...new Set(window.HHP_PRODUCTS.map(product => product.category))].forEach(category => {
    if (present.has(category) || !categoryNames[category]) return;
    const button = document.createElement('button');
    button.className = 'filter-chip'; button.type = 'button'; button.dataset.filter = category;
    button.setAttribute('aria-pressed', 'false'); button.textContent = categoryNames[category];
    document.querySelector('.filters').appendChild(button);
  });
  filters = [...document.querySelectorAll('[data-filter]')];

  function render(filter = 'all') {
    const products = window.HHP_PRODUCTS.filter(p => filter === 'all' || p.category === filter);
    grid.innerHTML = products.map(p => `
      <article class="product-card" id="${p.id}">
        <div class="product-art ${p.category}"><span class="art-label">${p.label}</span>${icons[p.art] || icons.organiser}<span class="art-credit">Illustration, not a product photo</span></div>
        <div class="card-body">
          <span class="card-category">${categoryNames[p.category] || 'Home & DIY'}</span>
          <h3>${p.name}</h3>
          <p class="card-desc">${p.description}</p>
          <p class="check-note"><b>Before you buy:</b> ${p.check}</p>
          <a class="card-cta" href="${p.url}" target="_blank" rel="sponsored nofollow noopener" aria-label="View ${p.name} on Amazon UK (opens in a new tab)">View on Amazon UK</a>
        </div>
      </article>`).join('');
  }
  filters.forEach(button => button.addEventListener('click', () => {
    filters.forEach(item => { const active = item === button; item.classList.toggle('is-active', active); item.setAttribute('aria-pressed', String(active)); });
    render(button.dataset.filter);
  }));
  const menuButton = document.querySelector('.menu-toggle');
  const nav = document.querySelector('#primary-nav');
  menuButton.addEventListener('click', () => {
    const open = menuButton.getAttribute('aria-expanded') !== 'true';
    menuButton.setAttribute('aria-expanded', String(open));
    menuButton.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    nav.classList.toggle('is-open', open);
  });
  nav.querySelectorAll('a').forEach(link => link.addEventListener('click', () => {
    nav.classList.remove('is-open'); menuButton.setAttribute('aria-expanded', 'false'); menuButton.setAttribute('aria-label', 'Open menu');
  }));
  document.querySelector('#year').textContent = new Date().getFullYear();
  render();
})();


