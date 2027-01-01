export const lighting = {
  daylight: { position: [-7.1, 6.2, 5.5], color: [1, .87, .65], ambient: .69, intensity: 1.22, glow: .04 },
  overcast: { position: [-7.8, 6.6, 4.4], color: [.78, .87, 1], ambient: .79, intensity: .53, glow: .04 },
  evening: { position: [-7.4, 4.1, 3.4], color: [.65, .74, .95], ambient: .40, intensity: .22, glow: 1.04 },
};

export const interiors = {
  entry: {
    wall: 'ivory', width: 2.7, depth: 5.25, ceiling: 2.72,
    camera: { distance: 4.82, sweep: .87, height: 1.58, aimX: .08, aimY: 1.17, aimZ: .20, fov: 52, angle: -16 },
    artWall: { left: .28, right: 1.10, top: 2.41, bottom: 1.17 }, artPosition: { x: 56, y: 36 },
    sun: [.30, 3.6, -5.2], window: [-.63, 2.09, -.13], lamp: [0, 2.56, 1.37], glow: .66,
  },
  bedroom: {
    wall: 'ivory', width: 5.55, depth: 6.55, ceiling: 2.93,
    camera: { distance: 5.83, sweep: 1.86, height: 1.63, aimX: -.12, aimY: 1.20, aimZ: .38, fov: 49, angle: -10 },
    artWall: { left: -.73, right: 1.59, top: 2.62, bottom: 1.14 }, artPosition: { x: 58, y: 42 },
    sun: [7.1, 5.6, 5.8], window: [2.86, 1.67, 2.65], lamp: [-.27, 1.21, .59], glow: .80,
  },
  study: {
    wall: 'ivory', width: 4.77, depth: 5.75, ceiling: 2.81,
    camera: { distance: 5.05, sweep: 1.74, height: 1.71, aimX: .06, aimY: 1.23, aimZ: .48, fov: 50, angle: 20 },
    artWall: { left: -.34, right: 2.04, top: 2.53, bottom: 1.05 }, artPosition: { x: 53, y: 38 },
    sun: [-6.6, 5.1, 5.0], window: [-2.46, 1.65, 2.10], lamp: [-1.62, 1.48, 2.19], glow: .63,
  },
  dining: {
    wall: 'linen', width: 6.47, depth: 7.05, ceiling: 3.23,
    camera: { distance: 6.27, sweep: 2.26, height: 1.77, aimX: .10, aimY: 1.31, aimZ: .67, fov: 49, angle: -22 },
    artWall: { left: -2.39, right: 1.60, top: 2.89, bottom: 1.11 }, artPosition: { x: 35, y: 46 },
    sun: [7.4, 6.2, 5.6], window: [3.28, 1.85, 2.62], lamp: [.39, 2.12, 2.85], glow: .83,
  },
};

const wallColors = { ivory: 'e4ddd0', linen: 'd4c7b4', olive: 'a4a78d', clay: 'd5b09d' };
const oak = 'a4784f';
const walnut = '745032';
const trim = 'e2d9c9';
const linen = 'd8cdb7';
const shades = ['a97853', 'ae7f54', 'a87952', 'b68a62', 'ac8058', '9f704d', 'b08358'];
const bindings = ['674840','9c784f','637875','97856d','364d56','a46b57','6e754d','bfb39c','908a72'];
const greens = ['82926f','64794e','9da67d','748657','acb787'];

function noise(index) {
  const result = Math.sin(index * 12.9898 + 78.233) * 43758.5453;
  return result - Math.floor(result);
}

export function buildInterior(room, wall, light) {
  const config = interiors[room] ?? interiors.dining;
  const { width, depth, ceiling } = config;
  const edge = width / 2;
  const objects = [];
  const shape = (kind, at, scale, color, material = 0, extra = {}) =>
    objects.push({ kind, at, scale, color, material, ...extra });
  const box = (at, scale, color, material, extra) => shape('box', at, scale, color, material, extra);
  const bevel = (at, scale, color, material, extra) => shape('round', at, scale, color, material, extra);
  const ellipsoid = (at, scale, color, material, extra) => shape('ball', at, scale, color, material, extra);
  const cylinder = (at, scale, color, material, extra) => shape('cylinder', at, scale, color, material, extra);
  const plaster = wallColors[wall] ?? wallColors[config.wall];
  const evening = light === 'evening';
  const softLight = evening ? .92 : .22;
  const background = { cast: false };
  const surround = { cast: false, emission: .11 };

  function rod(from, to, thickness, color, material = 0, extra) {
    const diff = to.map((value, index) => value - from[index]);
    cylinder(from.map((value, index) => value + diff[index] / 2), [thickness, Math.hypot(...diff), thickness], color, material,
      { turn: Math.atan2(diff[0], diff[2]), tilt: Math.atan2(Math.hypot(diff[0], diff[2]), diff[1]), ...extra });
  }

  function backSegment(left, right, bottom = 0, top = ceiling) {
    box([(left + right) / 2, (bottom + top) / 2, -.09], [right - left, top - bottom, .18], plaster, 4);
  }

  function sideSegment(sign, front, back, bottom = 0, top = ceiling) {
    if (back > front && top > bottom) {
      box([sign * edge, (bottom + top) / 2, (front + back) / 2], [.19, top - bottom, back - front], plaster, 4);
    }
  }

  function sideWindow(sign, start, end, sill, head, panes, trimColor, transom = false) {
    sideSegment(sign, 0, start);
    sideSegment(sign, end, depth);
    sideSegment(sign, start, end, 0, sill);
    sideSegment(sign, start, end, head, ceiling);
    const x = sign * (edge - .085);
    const height = head - sill;
    const span = end - start;
    for (const y of [sill, head]) box([x, y, (start + end) / 2], [.23, .085, span + .15], trimColor, 1);
    for (let index = 0; index <= panes; index++) {
      const z = start + span * index / panes;
      box([x, (sill + head) / 2, z], [.17, height, index === 0 || index === panes ? .095 : .048], trimColor, 1);
      if (sill < .25 && index > 0 && index < panes) {
        box([x - sign * .09, 1.04, z + .095], [.025, .13, .019], 'a28659');
      }
    }
    if (transom) {
      const middle = head - .32;
      box([x, middle, (start + end) / 2], [.15, .052, span], trimColor, 1);
    }
    if (sill < .25) {
      for (const offset of [0, .033, .066]) box([x - sign * offset, .009, (start + end) / 2], [.018, .013, span], '78664f', 1);
    }
    garden(sign, start, end);
  }

  function garden(sign, start, end) {
    const span = end - start;
    const mid = (start + end) / 2;
    const sky = evening ? '8a9ba5' : light === 'overcast' ? 'dce2dc' : 'e4eadd';
    box([sign * (edge + 7.3), 3.5, mid], [.06, 8, 18], sky, 19, { cast: false, emission: .51 });
    box([sign * (edge + 4.5), -.20, mid], [9, .18, span + 11], '828866', 4, surround);
    box([sign * (edge + .81), -.07, mid], [1.5, .11, span + 1.03], 'afa290', 4, surround);
    for (let index = 0; index < Math.ceil(span / .19); index++) {
      box([sign * (edge + .80), -.005, start + index * .19], [1.44, .03, .177], shades[index % shades.length], 1, surround);
    }
    const fence = sign * (edge + 4.48);
    for (const y of [.40, .97]) box([fence, y, mid], [.08, .075, span + 4.75], '9a896b', 1, surround);
    for (let index = 0; index < 15; index++) {
      box([fence, .67, start - 2.22 + index * (span + 4.4) / 14], [.083, 1.39, .085], '978972', 1, surround);
    }
    for (let index = 0; index < 20; index++) {
      const z = start - 1.4 + index * (span + 2.8) / 19;
      const x = sign * (edge + 3.5 + noise(index * 3) * .56);
      const y = .49 + noise(index + 12) * .52;
      ellipsoid([x, y, z], [1.25, 1.22 + noise(index + 22) * 1.06, 1.13], greens[index % greens.length], 4, surround);
    }
    const treeX = sign * (edge + 2.9);
    const treeZ = mid - span * .25;
    const crown = [treeX + sign * .08, 2.32, treeZ + .04];
    rod([treeX, -.04, treeZ], crown, .15, '6d604c', 1, background);
    for (let index = 0; index < 15; index++) {
      const angle = index * 2.4;
      const spread = .48 + noise(index + 63) * 1.23;
      const end = [treeX + Math.cos(angle) * spread, 2.27 + noise(index + 71) * 1.63, treeZ + Math.sin(angle) * spread];
      rod([crown[0], 1.35 + noise(index + 37) * .82, crown[2]], end, .033, '776955', 1, background);
      for (let cluster = 0; cluster < 5; cluster++) {
        const t = index * 15 + cluster;
        ellipsoid([end[0] + (noise(t) - .5) * .73, end[1] + (noise(t + 9) - .34) * .53, end[2] + (noise(t + 16) - .5) * .71],
          [.39 + noise(t + 23) * .44, .26 + noise(t + 47) * .27, .37 + noise(t + 11) * .42], greens[t % greens.length], 4, surround);
      }
    }
  }

  function floor() {
    box([0, -.078, depth / 2], [width, .15, depth + .15], '785d45', 1);
    const lanes = Math.round(width / (room === 'entry' ? .142 : .22));
    const board = width / lanes;
    for (let i = 0; i < lanes; i++) {
      const left = -edge + i * board;
      for (let j = 0, start = 0; start < depth; j++) {
        const length = Math.min(depth - start, .91 + noise(i * 11 + j * 37 + 7) * 1.33);
        box([left + board / 2, -.014, start + length / 2], [board - .003, .028, Math.max(.002, length - .004)], shades[Math.floor(noise(i + j * 51) * shades.length)], 1);
        start += length;
      }
    }
  }

  function trimBack(x, width) {
    box([x, .067, .026], [width, .13, .051], trim, 1);
    box([x, .134, .026], [width, .021, .065], trim, 1);
  }

  function textile(x, z, width, depth, color, material = 3) {
    bevel([x, .015, z], [width, .028, depth], color, material);
  }

  function leggedTop(x, y, z, width, depth, depthOfTop, color, legs = color) {
    bevel([x, y, z], [width, depthOfTop, depth], color, 1);
    for (const dx of [-1, 1]) for (const dz of [-1, 1]) {
      const [ax, az] = [x + dx * (width / 2 - .092), z + dz * (depth / 2 - .074)];
      rod([ax + dx * .018, .018, az + dz * .018], [ax, y - depthOfTop / 2 + .012, az], .059, legs, 1);
    }
  }

  function millwork(x, z, width, height, depth, count, color) {
    bevel([x, .09 + height / 2, z], [width, height, depth], color, 1);
    bevel([x, height + .10, z], [width + .035, .053, depth + .04], color, 1);
    box([x, .057, z], [width - .08, .118, depth - .075], '694e3b', 1);
    const bay = width / count;
    for (let index = 0; index < count; index++) {
      const center = x - width / 2 + bay * (index + .5);
      const face = z + depth * .5;
      box([center, .09 + height / 2, face], [bay - .011, height - .041, .030], color, 1);
      box([center, .09 + height / 2, face + .018], [bay - .07, height - .10, .018], color, 1);
      cylinder([center + bay * .32, height * .58 + .09, face + .042], [.031, .036, .031], 'aa8b5b', 0, { tilt: Math.PI / 2 });
    }
    return height + .129;
  }

  function bookStack(x, y, z, count, seed = 0) {
    for (let i = 0; i < count; i++) {
      const width = .235 + noise(i + seed) * .11;
      const turn = (noise(i + seed + 23) - .5) * .26;
      bevel([x + i * .008, y + .014 + i * .029, z], [width, .029, .192], bindings[(i + seed) % bindings.length], 8, { turn });
      box([x + i * .008, y + .014 + i * .029, z + .045], [width * .95, .017, .106], 'ded1af', 8, { turn });
    }
  }

  function bookRow(x, y, z, width, seed) {
    let space = 0;
    for (let i = 0; i < 26 && space < width - .056; i++) {
      const w = Math.min(.024 + noise(i + seed) * .046, width - space);
      const h = .17 + noise(i * 2 + seed) * .13;
      const center = x + space + w / 2;
      box([center, y + h / 2, z], [w, h, .159], bindings[(i + seed) % bindings.length], 8);
      if (i % 2 === 0) box([center, y + h * .73, z + .082], [w * .70, .012, .004], 'c7b38c', 8, background);
      space += w + .008;
    }
  }

  function dish(x, y, z, width, color) {
    shape('cup', [x, y + width * .10, z], [width, width * .21, width], color, 6);
  }

  function tableLamp(x, y, z, h) {
    cylinder([x, y + .026, z], [h * .39, .05, h * .39], '7f674c', 1);
    cylinder([x, y + h * .40, z], [.023, h * .79, .023], '9a7c52');
    shape('coneShade', [x, y + h * .81, z], [h * .59, h * .43, h * .59], 'e5cdaa', 5, { emission: softLight, cast: false });
  }

  function pendant(x, z, bottom, width) {
    const height = width * .70;
    const top = bottom + height;
    cylinder([x, (top + ceiling) / 2, z], [.012, ceiling - top, .012], '544638');
    cylinder([x, ceiling - .023, z], [.10, .044, .10], '6e6252');
    shape('coneShade', [x, bottom + height / 2, z], [width, height, width], 'e6cca8', 5, { emission: softLight, cast: false });
    cylinder([x, bottom + .014, z], [width * .73, .012, width * .73], 'ebd7b6', 5, { emission: softLight, cast: false });
  }

  box([0, ceiling + .066, depth / 2], [width + .25, .14, depth + .16], 'e6dfd0', 4, background);
  // The camera stays inside the room. These returns close off the peripheral view at either angle.
  box([0, ceiling / 2, depth + .11], [width + .20, ceiling, .18], plaster, 4);
  floor();

  if (room === 'entry') {
    const door = -.61;
    const opening = 1.09;
    backSegment(-edge, door - opening / 2);
    backSegment(door + opening / 2, edge);
    backSegment(door - opening / 2, door + opening / 2, 2.24);
    const passage = [1.92, 2.91];
    sideSegment(-1, 0, passage[0]);
    sideSegment(-1, passage[1], depth);
    sideSegment(-1, ...passage, 2.14);
    box([-1.97, -.018, 2.41], [1.25, .037, 1.085], '927857', 1);
    box([-2.49, 1.36, 2.41], [.16, 2.72, 1.46], 'bbaa92', 4);
    box([-1.97, 1.36, 1.84], [1.25, 2.72, .16], 'c2b39e', 4);
    for (const z of passage) {
      box([-edge + .104, 1.087, z], [.109, 2.174, .101], trim, 1);
    }
    box([-edge + .104, 2.171, 2.415], [.109, .090, 1.09], trim, 1);
    for (const [from, to] of [[0, passage[0]], [passage[1], depth]]) {
      box([-edge + .11, .066, (from + to) / 2], [.058, .13, to - from], trim, 1);
    }
    sideSegment(1, 0, depth);
    trimBack(.71, 1.19);
    box([edge - .11, .066, depth / 2], [.058, .13, depth], trim, 1);
    for (const side of [-1, 1]) {
      box([door + side * .56, 1.16, .045], [.105, 2.32, .105], trim, 1);
      box([door + side * .523, 1.13, .085], [.030, 2.25, .040], 'f1e5d2', 4);
    }
    box([door, 2.276, .053], [1.22, .106, .12], trim, 1);
    box([door, .027, .074], [1.03, .046, .27], '8e785d', 1);
    const red = '6f2e36';
    box([door, .916, .018], [1.01, 1.79, .078], red, 4);
    box([door, 2.139, .018], [1.01, .18, .078], red, 1);
    for (let i = 0; i < 5; i++) box([door - .488 + i * .244, 1.951, .021], [.049, .254, .084], red, 1);
    box([door, 1.949, -.24], [1.00, .31, .042], evening ? '8191a0' : 'd9e2db', 0, { cast: false, emission: evening ? .20 : .88 });
    for (const y of [.45, 1.26]) for (const x of [door - .237, door + .237]) {
      bevel([x, y, .06], [.36, .67, .041], '603039', 4);
      box([x, y, .084], [.293, .586, .012], '71313a', 4);
    }
    for (const y of [.89, 1.068]) ellipsoid([door + .421, y, .087], [.061, .062, .07], 'ae8e53');
    bevel([door, .93, .071], [.243, .066, .015], '947448', 0);
    box([door, .93, .081], [.192, .026, .009], '45332b');
    textile(-.22, 2.58, .98, 3.30, 'afa085', 15);
    textile(door, .31, .82, .37, '8a7254', 3);
    leggedTop(.98, .464, 2.46, .48, 1.86, .072, 'ad845d');
    bevel([.98, .135, 2.46], [.420, .033, 1.70], '957253', 1);
    for (let pair = 0; pair < 4; pair++) for (const side of [-1, 1]) {
      const z = 1.83 + pair * .37 + side * .075;
      const color = ['544742', '575f61', '383a3b', 'c2ac90'][pair];
      bevel([.924, .173, z], [.252, .028, .131], 'c4b9ab', 6);
      bevel([.904, .213, z], [.224, .075, .126], color, 3);
      bevel([.984, .251, z], [.112, .081, .119], color, 3);
    }
    box([edge - .115, 1.53, 2.32], [.051, .107, 1.75], 'a57c55', 1);
    for (let index = 0; index < 5; index++) {
      const z = 1.59 + index * .36;
      rod([edge - .12, 1.54, z], [edge - .23, 1.575, z], .026, '8b785a');
      if (index === 4) continue;
      const colors = ['a1824c', '495e73', 'aa8e89', 'c6b49b'];
      bevel([edge - .24, 1.14 + index % 2 * .06, z], [.14, .69 - index * .042, .285], colors[index], 2, { tilt: .06 * (index + 1) });
      if (index < 2) bevel([edge - .22, 1.20, z + .12], [.105, .62, .067], colors[index], 2, { tilt: -.13 });
      else bevel([edge - .338, 1.08, z], [.075, .22, .235], index === 2 ? 'c6a7a1' : 'bca98f', 3);
    }
    box([1.05, 2.04, 2.35], [.47, .055, 1.82], oak, 1);
    for (const z of [1.76, 2.95]) rod([1.30, 1.83, z], [.9, 2.025, z], .035, oak, 1);
    for (let i = 0; i < 3; i++) {
      const z = 1.79 + i * .55;
      bevel([1.065, 2.23, z], [.365, .32, .466], '9a754e', 16);
      bevel([1.065, 2.392, z], [.393, .041, .487], 'ab855a', 16);
      bevel([.875, 2.253, z], [.02, .044, .109], '6f573e', 3);
    }
    dish(1.0, .51, 1.81, .174, '8d7050');
    bookStack(1.0, .504, 3.08, 2, 3);
    rod([1.08, .018, .45], [1.13, .88, .42], .023, '514c46');
    bevel([1.112, .405, .43], [.076, .67, .079], '6e6461', 3, { tilt: -.05 });
    ellipsoid([0, ceiling - .092, 1.37], [.34, .17, .34], 'e7d9bc', 5, { cast: false, emission: softLight });
    cylinder([0, ceiling - .027, 1.37], [.40, .053, .40], 'b4a18a');
  }

  if (room === 'bedroom') {
    backSegment(-edge, edge);
    sideSegment(-1, 0, depth);
    sideWindow(1, .52, 5.5, .055, 2.75, 4, '795636');
    trimBack(0, width - .18);
    for (let z = .26; z <= depth; z += .74) {
      bevel([0, 2.82, z], [width - .03, .20, .145], '795031', 1, background);
    }
    textile(-.71, 2.15, 3.63, 3.75, '6b8097', 17);
    bevel([-1.31, .21, 1.58], [1.84, .38, 2.11], '77523a', 1);
    bevel([-1.31, .68, .36], [1.98, 1.25, .13], 'a98057', 1);
    bevel([-1.31, .435, 1.58], [1.79, .25, 2.06], 'd6cbb7', 2);
    shape('duvet', [-1.31, .462, 1.82], [2.05, .38, 1.83], linen, 2);
    for (const x of [-1.73, -.90]) {
      bevel([x, .673, .69], [.75, .225, .46], 'd1c3ac', 2, { tilt: -.23, turn: x < -1 ? .12 : -.09 });
      bevel([x + .06, .724, .58], [.54, .16, .32], x < -1 ? 'bfb19e' : 'ded1b9', 2, { tilt: -.30 });
    }
    const bedside = millwork(-.175, .52, .53, .44, .49, 1, 'a47c57');
    tableLamp(-.28, bedside, .60, .49);
    bookStack(-.065, bedside, .575, 2, 3);
    const closet = millwork(1.98, .32, 1.35, 2.30, .57, 3, '997452');
    box([1.98, closet + .013, .34], [1.46, .052, .62], 'a17b59', 1);
    for (const x of [1.53, 1.98, 2.43]) {
      bevel([x, .96, .629], [.335, 1.58, .025], 'a17c59', 1);
      rod([x + .131, .948, .646], [x + .131, 1.16, .646], .019, '736049');
    }
    box([-.89, .19, 3.11], [1.42, .265, .32], '8f6e52', 1);
    bevel([-.89, .342, 3.11], [1.44, .117, .36], 'ad9d87', 2);
    bookStack(-1.21, .409, 3.12, 2, 8);
  }

  if (room === 'study') {
    backSegment(-edge, edge);
    sideWindow(-1, .50, 4.90, .21, 2.63, 3, '6e6756');
    sideSegment(1, 0, depth);
    trimBack(.18, width - .40);
    const rackX = -1.39;
    const shelfDepth = .32;
    for (const x of [rackX - .71, rackX + .71]) box([x, 1.23, .28], [.041, 2.29, shelfDepth], '967352', 1);
    box([rackX, 1.23, .13], [1.43, 2.29, .033], '826848', 1);
    for (const [tier, y] of [.16, .52, .87, 1.23, 1.58, 1.94, 2.31].entries()) {
      box([rackX, y, .28], [1.43, .035, shelfDepth], 'a48159', 1);
      if (tier < 5) {
        bookRow(rackX - .65, y + .022, .285, tier % 2 ? 1.26 : .91, tier + 2);
        if (tier % 2 === 0) bookStack(rackX + .47, y + .026, .29, 4, tier + 2);
      }
    }
    const deskY = .76;
    leggedTop(-.56, deskY, 2.04, 1.96, .82, .060, 'ae8658');
    bevel([-1.28, deskY, 1.24], [.51, .060, .85], 'ae8658', 1);
    for (const x of [-1.47, -1.09]) rod([x, .012, .847], [x, .731, .847], .043, '8f6948', 1);
    const screenX = -.73;
    const screenZ = 1.82;
    bevel([screenX, 1.128, screenZ], [.65, .405, .042], '3b3f3e', 0);
    box([screenX, 1.13, screenZ + .025], [.606, .343, .007], '37434a', 18, { emission: evening ? .055 : .017 });
    bevel([screenX, .919, screenZ - .006], [.043, .226, .06], '747775');
    bevel([screenX, .807, screenZ + .06], [.221, .026, .168], '656760');
    bevel([screenX, .8, 2.23], [.397, .023, .137], 'd0cfbf', 6);
    for (let row = 0; row < 4; row++) for (let key = 0; key < 13; key++) {
      box([screenX - .173 + key * .029, .813, 2.188 + row * .025], [.025, .004, .019], 'e1ded0', 8, background);
    }
    ellipsoid([-.37, .815, 2.25], [.071, .035, .108], 'd6d2c1', 6);
    bevel([.25, .283, 1.83], [.195, .492, .37], '474941', 0);
    for (let i = 0; i < 5; i++) box([.25, .425 - i * .015, 2.017], [.122, .005, .006], '65675c');
    const lampFoot = [-1.36, .824, 2.23];
    cylinder(lampFoot, [.173, .041, .173], '78674f', 0);
    rod(lampFoot, [-1.50, 1.207, 2.26], .022, '8a7456');
    rod([-1.50, 1.207, 2.26], [-1.28, 1.493, 2.19], .021, '8a7456');
    ellipsoid([-1.28, 1.496, 2.19], [.032, .032, .032], 'ae9877');
    shape('coneShade', [-1.154, 1.433, 2.193], [.193, .121, .186], 'a79371', 5, { turn: .2, tilt: -.55, emission: softLight, cast: false });
    bookStack(-1.20, .80, 1.22, 4, 4);
    dish(.12, .79, 2.20, .126, 'a4967c');
    shape('cup', [-1.0, .831, 2.26], [.078, .09, .078], '8e716e', 6);
    const chairX = -.61;
    const chairZ = 2.81;
    cylinder([chairX, .30, chairZ], [.043, .40, .043], '676455');
    for (let i = 0; i < 5; i++) {
      const theta = i / 5 * Math.PI * 2;
      const to = [chairX + Math.cos(theta) * .28, .048, chairZ + Math.sin(theta) * .28];
      rod([chairX, .105, chairZ], to, .034, '7b7866');
      ellipsoid(to, [.062, .071, .061], '363936');
    }
    bevel([chairX, .513, chairZ], [.506, .111, .474], '8d8b70', 2);
    for (const x of [chairX - .166, chairX + .166]) rod([x, .49, chairZ + .16], [x, .88, chairZ + .252], .027, '888373');
    bevel([chairX, .874, chairZ + .239], [.479, .306, .119], '929078', 2, { tilt: .14 });
    bookStack(.43, .015, 2.43, 8, 4);
    cylinder([1.42, .393, 3.21], [.46, .07, .43], '9b7453', 1);
    for (const x of [1.28, 1.56]) rod([x, .02, 3.21], [1.42 + (x - 1.42) * .74, .36, 3.21], .056, walnut, 1);
    bookStack(1.42, .435, 3.21, 2, 7);
  }

  if (room === 'dining') {
    backSegment(-edge, edge);
    sideSegment(-1, 0, depth);
    sideWindow(1, .24, 6.37, .06, 3.00, 5, '775136', true);
    trimBack(-.04, width - .24);
    const counter = millwork(-.10, .388, 3.87, .73, .63, 6, '9e7652');
    tableLamp(-1.83, counter, .46, .56);
    dish(-.73, counter, .44, .30, '5a543f');
    bookStack(-1.23, counter, .413, 3, 4);
    shape('vase', [1.44, counter + .14, .41], [.27, .29, .25], 'bba88c', 6);
    dish(1.80, counter, .45, .31, '998477');
    const center = [.43, .76, 2.75];
    // Beveled ellipse and tapered timber legs rather than a pedestal.
    cylinder(center, [3.15, .082, 1.31], '936743', 1, { turn: .23 });
    for (const dx of [-.91, .91]) for (const dz of [-.36, .36]) {
      const turn = .23;
      const [x, z] = [center[0] + dx * Math.cos(turn) + dz * Math.sin(turn), center[2] - dx * Math.sin(turn) + dz * Math.cos(turn)];
      rod([x + Math.sign(dx) * .06, 0, z + Math.sign(dz) * .06], [x, .73, z], .071, walnut, 1);
    }
    bevel([.38, .805, 2.77], [1.21, .013, .32], '9e8c74', 3, { turn: .23 });
    dish(.54, .814, 2.75, .36, '675347');
    shape('vase', [.08, .957, 2.83], [.164, .284, .161], 'afa188', 6);
    for (const [x, z] of [[.97, 2.52], [-.27, 2.59], [.9, 2.94]]) {
      dish(x, .816, z, .17, 'd4c9b5');
    }
    const chair = (x, z, turn) => {
      const at = (dx, y, dz) => [x + dx * Math.cos(turn) + dz * Math.sin(turn), y, z - dx * Math.sin(turn) + dz * Math.cos(turn)];
      for (const dx of [-.195, .195]) for (const dz of [-.18, .19]) {
        rod(at(dx * 1.05, .016, dz * 1.12), at(dx, .468, dz), .043, walnut, 1);
      }
      bevel(at(0, .47, 0), [.479, .07, .459], '866142', 1, { turn });
      bevel(at(0, .516, .004), [.443, .045, .407], '595249', 2, { turn });
      for (const dx of [-.205, .205]) rod(at(dx, .44, -.194), at(dx, .932, -.246), .047, walnut, 1);
      bevel(at(0, .825, -.23), [.465, .167, .063], '865f41', 1, { turn, tilt: -.14 });
    };
    for (const [x, z, yaw] of [[-.56, 1.88, .24], [.39, 1.71, .21], [1.24, 1.60, .12], [-.37, 3.66, 3.23], [.58, 3.55, 3.41], [1.52, 3.46, 3.49], [2.34, 2.43, -1.32]]) {
      chair(x, z, yaw);
    }
    pendant(-.56, 2.91, 2.09, .57);
    pendant(.40, 2.73, 2.07, .54);
    pendant(1.33, 2.54, 2.11, .52);
  }
  return objects;
}
