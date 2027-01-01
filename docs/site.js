import { categories, escapeText as esc, getProducts, isEstimated, priceFor, productUrl, usd } from './catalog.js?v=4';
import { addToCart, cartIds, onCartChange, removeFromCart } from './cart-store.js';
import { fillFrameOptions, frameFinishes } from './frames.js';
import { visibility } from './review-store.js?v=2';
import { seriesNote, skuFor, stockGroups } from './stock.js?v=2';
import { toggleFavorite, favorites } from './profile-store.js';

const query = new URLSearchParams(location.search);
const galleryOnly = document.documentElement.dataset.mode === 'gallery';
const listedPrice = (product) => usd(priceFor(product)) + (isEstimated(product) ? ' estimated' : '');
const absent = '<span aria-label="Pending">—</span>';
const dimensions = (measurement) => measurement ? esc(measurement.join(' × ') + ' cm') : absent;

function productCard(product, count) {
  return `<a class="shop-card" href="${productUrl(product.id)}">
    <span class="shop-card-image"><img src="${esc(product.thumb)}" alt="${esc(product.title_en)}" loading="lazy" decoding="async"></span>
    <span class="shop-card-meta"><small>${esc(product.category_label)}</small><strong>${esc(product.title_en)}</strong><span>${count > 1 ? count + ' originals in this series' : 'Original painting · Frame included'}</span><em>${listedPrice(product)}</em></span>
  </a>`;
}

async function renderHomeSelection() {
  const root = document.getElementById('home-works');
  if (!root) return;
  const featured = ['green-branch', 'sunflowers-in-a-blue-jug', 'wind-shaped-pine-by-the-sea', 'coral-light-at-the-shore', 'snow-peak-in-reflection', 'pastel-roses-in-a-blue-pitcher'];
  try {
    const [products, include] = await Promise.all([getProducts(), visibility()]);
    const { lookup } = await stockGroups(products, include);
    const works = featured.map((id) => products.find((p) => p.id === id)).filter((p) => p && include(p));
    root.innerHTML = works.map((p) => productCard(p, lookup.get(p.id)?.available.length)).join('');
  } catch (error) { root.textContent = error.message; }
}

async function renderCollection() {
  const grid = document.getElementById('collection-grid');
  if (!grid) return;
  try {
    const [catalog, include] = await Promise.all([getProducts(), visibility()]);
    const { lookup } = await stockGroups(catalog, include);
    const products = catalog.filter(include).filter((p) => !lookup.has(p.id) || lookup.get(p.id).available[0]?.id === p.id);

    const search = document.getElementById('collection-search');
    const filters = document.getElementById('category-filters');
    const resultCount = document.getElementById('result-count');
    const showMore = document.getElementById('show-more');
    let current = Object.hasOwn(categories, query.get('category')) ? query.get('category') : 'all';
    const batchSize = 16;
    let limit = batchSize;
    const groupCounts = Object.fromEntries(Object.keys(categories).map((category) => [category, products.filter((p) => p.category === category).length]));
    filters.innerHTML = Object.entries({ all: 'All works', ...categories }).map(([id, label]) =>
      `<button class="filter-button" type="button" data-category="${id}" aria-pressed="false">${esc(label)} <span>${id === 'all' ? products.length : groupCounts[id]}</span></button>`
    ).join('');
    const buttons = [...filters.querySelectorAll('button')];
    const draw = () => {
      const words = search.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
      const visible = products.filter((product) => {
        const units = lookup.get(product.id)?.available ?? [product];
        const haystack = units.map((unit) => [unit.title_en, unit.title_zh, unit.category_label, unit.description_en].join(' ')).join(' ').toLowerCase();
        return (current === 'all' || product.category === current) && words.every((word) => haystack.includes(word));
      });
      grid.innerHTML = visible.slice(0, limit).map((p) => productCard(p, lookup.get(p.id)?.available.length)).join('') || '<p>No works match this search.</p>';
      const units = visible.reduce((sum, p) => sum + (lookup.get(p.id)?.available.length ?? 1), 0);
      resultCount.textContent = visible.length + ' listings · ' + units + ' originals';
      showMore.hidden = visible.length <= limit;
      buttons.forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.category === current)));
    };
    buttons.forEach((button) => button.addEventListener('click', () => {
      current = button.dataset.category;
      limit = batchSize;
      draw();
    }));
    search.addEventListener('input', () => { limit = batchSize; draw(); });
    showMore.addEventListener('click', () => { limit += batchSize; draw(); });
    draw();
  } catch (error) {
    grid.textContent = error.message;
  }
}

function configureInquiry(product) {
  const inquiry = document.getElementById('reframe');
  const finish = document.getElementById('request-finish');
  const notes = document.getElementById('request-notes');
  const draft = document.getElementById('request-draft');
  const feedback = document.getElementById('request-status');
  const copy = document.getElementById('copy-request');
  fillFrameOptions(finish);
  if (Object.hasOwn(frameFinishes, query.get('finish'))) finish.value = query.get('finish');
  if (location.hash === '#reframe') inquiry.open = true;
  const open = (event) => {
    event.preventDefault();
    inquiry.open = true;
    inquiry.scrollIntoView({ block: 'center', behavior: 'smooth' });
    finish.focus({ preventScroll: true });
  };
  document.getElementById('open-reframe').addEventListener('click', open);
  inquiry.querySelector('form').addEventListener('submit', (event) => {
    event.preventDefault();
    const lines = ['Reframing quote request', 'Artwork: ' + product.title_en,
      'Preferred finish: ' + frameFinishes[finish.value].label,
      'Please confirm the price, outside dimensions, and revised dispatch estimate.'];
    if (notes.value.trim()) lines.push('Notes: ' + notes.value.trim());
    draft.value = lines.join('\n');
    draft.hidden = false;
    copy.hidden = false;
    feedback.textContent = 'Request drafted. You can copy it to share.';
  });
  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(draft.value);
      feedback.textContent = 'Request copied.';
    } catch {
      draft.focus();
      draft.select();
      feedback.textContent = 'The draft is selected and ready to copy.';
    }
  });
}

async function renderProduct() {
  const root = document.getElementById('product-root');
  if (!root) return;
  try {
    const [products, include] = await Promise.all([getProducts(), visibility()]);
    const selected = products.find((item) => item.id === query.get('id'));
    if (!selected) {
      root.innerHTML = '<h1>Artwork not found</h1><p><a href="collection.html">Return to the collection</a></p>';
      return;
    }
    document.title = selected.title_en + ' · Original Works';
    const visible = include(selected);
    const { lookup } = await stockGroups(products, include);
    const group = lookup.get(selected.id);
    const related = products.filter((p) => {
      const series = lookup.get(p.id);
      return p.id !== selected.id && p.category === selected.category && include(p)
        && (!series || (series !== group && series.available[0]?.id === p.id));
    }).slice(0, 3);
    const variants = group?.available.length > 1 ? `<section class="series-selection" aria-label="Choose the exact original"><h2>Choose your original</h2><p>${seriesNote}</p><p><strong>${group.available.length} catalogued originals</strong> · Stock to be checked before orders open</p><details><summary>Ask for photos before ordering</summary><p>Copy this request to share with the shop.</p><textarea readonly rows="2" aria-label="Artwork photo request">Please send the original, full-resolution photos of ${esc(selected.title_en)} (${esc(skuFor(selected.id))}) before I order.</textarea></details><div class="series-options">${group.available.map((unit) => `<a href="${productUrl(unit.id)}" ${unit.id === selected.id ? 'aria-current="page"' : ''}><img src="${esc(unit.thumb)}" alt=""><span>${esc(unit.title_en)}</span></a>`).join('')}</div></section>` : '';
    const figures = [
      selected.framed_photo && `<figure class="framed-photo"><a href="${esc(selected.framed_photo)}" target="_blank" rel="noopener"><img src="${esc(selected.framed_photo)}" alt="${esc(selected.title_en)} shown with its physical frame" loading="lazy"></a><figcaption>${esc(selected.framed_photo_caption || 'Photograph of the framed original')}</figcaption></figure>`,
      selected.detail_image && `<figure><img src="${esc(selected.detail_image)}" alt="Paint detail" loading="lazy"><figcaption>Paint detail</figcaption></figure>`,
      selected.scene_image && `<figure><img src="${esc(selected.scene_image)}" alt="Styling concept" loading="lazy"><figcaption>Styling concept</figcaption></figure>`,
    ].filter(Boolean);
    root.innerHTML = `
      <div class="product-layout">
        <div class="product-gallery">
          <figure class="product-main-image"><a href="${esc(selected.image)}" target="_blank" rel="noopener"><img src="${esc(selected.image)}" alt="${esc(selected.title_en)}, artwork front"></a></figure>
          <a class="text-link product-room-link" href="room.html?artwork=${encodeURIComponent(selected.id)}">Try in a room</a> <a class="text-link product-room-link" href="walk.html?artwork=${encodeURIComponent(selected.id)}">360° walkthrough</a>
          ${figures.length ? '<div class="product-supplemental">' + figures.join('') + '</div>' : ''}
        </div>
        <div class="product-info">
          <p class="eyebrow">${esc(selected.category_label)}</p>
          <h1>${esc(selected.title_en)}</h1>
          ${selected.title_zh ? '<p class="product-subtitle">' + esc(selected.title_zh) + '</p>' : ''}
          <p class="product-summary">${esc(selected.description_en)}</p>
          <div class="product-price">${usd(priceFor(selected))}<small>${isEstimated(selected) ? 'Proposed USD price' : 'USD'}</small></div>
          ${variants}
          <dl class="product-specs">
            <div><dt>Artwork reference</dt><dd>${esc(skuFor(selected.id))}</dd></div>
            <div><dt>Artwork</dt><dd>${esc(selected.material || 'Original painting')}</dd></div>
            <div><dt>Canvas dimensions</dt><dd>${dimensions(selected.painting_size_cm)}</dd></div>
            <div><dt>Framed dimensions</dt><dd>${dimensions(selected.frame_size_cm)}</dd></div>
            <div><dt>Framed weight</dt><dd>${selected.framed_weight ? esc(selected.framed_weight) : absent}</dd></div>
            <div><dt>Shipping box dimensions</dt><dd>${dimensions(selected.package_dimensions_cm)}</dd></div>
            <div><dt>Packed weight</dt><dd>${selected.package_weight ? esc(selected.package_weight) : absent}</dd></div>
            <div><dt>Shipping</dt><dd>${selected.shipping_price_usd != null ? usd(selected.shipping_price_usd) : absent}</dd></div>
            <div><dt>Frame included</dt><dd>Existing frame</dd></div>
          </dl>
          ${galleryOnly ? '' : '<button class="button button-olive buy-button" type="button" id="add-to-cart">Add to cart</button>'}
          <div class="product-actions">${galleryOnly ? '' : '<a href="cart.html">View cart</a>'}<a href="#reframe" id="open-reframe">Ask about reframing</a>${visible ? '<button type="button" class="text-link text-button" id="favorite-art" aria-pressed="false">Save to favorites</button>' : ''}</div>
          <p class="sr-only" role="status" id="cart-message"></p>
        </div>
      </div>
      <div class="product-terms">
        <details open><summary>Included frame</summary><p>Each original comes with its existing frame. Frame colors in the room preview are styling suggestions. ${selected.framed_photo ? 'See the photograph of the framed original above.' : 'Ask for a photo of the included frame before ordering.'}</p>
        ${selected.room_pairing ? '<p>' + esc(selected.room_pairing) + '</p>' : ''}</details>
        <details id="reframe"><summary>Reframing quote</summary>
          <p>Choose a finish for a quote. Price and dispatch time depend on the frame material and the measured artwork.</p>
          <form class="quote-form">
            <label for="request-finish">Preferred finish</label><select id="request-finish"></select>
            <label for="request-notes">Notes <span>(optional)</span></label><textarea id="request-notes" rows="3" maxlength="600"></textarea>
            <button class="button button-dark" type="submit">Prepare inquiry</button>
          </form>
          <textarea id="request-draft" class="request-draft" aria-label="Prepared inquiry" rows="5" readonly hidden></textarea>
          <button class="text-link text-button" id="copy-request" type="button" hidden>Copy inquiry</button>
          <p role="status" id="request-status">Preview inquiries can be drafted here.</p>
        </details>
        <details><summary>Shipping & returns</summary>
          <p>Tracked shipping, dispatch timing and delivery charges are confirmed before payment. An original in its existing frame is covered by the standard return terms. Custom framing is quoted separately.</p>
          <a class="text-link" href="policies.html">Read shipping, returns and damage terms</a>
        </details>
      </div>
      ${related.length ? '<section class="related-section"><div class="section-intro"><h2>From the same collection</h2></div><div class="collection-grid">' + related.map((p) => productCard(p, lookup.get(p.id)?.available.length)).join('') + '</div></section>' : ''}`;
    const add = document.getElementById('add-to-cart');
    const favorite = document.getElementById('favorite-art');
    if (favorite) {
      const updateFavorite = () => {
        const saved = favorites().includes(selected.id);
        favorite.setAttribute('aria-pressed', String(saved));
        favorite.textContent = saved ? 'Saved to favorites' : 'Save to favorites';
      };
      updateFavorite();
      favorite.addEventListener('click', () => { toggleFavorite(selected.id); updateFavorite(); });
    }
    if (add) {
      onCartChange(() => {
        const included = cartIds().includes(selected.id);
        add.textContent = !visible ? 'Artwork under review' : included ? 'In your cart' : 'Add to cart';
        add.disabled = !visible || included;
      });
      add.addEventListener('click', () => {
        addToCart(selected.id);
        document.getElementById('cart-message').textContent = selected.title_en + ' added to your cart.';
      });
    }
    configureInquiry(selected);
  } catch (error) {
    root.textContent = error.message;
  }
}

async function renderCart() {
  const root = document.getElementById('cart-root');
  if (!root) return;
  try {
    const products = await getProducts();
    onCartChange(async () => {
      const include = await visibility();
      const byId = new Map(products.filter(include).map((product) => [product.id, product]));
      const items = cartIds().map((id) => byId.get(id)).filter(Boolean);
      if (!items.length) {
        root.innerHTML = '<div class="cart-empty"><p>Your cart is empty.</p><a class="button button-olive" href="collection.html">Explore original works</a></div>';
        return;
      }
      const subtotal = items.reduce((total, item) => total + priceFor(item), 0);
      const rows = items.map((item) => `
        <li class="cart-item">
          <a href="${productUrl(item.id)}"><img src="${esc(item.thumb)}" alt=""></a>
          <div><a class="cart-title" href="${productUrl(item.id)}">${esc(item.title_en)}</a><p>One original · Existing frame included</p>
          <button type="button" class="text-link text-button" data-remove="${esc(item.id)}" aria-label="Remove ${esc(item.title_en)}">Remove</button></div>
          <span class="cart-item-price">${listedPrice(item)}</span>
        </li>`).join('');
      root.innerHTML = `<div class="cart-layout">
        <div><ul class="cart-list">${rows}</ul><a class="text-link" href="collection.html">Continue browsing</a></div>
        <aside class="cart-totals">
          <h2>Order summary</h2>
          <dl><div><dt>Estimated artwork subtotal</dt><dd>${usd(subtotal)}</dd></div><div><dt>Shipping</dt><dd>${absent}</dd></div><div><dt>Sales tax</dt><dd>${absent}</dd></div></dl>
          <button type="button" class="button button-olive buy-button" disabled>Checkout preview</button>
          <p>Checkout opens once item prices and delivery details are confirmed.</p>
          <a class="text-link" href="policies.html">Shipping & returns</a>
        </aside></div>`;
    });
    root.addEventListener('click', (event) => {
      const remove = event.target.closest('button[data-remove]');
      if (remove) removeFromCart(remove.dataset.remove);
    });
  } catch (error) {
    root.textContent = error.message;
  }
}

onCartChange(async () => {
  const include = await visibility().catch(() => () => false);
  const total = cartIds().filter((id) => include({ id })).length;
  document.querySelectorAll('[data-cart-count]').forEach((badge) => { badge.textContent = total; });
});
renderCollection();
renderHomeSelection();
renderProduct();
renderCart();
