import { createInteriorRenderer } from './room-renderer.js?v=4';
import { interiors } from './room-interiors.js?v=2';
import { categories, getProducts, productUrl } from './catalog.js?v=4';
import { frameFinishes, fillFrameOptions } from './frames.js';
import { visibility } from './review-store.js?v=2';

const byId = (id) => document.getElementById(id);
const stage = byId('room-stage');
const roomScene = byId('room-scene');
const photoScene = byId('photo-scene');
const photoPlane = byId('photo-plane');
let photo = byId('photo-background');
const photoInput = byId('room-photo');
const artworkSelect = byId('artwork-select');
const sceneSelect = byId('scene-select');
const angle = byId('angle-input');
const tilt = byId('tilt-input');
const roll = byId('roll-input');
const size = byId('size-input');
const frame = byId('frame-select');
const data = new URLSearchParams(location.search);
const interiorCanvas = byId('interior-canvas');
const swatches = byId('frame-swatches');
fillFrameOptions(frame);
if (Object.hasOwn(frameFinishes, data.get('finish'))) frame.value = data.get('finish');
for (const [id, option] of Object.entries(frameFinishes)) {
  const button = document.createElement('button');
  button.type = 'button';
  button.title = option.label;
  button.setAttribute('aria-label', option.label);
  button.dataset.finish = id;
  button.style.setProperty('--swatch', option.swatch);
  swatches.append(button);
}
let renderer;
try {
  renderer = createInteriorRenderer(interiorCanvas);
} catch (error) {
  console.warn('The full 3D renderer is unavailable.', error);
}
function syncRendererVisibility() {
  interiorCanvas.hidden = !renderer;
  byId('room-unavailable').hidden = !!renderer;
  byId('close-view').hidden = !renderer || mode === 'photo';
}

interiorCanvas.addEventListener('webglcontextlost', () => {
  renderer = undefined;
  syncRendererVisibility();
});

const art = document.createElement('button');
art.className = 'preview-art';
art.type = 'button';
art.hidden = true;
art.innerHTML = `<span class="art-object" aria-hidden="true">
  <span class="art-shadow"></span>
  <span class="art-side left"></span><span class="art-side right"></span>
  <span class="art-side top"></span><span class="art-side bottom"></span>
  <span class="art-face"><img alt="" draggable="false"></span>
</span>`;
const artObject = art.querySelector('.art-object');
const artImage = art.querySelector('img');
photoPlane.append(art);

// Track the uploaded photo plane when calculating drag positions.
function addPlaneMarkers(plane) {
  return [[0, 0], [100, 0], [0, 100], [100, 100]].map(([x, y]) => {
    const marker = document.createElement('span');
    marker.className = 'plane-mark';
    marker.setAttribute('aria-hidden', 'true');
    marker.style.left = `${x}%`;
    marker.style.top = `${y}%`;
    plane.append(marker);
    return marker;
  });
}
const photoMarkers = addPlaneMarkers(photoPlane);

let mode = 'room';
let products = [];
let currentArt;
let photoUrl;
let photoRequest = 0;
let drag;
let closeView = false;
const closeButton = byId('close-view');
const roomLimit = 38;
const roomSettings = () => interiors[sceneSelect.value];
const startingPhotoPosition = { x: 50, y: 42 };
const placement = { room: { ...roomSettings().artPosition }, photo: { ...startingPhotoPosition } };
const adjustments = {
  room: { size: 100, angle: roomSettings().camera.angle, tilt: 0, roll: 0 },
  photo: { size: 100, angle: 0, tilt: 0, roll: 0 },
};
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

function setScene() {
  const scene = roomSettings();
  byId('wall-select').value = scene.wall;
  placement.room = { ...scene.artPosition };
  adjustments.room.angle = scene.camera.angle;
  if (mode === 'room') loadAdjustments();
  applyFinishes();
}

function applyFinishes() {
  artObject.dataset.frame = frame.value;
  const option = frameFinishes[frame.value];
  artObject.style.setProperty('--frame', option.swatch);
  artObject.style.setProperty('--frame-light', 'color-mix(in srgb, ' + option.swatch + ', white 26%)');
  artObject.style.setProperty('--frame-dark', option.edge);
  for (const button of swatches.children) button.setAttribute('aria-pressed', String(button.dataset.finish === frame.value));
  updateProductLinks();
  renderInterior();
}

function setPlacement(x, y) {
  placement[mode] = { x: clamp(x, 8, 92), y: clamp(y, 10, 89) };
  art.style.setProperty('--art-x', `${placement[mode].x}%`);
  art.style.setProperty('--art-y', `${placement[mode].y}%`);
  renderInterior();
}

function canvasDimensions() {
  if (currentArt.painting_size_cm) return currentArt.painting_size_cm;
  const ratio = currentArt.preview_aspect;
  const edge = 40 * currentArt.preview_scale;
  return ratio > 1 ? [edge, edge / ratio] : [edge * ratio, edge];
}

function updateArt() {
  renderInterior();
  if (!currentArt) return;
  const [width, height] = canvasDimensions();
  const withFrame = 4;
  const multiplier = Number(size.value) / 100;
  const ratio = (width + withFrame) / (height + withFrame);
  const photoSpan = Math.min(photoPlane.clientWidth, photoPlane.clientHeight * 1.25);
  const artWidth = (width + withFrame) * photoSpan / 233;
  art.style.setProperty('--art-width', `${artWidth * multiplier}px`);
  art.style.setProperty('--art-ratio', ratio);
  art.style.setProperty('--art-yaw', `${mode === 'photo' ? angle.value : 0}deg`);
  art.style.setProperty('--art-roll', `${roll.value}deg`);
  art.style.setProperty('--art-tilt', `${tilt.value}deg`);
  art.hidden = mode !== 'photo' || !photoUrl;
}

function renderInterior() {
  if (!renderer || mode !== 'room') return;
  renderer.render({
    room: sceneSelect.value,
    wall: byId('wall-select').value,
    light: byId('light-select').value,
    frame: frame.value,
    angle: Number(angle.value),
    close: closeView,
    scale: Number(size.value) / 100,
    art: currentArt,
    dimensions: currentArt ? canvasDimensions() : [],
    position: placement.room,
  });
}

function updateAdjustments() {
  adjustments[mode] = { size: size.value, angle: angle.value, tilt: tilt.value, roll: roll.value };
  byId('size-value').value = `${size.value}%`;
  byId('angle-value').value = `${angle.value}°`;
  byId('tilt-value').value = `${tilt.value}°`;
  byId('roll-value').value = `${roll.value}°`;
  updateArt();
}

function loadAdjustments() {
  const settings = adjustments[mode];
  size.value = settings.size;
  angle.value = settings.angle;
  tilt.value = settings.tilt;
  roll.value = settings.roll;
  updateAdjustments();
}

function setMode(next) {
  drag = undefined;
  mode = next;
  const usingPhoto = mode === 'photo';
  byId('room-mode').setAttribute('aria-pressed', String(!usingPhoto));
  byId('photo-mode').setAttribute('aria-pressed', String(usingPhoto));
  closeButton.hidden = usingPhoto || !renderer;
  roomScene.hidden = usingPhoto;
  photoScene.hidden = !usingPhoto;
  byId('room-control').hidden = usingPhoto;
  byId('room-finishes').hidden = usingPhoto;
  byId('photo-control').hidden = !usingPhoto;
  byId('photo-angles').hidden = !usingPhoto;
  byId('angle-label').textContent = usingPhoto ? 'Wall angle' : 'View angle';
  angle.min = usingPhoto ? -60 : -roomLimit;
  angle.max = usingPhoto ? 60 : roomLimit;
  byId('reset-position').disabled = usingPhoto && !photoUrl;
  byId('stage-help').textContent = usingPhoto
    ? 'Drag the painting into place. Adjust scale and tilt to match the wall.'
    : 'Drag the painting or click the wall to move it.';
  setPlacement(placement[mode].x, placement[mode].y);
  loadAdjustments();
}

function selectArtwork() {
  currentArt = products.find((item) => item.id === artworkSelect.value);
  if (!currentArt) return;
  artImage.src = currentArt.image;
  art.setAttribute('aria-label', `Move ${currentArt.title_en}. Use the arrow keys to adjust the position.`);
  byId('canvas-size').textContent = currentArt.painting_size_cm
    ? 'Canvas ' + currentArt.painting_size_cm.join(' × ') + ' cm'
    : 'Visual scale estimate';
  interiorCanvas.setAttribute('aria-label', 'Place ' + currentArt.title_en + '. Use arrow keys to move the artwork.');
  updateProductLinks();
  updateArt();
}

function updateProductLinks() {
  if (!currentArt) return;
  byId('room-product-link').href = productUrl(currentArt.id);
  byId('room-reframe-link').href = productUrl(currentArt.id) + '&finish=' + encodeURIComponent(frame.value) + '#reframe';
}

function sizeStage() {
  renderInterior();
  if (!photoUrl) return;
  const factor = Math.min(stage.clientWidth / photo.naturalWidth, stage.clientHeight / photo.naturalHeight);
  photoPlane.style.width = `${photo.naturalWidth * factor}px`;
  photoPlane.style.height = `${photo.naturalHeight * factor}px`;
  updateArt();
}

async function openPhoto() {
  const file = photoInput.files[0];
  if (!file) return;
  const request = ++photoRequest;
  photoInput.value = '';
  const message = byId('photo-message');
  message.textContent = 'Opening your photo…';
  const candidateUrl = URL.createObjectURL(file);
  const candidate = new Image();
  candidate.src = candidateUrl;
  try {
    await candidate.decode();
  } catch {
    URL.revokeObjectURL(candidateUrl);
    if (request === photoRequest) message.textContent = 'This image could not be opened. Try a JPG, PNG or WebP photo.';
    return;
  }
  if (request !== photoRequest) {
    URL.revokeObjectURL(candidateUrl);
    return;
  }
  if (photoUrl) URL.revokeObjectURL(photoUrl);
  photoUrl = candidateUrl;
  candidate.id = 'photo-background';
  candidate.alt = 'Your room';
  photo.replaceWith(candidate);
  photo = candidate;
  photoPlane.hidden = false;
  byId('photo-prompt').hidden = true;
  message.textContent = 'Photo loaded. The image stays in your browser.';
  byId('preview-status').textContent = 'Room photo loaded.';
  adjustments.photo = { size: 100, angle: 0, tilt: 0, roll: 0 };
  placement.photo = { ...startingPhotoPosition };
  setMode('photo');
  sizeStage();
}

function wallCoordinates(event) {
  const [topLeft, topRight, bottomLeft, bottomRight] = photoMarkers.map((marker) => marker.getBoundingClientRect());
  const dx1 = topRight.x - bottomRight.x;
  const dx2 = bottomLeft.x - bottomRight.x;
  const dx3 = topLeft.x - topRight.x - bottomLeft.x + bottomRight.x;
  const dy1 = topRight.y - bottomRight.y;
  const dy2 = bottomLeft.y - bottomRight.y;
  const dy3 = topLeft.y - topRight.y - bottomLeft.y + bottomRight.y;
  const determinant = dx1 * dy2 - dx2 * dy1;
  if (Math.abs(determinant) < 1) return;
  const g = (dx3 * dy2 - dx2 * dy3) / determinant;
  const h = (dx1 * dy3 - dx3 * dy1) / determinant;
  const x = event.clientX - topLeft.x;
  const y = event.clientY - topLeft.y;
  const a = topRight.x - topLeft.x + g * (topRight.x - event.clientX);
  const b = bottomLeft.x - topLeft.x + h * (bottomLeft.x - event.clientX);
  const c = topRight.y - topLeft.y + g * (topRight.y - event.clientY);
  const d = bottomLeft.y - topLeft.y + h * (bottomLeft.y - event.clientY);
  const inverse = a * d - b * c;
  if (Math.abs(inverse) < 1) return;
  return { x: 100 * (x * d - y * b) / inverse, y: 100 * (y * a - x * c) / inverse };
}

art.addEventListener('pointerdown', (event) => {
  if (event.button !== 0 || drag) return;
  const point = wallCoordinates(event);
  if (!point) return;
  drag = { id: event.pointerId, x: point.x - placement[mode].x, y: point.y - placement[mode].y };
  art.setPointerCapture(event.pointerId);
});
function movePainting(event) {
  if (event.pointerId !== drag?.id) return;
  const point = wallCoordinates(event);
  if (point) setPlacement(point.x - drag.x, point.y - drag.y);
}
art.addEventListener('pointermove', movePainting);
art.addEventListener('pointerup', movePainting);
art.addEventListener('lostpointercapture', () => { drag = undefined; });
function moveWithKeys(event) {
  const offsets = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  if (!offsets[event.key]) return;
  event.preventDefault();
  const [x, y] = offsets[event.key];
  const step = event.shiftKey ? 5 : 1;
  setPlacement(placement[mode].x + x * step, placement[mode].y + y * step);
}
art.addEventListener('keydown', moveWithKeys);
interiorCanvas.addEventListener('keydown', moveWithKeys);

let interiorDrag;
interiorCanvas.addEventListener('pointerdown', (event) => {
  if (!renderer || !currentArt || event.button !== 0 || interiorDrag) return;
  const point = renderer.wallCoordinates(event.clientX, event.clientY);
  if (!point || point.x < 0 || point.x > 100 || point.y < 0 || point.y > 100) return;
  const [width, height] = canvasDimensions();
  const scale = Number(size.value) / 100;
  const dx = point.x - placement.room.x;
  const dy = point.y - placement.room.y;
  const bounds = roomSettings().artWall;
  const halfWidth = (width + 5) * scale / (bounds.right - bounds.left) / 2;
  const halfHeight = (height + 5) * scale / (bounds.top - bounds.bottom) / 2;
  const grabbedArt = Math.abs(dx) < halfWidth && Math.abs(dy) < halfHeight;
  interiorDrag = { id: event.pointerId, dx: grabbedArt ? dx : 0, dy: grabbedArt ? dy : 0 };
  if (!grabbedArt) setPlacement(point.x, point.y);
  interiorCanvas.setPointerCapture(event.pointerId);
});
function moveInteriorPainting(event) {
  if (!renderer || event.pointerId !== interiorDrag?.id || mode !== 'room') return;
  const point = renderer.wallCoordinates(event.clientX, event.clientY);
  if (point) setPlacement(point.x - interiorDrag.dx, point.y - interiorDrag.dy);
}
interiorCanvas.addEventListener('pointermove', moveInteriorPainting);
interiorCanvas.addEventListener('pointerup', moveInteriorPainting);
interiorCanvas.addEventListener('lostpointercapture', () => { interiorDrag = undefined; });
photoPlane.addEventListener('click', (event) => {
  if (art.hidden || art.contains(event.target)) return;
  const point = wallCoordinates(event);
  if (point) setPlacement(point.x, point.y);
});

byId('room-mode').addEventListener('click', () => setMode('room'));
byId('photo-mode').addEventListener('click', () => setMode('photo'));
swatches.addEventListener('click', (event) => {
  const button = event.target.closest('button[data-finish]');
  if (!button) return;
  frame.value = button.dataset.finish;
  applyFinishes();
  updateArt();
});
closeButton.addEventListener('click', () => {
  closeView = !closeView;
  closeButton.setAttribute('aria-pressed', String(closeView));
  renderInterior();
});
byId('room-controls').addEventListener('submit', (event) => event.preventDefault());
byId('reset-position').addEventListener('click', () => {
  const position = mode === 'room' ? roomSettings().artPosition : startingPhotoPosition;
  setPlacement(position.x, position.y);
  adjustments[mode] = { size: 100, angle: mode === 'room' ? roomSettings().camera.angle : 0, tilt: 0, roll: 0 };
  loadAdjustments();
});
document.querySelector('.photo-picker').addEventListener('keydown', (event) => {
  if (event.key !== 'Enter' && event.key !== ' ') return;
  event.preventDefault();
  photoInput.click();
});
photoInput.addEventListener('change', openPhoto);
sceneSelect.addEventListener('change', setScene);
artworkSelect.addEventListener('change', selectArtwork);
for (const control of [size, angle, tilt, roll]) control.addEventListener('input', updateAdjustments);
for (const control of [byId('wall-select'), byId('light-select'), frame]) {
  control.addEventListener('change', () => { applyFinishes(); updateArt(); });
}
new ResizeObserver(sizeStage).observe(stage);

const startingRoom = data.get('scene');
if (Object.hasOwn(interiors, startingRoom)) sceneSelect.value = startingRoom;
syncRendererVisibility();
setScene();
setMode(data.get('mode') === 'photo' ? 'photo' : 'room');
try {
  const [catalog, include] = await Promise.all([getProducts(), visibility()]);
  products = catalog.filter((item) => include(item) || item.id === data.get('artwork'));
  for (const [category, label] of Object.entries(categories)) {
    const group = document.createElement('optgroup');
    group.label = label;
    for (const item of products.filter((product) => product.category === category)) group.append(new Option(item.title_en, item.id));
    artworkSelect.append(group);
  }
  artworkSelect.value = products.find((item) => item.id === data.get('artwork'))?.id
    ?? products.find((item) => item.id === 'green-branch')?.id ?? products[0]?.id ?? '';
  artworkSelect.disabled = false;
  selectArtwork();
} catch {
  byId('stage-help').textContent = 'The paintings could not be loaded. Refresh the page to try again.';
}
