export const categories = {
  floral: 'Florals & botanicals',
  'still-life': 'Still life',
  landscape: 'Mountains & woodland',
  waterscape: 'Coast, lakes & rivers',
  architecture: 'Village & city',
};

let catalogPromise;
export function getProducts() {
  catalogPromise ??= fetch('products.json?v=4', { cache: 'no-cache' }).then(async (response) => {
    if (!response.ok) throw new Error('The artwork list could not be loaded.');
    return (await response.json()).products;
  });
  return catalogPromise;
}

const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
export const usd = (amount) => currency.format(amount);
export const productUrl = (id) => 'product.html?id=' + encodeURIComponent(id);
export const priceFor = (product) => product.price_usd ?? product.estimate_usd;
export const isEstimated = (product) => product.price_usd === null;
export const escapeText = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]);
