import { categories, escapeText as esc, getProducts, productUrl } from './catalog.js?v=4';
import { fillFrameOptions, frameFinishes } from './frames.js';
import { visibility } from './review-store.js?v=2';
import { favorites, onFavoritesChange, profile, saveProfile, toggleFavorite } from './profile-store.js?v=2';

const element = (id) => document.getElementById(id);
const stored = profile();
const name = element('profile-name');
const birthday = element('birth-date');
const frame = element('frame-preference');
const photo = element('avatar-preview');
const removeAvatar = element('remove-avatar');
const status = element('profile-status');
const grid = element('favorite-grid');
const choices = element('preferences');
let avatar = /^data:image\/jpeg;base64,/.test(stored.avatar) ? stored.avatar : '';

name.value = stored.name ?? '';
birthday.value = stored.birthday ?? '';
birthday.max = new Date().toISOString().slice(0, 10);
fillFrameOptions(frame);
frame.prepend(new Option('No preference', ''));
frame.value = Object.hasOwn(frameFinishes, stored.frame) ? stored.frame : '';
choices.innerHTML = Object.entries(categories).map(([id, label]) => `<label><input type="checkbox" value="${id}"${stored.preferences?.includes(id) ? ' checked' : ''}> ${esc(label)}</label>`).join('');

function displayAvatar() {
  if (avatar) photo.src = avatar;
  else photo.removeAttribute('src');
  photo.hidden = removeAvatar.hidden = !avatar;
}
displayAvatar();
removeAvatar.onclick = () => { avatar = ''; element('avatar').value = ''; displayAvatar(); };

element('avatar').onchange = async ({ target }) => {
  const [file] = target.files;
  if (!file) return;
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 12 * 1024 * 1024) {
    status.textContent = 'Choose a JPEG, PNG, or WebP up to 12 MB.';
    return;
  }
  try {
    const image = await createImageBitmap(file);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 256;
    const side = Math.min(image.width, image.height);
    canvas.getContext('2d').drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, 256, 256);
    image.close();
    avatar = canvas.toDataURL('image/jpeg', .86);
    displayAvatar();
    status.textContent = 'Save preferences to keep this photo.';
  } catch { status.textContent = 'This photo could not be read.'; }
};

element('profile-form').onsubmit = (event) => {
  event.preventDefault();
  try {
    saveProfile({ name: name.value.trim(), birthday: birthday.value, frame: frame.value, avatar,
      preferences: [...choices.querySelectorAll(':checked')].map(({ value }) => value) });
    status.textContent = 'Preferences saved in this browser.';
  } catch { status.textContent = 'This browser could not save your preferences.'; }
};

try {
  const [products, include] = await Promise.all([getProducts(), visibility()]);
  const render = () => {
    const saved = favorites();
    grid.innerHTML = products.filter((p) => saved.includes(p.id) && include(p)).map((p) => `
      <article class="favorite-card"><a href="${productUrl(p.id)}"><img src="${esc(p.thumb)}" alt="" loading="lazy"><strong>${esc(p.title_en)}</strong></a>
      <button type="button" class="text-link text-button" data-remove-favorite="${esc(p.id)}" aria-label="Remove ${esc(p.title_en)} from favorites">Remove</button></article>`).join('')
      || '<p>Tap the heart on a painting to save it here.</p>';
  };
  grid.onclick = ({ target }) => {
    const button = target.closest('[data-remove-favorite]');
    if (button) toggleFavorite(button.dataset.removeFavorite);
  };
  onFavoritesChange(render);
  render();
} catch (error) { grid.textContent = error.message; }
