const profileKey = 'original-works.profile';
const favoritesKey = 'original-works.favorites';

function read(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key) ?? 'null') ?? fallback; }
  catch { return fallback; }
}

export const profile = () => read(profileKey, {});
export const favorites = () => read(favoritesKey, []);
export const saveProfile = (value) => localStorage.setItem(profileKey, JSON.stringify(value));

export function toggleFavorite(id) {
  const saved = new Set(favorites());
  if (saved.has(id)) saved.delete(id);
  else saved.add(id);
  localStorage.setItem(favoritesKey, JSON.stringify([...saved]));
  window.dispatchEvent(new Event('original-works-favorites-change'));
}

export function onFavoritesChange(update) {
  window.addEventListener('original-works-favorites-change', update);
  window.addEventListener('storage', ({ key }) => {
    if (key === favoritesKey || key === null) update();
  });
}
