import { categories, escapeText as esc, getProducts, isEstimated, priceFor, productUrl, usd } from './catalog.js?v=5';
import { addToCart, cartIds, onCartChange, removeFromCart } from './cart-store.js';
import { fillFrameOptions, frameFinishes } from './frames.js';
import { visibility } from './review-store.js?v=2';
import { seriesNote, skuFor, stockGroups } from './stock.js?v=2';
import { toggleFavorite, favorites, onFavoritesChange } from './profile-store.js?v=2';

const query = new URLSearchParams(location.search);
const listedPrice = (product) => usd(priceFor(product)) + (isEstimated(product) ? ' estimated' : '');
const absent = '<span aria-label="Pending">—</span>';
const dimensions = (measurement) => measurement ? esc(measurement.join(' × ') + ' cm') : absent;

const icons = {
  heart: '<path d="M20.8 8.1c0 4-8.8 9.1-8.8 9.1S3.2 12.1 3.2 8.1a4.4 4.4 0 0 1 8.8-.4 4.4 4.4 0 0 1 8.8.4Z"/>',
  frame: '<rect x="3" y="3" width="18" height="18" rx="1"/><rect x="6.5" y="6.5" width="11" height="11" rx=".5"/>',
  shipping: '<path d="M2.5 5.5h12v11h-12zM14.5 10h3.8l3.2 3v3.5h-7"/><circle cx="6.5" cy="17.5" r="2"/><circle cx="17.5" cy="17.5" r="2"/>',
  wall: '<rect x="3" y="6" width="18" height="14" rx="1"/><path d="M9 6l3-3 3 3M6 16l4-4 3 3 2-2 3 3"/>',
};
const icon = (name) => `<svg class="shop-icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${icons[name]}</svg>`;

function favoriteButton(product) {
  const saved = favorites().includes(product.id);
  const title = esc(product.title_en);
  return `<button class="favorite-heart" type="button" aria-label="Favorite ${title}" aria-pressed="${saved}" title="${saved ? 'Remove from favorites' : 'Save to favorites'}" data-favorite="${esc(product.id)}">${icon('heart')}</button>`;
}

function productCard(product, count) {
  return `<article class="shop-card"><a class="shop-card-link" href="${productUrl(product.id)}">
    <span class="shop-card-image"><img src="${esc(product.thumb)}" alt="${esc(product.title_en)}" loading="lazy" decoding="async"></span>
    <span class="shop-card-meta"><small>${esc(product.category_label)}</small><strong>${esc(product.title_en)}</strong><span>${count > 1 ? count + ' originals in this series' : product.frame_included ? 'Original painting · Frame included' : 'Original painting'}</span><em>${listedPrice(product)}</em></span>
  </a>${favoriteButton(product)}</article>`;
}

async function renderHomeSelection() {
  const root = document.getElementById('home-works');
  if (!root) return;
  const featured = [
    'white-flowers-in-green-glass', 'winter-cabin-under-a-pine', 'through-the-shadowed-pines',
    'roses-in-the-shade', 'cream-flowers-at-a-dark-window', 'silver-bend-through-green-fields',
  ];
  try {
    const [products, include] = await Promise.all([getProducts(), visibility()]);
    const { lookup } = await stockGroups(products, include);
    const works = featured.map((id) => products.find((p) => p.id === id)).filter((p) => p && include(p));
    root.innerHTML = works.map((p) => productCard(p, lookup.get(p.id)?.available.length)).join('');
  } catch (error) { root.textContent = error.message; }
}

const artStyles = {
  classic: 'Classic still life', airy: 'Soft & airy', moody: 'Moody', colorful: 'Colorful',
};
const artColors = {
  blue: 'Blue', green: 'Green', yellow: 'Yellow & gold', cream: 'White & cream', earth: 'Earth tones', dark: 'Dark tones',
};
const artSizes = { small: 'Up to 40 cm', medium: 'Over 40 to 50 cm', large: 'Over 50 cm', pending: 'Size to be confirmed' };
const bySize = (product) => {
  if (!product.painting_size_cm) return 'pending';
  const longest = Math.max(...product.painting_size_cm);
  return longest <= 40 ? 'small' : longest <= 50 ? 'medium' : 'large';
};

async function renderCollection() {
  const grid = document.getElementById('collection-grid');
  if (!grid) return;
  try {
    const [catalog, include] = await Promise.all([getProducts(), visibility()]);
    const { lookup } = await stockGroups(catalog, include);
    const products = catalog.filter(include);
    const search = document.getElementById('collection-search');
    const favoritesOnly = document.getElementById('only-favorites');
    const resultCount = document.getElementById('result-count');
    const showMore = document.getElementById('show-more');
    const fields = [
      ['category', 'All subjects', categories],
      ['style', 'All styles', artStyles],
      ['color', 'All colors', artColors],
      ['size', 'All sizes', artSizes],
    ].map(([name, all, values]) => {
      const select = document.getElementById('filter-' + name);
      select.add(new Option(all, ''));
      for (const [value, label] of Object.entries(values)) select.add(new Option(label, value));
      if (Object.hasOwn(values, query.get(name))) select.value = query.get(name);
      return select;
    });
    const sort = document.getElementById('catalog-sort');
    const sorts = {
      featured: ['Featured', () => 0],
      low: ['Price: low to high', (a, b) => priceFor(a) - priceFor(b)],
      high: ['Price: high to low', (a, b) => priceFor(b) - priceFor(a)],
      title: ['Title: A to Z', (a, b) => a.title_en.localeCompare(b.title_en)],
      size: ['Size: small to large', (a, b) => Math.max(...(a.painting_size_cm ?? [Infinity])) - Math.max(...(b.painting_size_cm ?? [Infinity]))],
    };
    for (const [value, [label]] of Object.entries(sorts)) sort.add(new Option(label, value));
    if (Object.hasOwn(sorts, query.get('sort'))) sort.value = query.get('sort');
    const batchSize = grid.closest('.home-catalog') ? 8 : 16;
    let limit = batchSize;
    const draw = () => {
      const [category, style, color, size] = fields.map((select) => select.value);
      const words = search.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
      const saved = new Set(favorites());
      const filtered = products.filter((p) => {
        const haystack = [p.title_en, p.title_zh, p.category_label, p.description_en].join(' ').toLowerCase();
        return (!category || p.category === category) && (!style || p.browse_style === style)
          && (!color || p.browse_colors?.includes(color)) && (!size || bySize(p) === size)
          && (!favoritesOnly.checked || saved.has(p.id)) && words.every((word) => haystack.includes(word));
      });
      const groups = new Map();
      for (const product of filtered) {
        const key = favoritesOnly.checked ? product.id : lookup.get(product.id) ?? product.id;
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(product);
      }
      const cards = [...groups.values()].map((units) => [units[0], units.length]);
      cards.sort(([a], [b]) => sorts[sort.value][1](a, b));
      grid.innerHTML = cards.slice(0, limit).map(([p, count]) => productCard(p, count)).join('')
        || '<p>No artworks match these filters.</p>';
      resultCount.textContent = filtered.length + (filtered.length === 1 ? ' artwork' : ' artworks');
      showMore.hidden = cards.length <= limit;
    };
    const refresh = () => { limit = batchSize; draw(); };
    for (const control of [...fields, sort, favoritesOnly]) control.addEventListener('change', refresh);
    search.addEventListener('input', refresh);
    document.getElementById('clear-filters').addEventListener('click', () => {
      for (const select of fields) select.value = '';
      search.value = '';
      favoritesOnly.checked = false;
      sort.value = 'featured';
      refresh();
    });
    showMore.addEventListener('click', () => { limit += batchSize; draw(); });
    onFavoritesChange(() => { if (favoritesOnly.checked) draw(); });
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
  finish.prepend(new Option('Keep current frame', ''));
  finish.value = '';
  if (Object.hasOwn(frameFinishes, query.get('finish'))) finish.value = query.get('finish');
  if (location.hash === '#reframe') inquiry.open = true;
  inquiry.querySelector('form').addEventListener('submit', (event) => {
    event.preventDefault();
    const lines = ['Reframing quote request', 'Artwork: ' + product.title_en,
      'Preferred finish: ' + (finish.value ? frameFinishes[finish.value].label : 'Keep current frame'),
      'Mat board: ' + (document.getElementById('request-mat').checked ? 'Please quote a mat' : 'No mat requested'),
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
    document.title = selected.title_en + ' · Morrow & Umber';
    const visible = include(selected);
    const { lookup } = await stockGroups(products, include);
    const group = lookup.get(selected.id);
    const related = products.filter((p) => {
      const series = lookup.get(p.id);
      return p.id !== selected.id && p.category === selected.category && include(p)
        && (!series || (series !== group && series.available[0]?.id === p.id));
    }).slice(0, 3);
    const variants = group?.available.length > 1 ? `<section class="series-selection" aria-label="Choose the exact original"><h2>Choose your original</h2><p>${seriesNote}</p><p><strong>${group.available.length} catalogued originals</strong> · Stock to be checked before orders open</p><details><summary>Ask for photos before ordering</summary><p>Copy this request to share with the shop.</p><textarea readonly rows="2" aria-label="Artwork photo request">Please send the original, full-resolution photos of ${esc(selected.title_en)} (${esc(skuFor(selected.id))}) before I order.</textarea></details><div class="series-options">${group.available.map((unit) => `<a href="${productUrl(unit.id)}" ${unit.id === selected.id ? 'aria-current="page"' : ''}><img src="${esc(unit.thumb)}" alt=""><span>${esc(unit.title_en)}</span></a>`).join('')}</div></section>` : '';
    const primary = selected.framed_photo || selected.image;
    const photoFigure = (src, caption) => `<figure><a href="${esc(src)}" target="_blank" rel="noopener"><img src="${esc(src)}" alt="${esc(selected.title_en + ' · ' + caption)}" loading="lazy"></a><figcaption>${esc(caption)}</figcaption></figure>`;
    const figures = [
      selected.framed_photo && photoFigure(selected.image, 'Artwork image'),
      ...(selected.additional_photos ?? []).map(({ src, caption }) => photoFigure(src, caption)),
      selected.detail_image && photoFigure(selected.detail_image, 'Brushwork detail'),
      selected.scene_image && photoFigure(selected.scene_image, 'Styling concept'),
    ].filter(Boolean);
    const shipsFrom = 'Originals ship from China. Delivery estimates and charges for original paintings are confirmed before purchase.';
    const videos = (selected.videos ?? []).map(({ src, poster, caption }) => `
      <figure><video preload="none" controls playsinline poster="${esc(poster)}" aria-label="${esc(selected.title_en + ' · ' + caption)}"><source src="${esc(src)}" type="video/mp4"></video><figcaption>${esc(caption)}</figcaption></figure>
    `).join('');
    const spec = (name, value) => `<div><dt>${name}</dt><dd>${value}</dd></div>`;
    root.innerHTML = `
      <div class="product-layout">
        <div class="product-gallery">
          <figure class="product-main-image"><a href="${esc(primary)}" target="_blank" rel="noopener"><img src="${esc(primary)}" alt="${esc(selected.title_en)}, ${selected.framed_photo ? 'framed original photograph' : 'artwork front'}"></a>
          ${selected.framed_photo ? '<figcaption>' + esc(selected.framed_photo_caption || 'Photograph of the framed original') + '</figcaption>' : ''}</figure>
          ${figures.length ? '<div class="product-supplemental">' + figures.join('') + '</div>' : ''}
          ${videos ? '<section class="product-clips"><h2>Artwork videos</h2><div class="product-supplemental">' + videos + '</div></section>' : ''}
        </div>
        <div class="product-info">
          <p class="eyebrow">${esc(selected.category_label)}</p>
          <div class="product-title-row"><div><h1>${esc(selected.title_en)}</h1>
          ${selected.title_zh ? '<p class="product-subtitle">' + esc(selected.title_zh) + '</p>' : ''}</div>
          ${visible ? favoriteButton(selected) : ''}</div>
          <div class="product-price">${usd(priceFor(selected))}<small>${isEstimated(selected) ? 'Proposed USD price' : 'USD'}</small></div>
          <div class="product-buy">
            <button class="button button-olive buy-button" type="button" id="add-to-cart">Add to cart</button>
            <ul class="product-tips">
              <li>${icon('shipping')}<span>Free shipping on all artprints<small>Shipping for original paintings is quoted separately.</small></span></li>
              ${selected.frame_included ? '<li>' + icon('frame') + '<span>Frame included</span></li>' : ''}
            </ul>
            <a class="button button-outline buy-button" href="room.html?mode=photo&artwork=${encodeURIComponent(selected.id)}">${icon('wall')} View on Your Wall</a>
            <div class="product-actions"><a href="cart.html">View cart</a><a href="walk.html?artwork=${encodeURIComponent(selected.id)}">360° walkthrough</a></div>
            <p class="sr-only" role="status" id="cart-message"></p>
          </div>
          <div class="product-terms">
            <details open><summary>About the Art</summary>
              <p>${esc(selected.description_en)}</p>
              ${selected.room_pairing ? '<p>' + esc(selected.room_pairing) + '</p>' : ''}
              <dl class="product-specs">${spec('Artwork reference', esc(skuFor(selected.id)))}${spec('Artwork dimensions', dimensions(selected.painting_size_cm))}</dl>
            </details>
            <details><summary>Materials</summary>
              <p>${esc(selected.material || 'Original oil painting')}. ${selected.frame_included ? 'The existing frame accompanies this work.' : ''}</p>
              ${selected.frame_details ? '<p>' + esc(selected.frame_details) + '</p>' : ''}
              <dl class="product-specs">${selected.canvas_weight ? spec('Canvas with stretcher weight', esc(selected.canvas_weight)) : ''}
                ${selected.frame_included ? spec('Framed dimensions', dimensions(selected.frame_size_cm)) + spec('Framed weight', selected.framed_weight ? esc(selected.framed_weight) : absent) : ''}
              </dl>
            </details>
            <details id="reframe"><summary>Framing Service</summary>
              <p>Custom frames and mat board cost extra. Request a quote for the finish, dimensions, and timing before ordering.</p>
              <form class="quote-form">
                <label for="request-finish">Frame finish</label><select id="request-finish"></select>
                <label class="mat-choice"><input type="checkbox" id="request-mat"> Include a mat board quote</label>
                <label for="request-notes">Notes <span>(optional)</span></label><textarea id="request-notes" rows="3" maxlength="600"></textarea>
                <button class="button button-dark" type="submit">Prepare inquiry</button>
              </form>
              <textarea id="request-draft" class="request-draft" aria-label="Prepared inquiry" rows="6" readonly hidden></textarea>
              <button class="text-link text-button" id="copy-request" type="button" hidden>Copy inquiry</button>
              <p role="status" id="request-status"></p>
            </details>
            <details><summary>Shipping</summary>
              <p>${shipsFrom}</p>
              <dl class="product-specs">${spec('Shipping box dimensions', dimensions(selected.package_dimensions_cm))}${spec('Packed weight', selected.package_weight ? esc(selected.package_weight) : absent)}</dl>
              <a class="text-link" href="policies.html">Shipping and returns policy</a>
            </details>
          </div>
          ${variants}
        </div>
      </div>
      ${related.length ? '<section class="related-section"><div class="section-intro"><h2>From the same collection</h2></div><div class="collection-grid">' + related.map((p) => productCard(p, lookup.get(p.id)?.available.length)).join('') + '</div></section>' : ''}`;
    const add = document.getElementById('add-to-cart');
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
          <div><a class="cart-title" href="${productUrl(item.id)}">${esc(item.title_en)}</a><p>One original${item.frame_included ? ' · Existing frame included' : ''}</p>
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

document.addEventListener('click', (event) => {
  const button = event.target.closest('[data-favorite]');
  if (button) toggleFavorite(button.dataset.favorite);
});
onFavoritesChange(() => {
  const saved = new Set(favorites());
  document.querySelectorAll('[data-favorite]').forEach((button) => {
    const active = saved.has(button.dataset.favorite);
    button.setAttribute('aria-pressed', String(active));
    button.title = active ? 'Remove from favorites' : 'Save to favorites';
  });
});

onCartChange(async () => {
  const include = await visibility().catch(() => () => false);
  const total = cartIds().filter((id) => include({ id })).length;
  document.querySelectorAll('[data-cart-count]').forEach((badge) => { badge.textContent = total; });
});
renderCollection();
renderHomeSelection();
renderProduct();
renderCart();
