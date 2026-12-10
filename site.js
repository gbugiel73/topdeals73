(() => {
  const icons = {
    organiser: '<svg viewBox="0 0 120 120" fill="none"><rect x="19" y="34" width="82" height="57" rx="7" fill="#d4a27b"/><rect x="26" y="42" width="27" height="42" rx="4" fill="#f2e8d8"/><rect x="57" y="42" width="37" height="18" rx="4" fill="#f2e8d8"/><rect x="57" y="65" width="37" height="19" rx="4" fill="#f2e8d8"/><path d="M32 28h56" stroke="#6b8a71" stroke-width="4" stroke-linecap="round"/></svg>',
    frame: '<svg viewBox="0 0 120 120" fill="none"><rect x="27" y="20" width="66" height="78" rx="3" fill="#fffefa" stroke="#a66e54" stroke-width="7"/><path d="M35 79l17-20 12 12 10-13 16 21" stroke="#82977f" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="70" cy="43" r="7" fill="#e7bc82"/><path d="M22 104h76" stroke="#9a7d62" stroke-width="5" stroke-linecap="round"/></svg>',
    window: '<svg viewBox="0 0 120 120" fill="none"><rect x="24" y="18" width="72" height="82" rx="3" fill="#f5faf7" stroke="#748c7d" stroke-width="5"/><path d="M60 20v78M26 59h68" stroke="#748c7d" stroke-width="4"/><path d="M35 38h14M71 80h14" stroke="#bdd8df" stroke-width="6" stroke-linecap="round"/><path d="M25 106h70" stroke="#ae815f" stroke-width="5" stroke-linecap="round"/></svg>',
    squeegee: '<svg viewBox="0 0 120 120" fill="none"><path d="M44 73l18-17 16 16-19 18z" fill="#edbd61"/><rect x="54" y="79" width="12" height="32" rx="6" transform="rotate(-42 54 79)" fill="#658a77"/><path d="M30 28h59v27H30z" rx="6" fill="#e7f1f0" stroke="#6d8f88" stroke-width="4"/><path d="M38 38h43" stroke="#b9d5d4" stroke-width="4" stroke-linecap="round"/><circle cx="88" cy="88" r="5" fill="#e48169"/></svg>'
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

