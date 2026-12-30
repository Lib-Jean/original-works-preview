const key = 'original-works-cart';
let memory = [];
let storageAvailable = true;

export function cartIds() {
  if (!storageAvailable) return [...memory];
  try {
    const items = JSON.parse(localStorage.getItem(key) ?? '[]');
    if (Array.isArray(items)) memory = [...new Set(items.filter((item) => typeof item === 'string'))];
  } catch { storageAvailable = false; }
  return [...memory];
}

function save(items) {
  memory = items;
  if (storageAvailable) {
    try { localStorage.setItem(key, JSON.stringify(items)); } catch { storageAvailable = false; }
  }
  window.dispatchEvent(new Event('original-works-cart-change'));
}

export function addToCart(id) {
  const items = cartIds();
  if (!items.includes(id)) save([...items, id]);
}

export function removeFromCart(id) {
  save(cartIds().filter((item) => item !== id));
}

export function onCartChange(update) {
  window.addEventListener('original-works-cart-change', update);
  window.addEventListener('storage', (event) => {
    if (event.key === key || event.key === null) update();
  });
  update();
}
