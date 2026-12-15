(() => {
  "use strict";
  const products = Array.isArray(window.HHP_PRODUCTS) ? window.HHP_PRODUCTS : [];
  const artByCategory = {
    organising: "step-04-organised-drawer.jpg",
    walls: "step-03-compare-organisers.jpg",
    draughts: "hero-kitchen-960.jpg",
    cleaning: "step-01-sort-kitchen.jpg",
    kitchen: "step-03-compare-organisers.jpg",
    tools: "step-02-measure-drawer.jpg"
  };
  const rootPrefix = document.body.classList.contains("guide-page") ? "../../" : "";
  const esc = value => String(value ?? "").replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
  const card = product => {
    const article = document.createElement("article");
    article.className = "product-card";
    article.id = "product-" + product.id;
    article.dataset.category = product.category;
    const imagePath = rootPrefix + "assets/photos/" + (artByCategory[product.category] || "hero-kitchen-960.jpg");
    article.innerHTML =
      '<div class="product-art"><img loading="lazy" src="' + esc(imagePath) + '" alt="' + esc("AI-generated editorial illustration; not a photograph of " + product.name) + '"><span class="image-tag">Illustrative scene · not the product</span></div>' +
      '<div class="product-copy"><span class="product-label">' + esc(product.label || product.category) + '</span>' +
      '<h3>' + esc(product.name) + '</h3><p>' + esc(product.description) + '</p>' +
      '<p class="before-buy"><strong>Before you buy:</strong> ' + esc(product.check || "Check the exact model and current listing.") + '</p>' +
      '<a class="amazon-button" href="' + esc(product.url) + '" target="_blank" rel="sponsored nofollow noopener">View on Amazon UK <span aria-hidden="true">→</span></a></div>';
    return article;
  };
  document.querySelectorAll("#featured-products, #guide-products").forEach(container => {
    const only = (container.dataset.productIds || "").split(",").map(v => v.trim()).filter(Boolean);
    const list = only.length ? products.filter(p => only.includes(p.id)) : products;
    container.replaceChildren(...list.map(card));
  });
  const scrollToProductHash = () => {
    if (!location.hash.startsWith("#product-")) return;
    const target = document.getElementById(decodeURIComponent(location.hash.slice(1)));
    if (target) target.scrollIntoView({ block: "start" });
  };
  if (location.hash.startsWith("#product-")) {
    if (document.readyState === "complete") requestAnimationFrame(scrollToProductHash);
    else window.addEventListener("load", () => requestAnimationFrame(scrollToProductHash), { once: true });
  }
  document.querySelectorAll("a[href^=\"#finds-filter-\"]").forEach(link => link.addEventListener("click", () => { const button = document.getElementById(link.hash.slice(1)); if (button) button.click(); }));
  const filters = document.querySelector(".filters");
  if (filters) {
    filters.addEventListener("click", event => {
      const button = event.target.closest("button[data-filter]");
      if (!button) return;
      const value = button.dataset.filter;
      filters.querySelectorAll("button[data-filter]").forEach(item => item.setAttribute("aria-pressed", String(item === button)));
      document.querySelectorAll("#featured-products .product-card").forEach(item => {
        item.hidden = value !== "all" && item.dataset.category !== value;
      });
    });
  }
  const toggle = document.querySelector(".menu-toggle");
  const nav = document.querySelector("#main-nav");
  if (toggle && nav) {
    toggle.addEventListener("click", () => {
      const open = toggle.getAttribute("aria-expanded") !== "true";
      toggle.setAttribute("aria-expanded", String(open));
      toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
      nav.classList.toggle("open", open);
    });
    nav.querySelectorAll("a").forEach(a => a.addEventListener("click", () => {
      nav.classList.remove("open");
      toggle.setAttribute("aria-expanded", "false");
      toggle.setAttribute("aria-label", "Open menu");
    }));
  }
  const year = document.querySelector("#year");
  if (year) year.textContent = String(new Date().getFullYear());
})();
