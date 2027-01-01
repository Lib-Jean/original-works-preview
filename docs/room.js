import { createInteriorRenderer } from './room-renderer.js?v=3';
import { categories, getProducts, productUrl } from './catalog.js?v=4';
import { frameFinishes, fillFrameOptions } from './frames.js';
import { roomAngle, roomZoom, livingCaptureFov } from './room-camera.js';
import { livingImage, nearestLivingAngle } from './living-view.js';
import { visibility } from './review-store.js?v=2';

const byId = (id) => document.getElementById(id);
const stage = byId('room-stage');
const roomScene = byId('room-scene');
const photoScene = byId('photo-scene');
const roomPlane = byId('wall-plane');
const photoPlane = byId('photo-plane');
const world = document.querySelector('.scene-world');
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
const roomImage = byId('rendered-room');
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
if (renderer) {
  interiorCanvas.hidden = false;
  roomScene.querySelector('.scene-scale').hidden = true;
  interiorCanvas.addEventListener('webglcontextlost', () => {
    renderer = undefined;
    interiorCanvas.hidden = true;
    roomImage.hidden = true;
    stage.classList.remove('with-render');
    roomScene.querySelector('.scene-scale').hidden = false;
    updateArt();
  });
}

const lamp = '<div class="prop lamp"><span class="lamp-shade"></span><span class="lamp-stem"></span><span class="lamp-foot"></span></div>';
const plant = '<div class="prop plant"><span class="plant-stem"></span><span class="plant-leaf a"></span><span class="plant-leaf b"></span><span class="plant-leaf c"></span><span class="plant-leaf d"></span><span class="plant-pot"></span></div>';
const consoleLegs = '<span class="console-leg left"></span><span class="console-leg right"></span>';
const chair = (side) => `<div class="prop chair ${side}"><span class="chair-base"></span><span class="chair-back"></span></div>`;
const rooms = {
  living: {
    wall: 'ivory',
    furniture: `<div class="prop sofa"><span class="sofa-legs"></span><span class="sofa-back"></span><span class="sofa-cushion olive"></span><span class="sofa-cushion linen"></span><span class="sofa-seat"></span><span class="sofa-arm left"></span><span class="sofa-arm right"></span></div>${lamp}${plant}`,
  },
  dining: {
    wall: 'linen',
    furniture: `<div class="prop dining-table"><span class="dining-base"></span><span class="dining-top"></span></div>${chair('one')}${chair('two')}${plant}`,
  },
  bedroom: {
    wall: 'olive',
    furniture: `<div class="prop bed"><span class="headboard"></span><span class="bed-pillow left"></span><span class="bed-pillow right"></span><span class="bed-base"></span><span class="bed-throw"></span></div>${lamp}`,
  },
  entry: {
    wall: 'clay',
    furniture: `<div class="prop console">${consoleLegs}<span class="console-top"></span><span class="console-object"></span><span class="console-books"></span></div>${plant}`,
  },
  study: {
    wall: 'ivory',
    furniture: `<div class="prop desk">${consoleLegs}<span class="console-top"></span><span class="console-books"></span><span class="desk-monitor"></span></div>${lamp}`,
  },
};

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
roomPlane.append(art);

// Read the four projected corners so dragging follows the wall at any view angle.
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
const roomMarkers = addPlaneMarkers(roomPlane);
const photoMarkers = addPlaneMarkers(photoPlane);

let mode = 'room';
let products = [];
let currentArt;
let photoUrl;
let photoRequest = 0;
let drag;
let closeView = false;
const closeButton = byId('close-view');
const startingPlacement = { room: { x: 50, y: 34 }, photo: { x: 50, y: 42 } };
const placement = { room: { ...startingPlacement.room }, photo: { ...startingPlacement.photo } };
const adjustments = {
  room: { size: 100, angle: roomAngle, tilt: 0, roll: 0 },
  photo: { size: 100, angle: 0, tilt: 0, roll: 0 },
};
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

function setScene() {
  const room = rooms[sceneSelect.value];
  byId('room-furniture').innerHTML = room.furniture;
  byId('wall-select').value = room.wall;
  if (mode === 'room') {
    angle.min = sceneSelect.value === 'living' ? '-24' : '-27';
    angle.max = sceneSelect.value === 'living' ? '24' : '27';
  }
  applyFinishes();
}

function applyFinishes() {
  world.dataset.wall = byId('wall-select').value;
  world.dataset.light = byId('light-select').value;
  roomPlane.dataset.light = world.dataset.light;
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
  const artWidth = mode === 'room' ? (width + withFrame) * 3.45 : (width + withFrame) * photoSpan / 233;
  art.style.setProperty('--art-width', `${artWidth * multiplier}px`);
  art.style.setProperty('--art-ratio', ratio);
  art.style.setProperty('--art-yaw', `${mode === 'photo' ? angle.value : 0}deg`);
  art.style.setProperty('--art-roll', `${roll.value}deg`);
  art.style.setProperty('--art-tilt', `${tilt.value}deg`);
  art.hidden = mode === 'photo' && !photoUrl;
}

function renderInterior() {
  if (!renderer || mode !== 'room') return;
  const living = sceneSelect.value === 'living';
  const light = byId('light-select').value;
  const viewAngle = Number(angle.value);
  const backdrop = living
    ? livingImage(nearestLivingAngle(viewAngle), light)
    : 'assets/interiors/' + sceneSelect.value + '.jpg';
  if (roomImage.getAttribute('src') !== backdrop) roomImage.src = backdrop;
  const ready = roomImage.complete && roomImage.naturalWidth > 0;
  const rendered = ready && (living || viewAngle === roomAngle && light === 'daylight'
    && byId('wall-select').value === rooms[sceneSelect.value].wall);
  roomImage.hidden = !rendered;
  stage.classList.toggle('with-render', rendered || living);
  stage.classList.toggle('living-scene', living);
  const sourceCrop = living ? Math.tan(livingCaptureFov * Math.PI / 360) / Math.tan(24 * Math.PI / 180) : 1;
  roomImage.style.setProperty('--room-image-zoom', sourceCrop * (closeView ? roomZoom : 1));
  byId('stage-help').textContent = (living ? 'American living room. ' : rendered ? 'Rendered daylight. ' : 'Live 3D. ') + 'Drag or click the wall to place the painting.';
  renderer.render({
    room: sceneSelect.value,
    wall: byId('wall-select').value,
    light,
    frame: frame.value,
    angle: viewAngle,
    close: closeView,
    rendered,
    scale: Number(size.value) / 100,
    art: currentArt,
    dimensions: currentArt ? canvasDimensions() : [],
    position: placement.room,
  });
}

function updateAdjustments() {
  adjustments[mode] = { size: size.value, angle: angle.value, tilt: tilt.value, roll: roll.value };
  world.style.setProperty('--camera-angle', `${adjustments.room.angle}deg`);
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
  if (usingPhoto) stage.classList.remove('with-render', 'living-scene');
  byId('room-control').hidden = usingPhoto;
  byId('room-finishes').hidden = usingPhoto;
  byId('photo-control').hidden = !usingPhoto;
  byId('photo-angles').hidden = !usingPhoto;
  byId('angle-label').textContent = usingPhoto ? 'Wall angle' : 'View angle';
  const living = sceneSelect.value === 'living';
  angle.min = usingPhoto ? '-60' : living ? '-24' : '-27';
  angle.max = usingPhoto ? '60' : living ? '24' : '27';
  byId('reset-position').disabled = usingPhoto && !photoUrl;
  byId('stage-help').textContent = usingPhoto
    ? 'Drag the painting into place. Adjust scale and tilt to match the wall.'
    : 'Drag the painting or click the wall to move it.';
  (usingPhoto ? photoPlane : roomPlane).append(art);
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
  stage.style.setProperty('--room-scale', Math.max(stage.clientWidth / 920, stage.clientHeight / 615));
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
  placement.photo = { ...startingPlacement.photo };
  setMode('photo');
  sizeStage();
}

function wallCoordinates(event) {
  const markers = mode === 'room' ? roomMarkers : photoMarkers;
  const [topLeft, topRight, bottomLeft, bottomRight] = markers.map((marker) => marker.getBoundingClientRect());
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
  const grabbedArt = Math.abs(dx) < (width + 5) * scale / 8.12 && Math.abs(dy) < (height + 5) * scale / 4.02;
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
for (const plane of [roomPlane, photoPlane]) {
  plane.addEventListener('click', (event) => {
    if (art.hidden || art.contains(event.target)) return;
    const point = wallCoordinates(event);
    if (point) setPlacement(point.x, point.y);
  });
}

byId('room-mode').addEventListener('click', () => setMode('room'));
byId('photo-mode').addEventListener('click', () => setMode('photo'));
roomImage.addEventListener('load', renderInterior);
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
  setPlacement(startingPlacement[mode].x, startingPlacement[mode].y);
  adjustments[mode] = { size: 100, angle: mode === 'room' ? roomAngle : 0, tilt: 0, roll: 0 };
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
if (Object.hasOwn(rooms, startingRoom)) sceneSelect.value = startingRoom;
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
