export const lighting = {
  daylight: { position: [-7.1, 6.2, 5.5], color: [1, .87, .65], ambient: .69, intensity: 1.22, glow: .04 },
  overcast: { position: [-7.8, 6.6, 4.4], color: [.78, .87, 1], ambient: .79, intensity: .53, glow: .04 },
  evening: { position: [-7.4, 4.1, 3.4], color: [.65, .74, .95], ambient: .40, intensity: .22, glow: 1.04 },
};

const wallColors = { ivory: 'e4dccd', linen: 'd4c4ae', olive: 'a5a58b', clay: 'd3ae98' };
const oak = 'a9764d';
const walnut = '775038';
const warmWood = '9a6746';
const iron = '494d45';
const ivory = 'e2d5bc';
const olive = '74764c';
const bookColors = ['8c5a3b', '9b993e', '666d69', 'd8c6a9', '3f5252', 'ac7a64', 'a7977b', 'e5dac2', '6f493b', '5f6b48'];
const planks = ['a47149', 'aa754c', 'b27d50', 'ac794f', 'b68456', 'b18158', 'a16d44', 'ac7951'];

function noise(index) {
  const value = Math.sin(index * 12.9898 + 78.233) * 43758.5453;
  return value - Math.floor(value);
}

export function buildInterior(room, wall, light) {
  const objects = [];
  const shape = (kind, at, scale, color, material = 0, extra = {}) =>
    objects.push({ kind, at, scale, color, material, ...extra });
  const box = (at, scale, color, material, extra) => shape('box', at, scale, color, material, extra);
  const round = (at, scale, color, material, extra) => shape('round', at, scale, color, material, extra);
  const cylinder = (at, scale, color, material, extra) => shape('cylinder', at, scale, color, material, extra);
  const plaster = wallColors[wall];

  // The left window is an opening between wall meshes. The sash, sill,
  // boards and mullions all cast their own shadows into the room.
  box([0, 1.68, -.11], [6.28, 3.4, .22], plaster, 4);
  box([3.15, 1.68, 3.8], [.21, 3.4, 7.8], plaster, 4);
  box([0, 3.48, 3.8], [6.49, .26, 7.85], 'e2d9c5', 4, { cast: false });
  box([-3.15, .47, 3.55], [.22, .94, 7.2], plaster, 4);
  box([-3.15, 3.16, 3.55], [.22, .41, 7.2], plaster, 4);
  box([-3.15, 1.95, .4], [.22, 2.18, .92], plaster, 4);
  box([-3.15, 1.95, 6.4], [.22, 2.18, 1.94], plaster, 4);
  box([-3.08, .94, 3.16], [.32, .075, 4.68], walnut, 1);
  box([-3.06, 2.94, 3.16], [.20, .085, 4.66], walnut, 1);
  for (let panel = 0; panel < 5; panel++) {
    box([-3.07, 1.94, .87 + panel * 1.13], [.12, 1.98, .055], warmWood, 1);
  }
  box([-3.04, 1.42, 3.16], [.13, .048, 4.58], warmWood, 1);
  for (let panel = 0; panel < 4; panel++) {
    box([-3.12, 2.62, 1.435 + panel * 1.13], [.045, .60, 1.07], 'cbb584', 3, { cast: false, emission: .15 });
  }
  box([0, .065, .028], [6.11, .13, .055], 'b8a88c', 1);
  box([3.025, .065, 3.6], [.055, .13, 7.2], 'b8a88c', 1);
  box([-3.025, .065, 3.6], [.055, .13, 7.2], 'b8a88c', 1);

  const sky = light === 'evening' ? '73808b' : light === 'overcast' ? 'd6ddd5' : 'dde0c3';
  box([-8, 2.7, 3.4], [.05, 6.8, 12], sky, 0, { cast: false, emission: .48 });
  box([-5.9, -.33, 3.1], [5.3, .19, 10.8], '7d865b', 4, { cast: false, emission: .15 });
  for (let i = 0; i < 19; i++) {
    const height = .58 + noise(i * 3 + 2) * 1.42;
    const x = -3.7 - noise(i + 28) * 3.1;
    const z = .32 + noise(i + 53) * 6.3;
    shape('ball', [x, height - .08, z], [1.15, height, .9], ['8e9165', '9b9f72', '707d5a', 'b8bd92'][i % 4], 4, { cast: false, emission: .26 });
  }
  for (let i = 0; i < 5; i++) {
    const z = .85 + i * 1.28;
    cylinder([-5.3, 1.25, z], [.15, 3.2, .15], '786e4c', 1, { cast: false });
    shape('ball', [-5.35, 2.79, z], [1.5, 1.7, 1.65], i % 2 ? '97a57a' : '78865d', 4, { cast: false, emission: .24 });
  }

  box([0, -.12, 3.6], [6.23, .18, 7.3], '68412c', 1);
  for (let lane = 0; lane < 20; lane++) {
    const x = -3.0 + lane * .315;
    let start = 0;
    for (let segment = 0; start < 7.15; segment++) {
      const length = Math.min(7.2 - start, .81 + 1.24 * noise(lane * 11 + segment * 17));
      const color = planks[Math.floor(noise(lane + segment * 39 + 7) * planks.length)];
      box([x, -.031, start + length / 2], [.309, .058, length - .006], color, 1);
      start += length;
    }
  }
  if (room === 'living' || room === 'study') {
    for (let z = .25; z < 6; z += 1.22) {
      box([0, 3.26, z], [6.15, .17, .108], room === 'study' ? 'd6c7ae' : walnut, room === 'study' ? 4 : 1, { cast: false });
    }
  }

  function rug(x, z, w, d, color) {
    round([x, .011, z], [w, .026, d], color, 3);
    for (const side of [-1, 1]) {
      box([x + side * (w / 2 - .065), .027, z], [.037, .005, d - .12], 'a9896b', 3, { cast: false });
      box([x, .027, z + side * (d / 2 - .065)], [w - .11, .005, .036], 'a9896b', 3, { cast: false });
    }
  }

  function books(x, y, z, count, seed, records = false) {
    let placement = x;
    for (let i = 0; i < count; i++) {
      const random = noise(seed + i * 3.7);
      const width = records ? .021 + random * .013 : .026 + random * .042;
      const height = records ? .25 + random * .031 : .14 + noise(seed + i + 12) * .105;
      const depth = records ? .23 : .16 + .03 * random;
      const color = bookColors[(i + seed) % bookColors.length];
      box([placement + width / 2, y + height / 2, z], [width, height, depth], color, 8, { turn: (random - .5) * .12 });
      if (i % 3 === 0) box([placement + width / 2, y + height * .77, z + depth / 2 + .001], [width * .65, .009, .003], 'd2bb9b', 8, { cast: false });
      placement += width + .007;
    }
  }

  function bookStack(x, y, z, seed, count = 3) {
    for (let i = 0; i < count; i++) {
      const dimensions = [.25 - i * .018, .026, .19 - i * .013];
      const turn = (noise(i + seed) - .5) * .32;
      const position = [x + i * .007, y + .016 + i * .032, z];
      box(position, dimensions, bookColors[(seed + i) % bookColors.length], 8, { turn });
      box([position[0], position[1], z + .002], [dimensions[0] - .008, .015, dimensions[2] + .003], 'e2d2ad', 8, { turn });
    }
  }

  function bowl(x, y, z, scale, color) {
    shape('vase', [x, y + scale * .12, z], [scale, scale * .26, scale], color, 6);
  }

  function cabinet(x, z, w, h, depth, color, open) {
    const bottom = .115;
    const top = bottom + h;
    box([x, bottom + h * .5, z - depth * .43], [w, h, .055], color, 1);
    for (const y of [bottom, top]) box([x, y, z], [w + .03, .055, depth], color, 1);
    for (const side of [-1, 1]) {
      box([x + side * (w / 2 - .025), bottom + h / 2, z], [.052, h, depth], color, 1);
      for (const front of [-1, 1]) round([x + side * (w / 2 - .09), .062, z + front * depth * .35], [.085, .124, .075], walnut, 1);
    }
    const count = Math.round(w / .64);
    const segment = w / count;
    for (let i = 0; i < count; i++) {
      const center = x - w / 2 + segment * (i + .5);
      if (open && i % 3 !== 2) {
        if (i) box([center - segment / 2, bottom + h / 2, z], [.045, h, depth], color, 1);
        books(center - segment * .39, bottom + .036, z + .029, h < .35 ? 7 : 10, i + 4, h < .35);
        if (h > .46) {
          box([center, bottom + h * .51, z], [segment, .028, depth * .91], color, 1);
          bookStack(center + .04, bottom + h * .51 + .016, z + .028, i + 1, 4);
        }
      } else {
        const face = z + depth * .49;
        box([center, bottom + h / 2, face], [segment - .028, h - .059, .046], color, 1);
        box([center + segment * .29, bottom + h * .74, face + .032], [.067, .016, .016], '554536', 0);
      }
    }
    return top + .028;
  }

  function pendant(x, z, bottom, wide, color = 'e0c79a') {
    const height = wide * .77;
    const top = bottom + height;
    cylinder([x, top + (3.4 - top) / 2, z], [.014, 3.4 - top, .014], '493d2c');
    shape('shade', [x, bottom + height / 2, z], [wide, height, wide], color, 5, { emission: light === 'evening' ? .8 : .15 });
    cylinder([x, top, z], [.09, .048, .09], walnut, 1);
  }

  function plant(x, z, height, seed) {
    const pot = height * .325;
    shape('vase', [x, pot / 2, z], [pot * 1.12, pot, pot * 1.12], 'a37556', 6);
    for (let i = 0; i < 8; i++) {
      const angle = i * 2.4;
      const spread = .16 + noise(i + seed) * .22;
      const endY = height * (.51 + noise(i * 9 + seed) * .49);
      const endX = x + Math.cos(angle) * spread * height;
      const endZ = z + Math.sin(angle) * spread * height;
      const dx = endX - x;
      const dy = endY - pot * .66;
      const dz = endZ - z;
      cylinder([x + dx / 2, pot * .66 + dy / 2, z + dz / 2], [.011, Math.hypot(dx, dy, dz), .011], '5a6446', 0,
        { turn: Math.atan2(dx, dz), tilt: Math.atan2(Math.hypot(dx, dz), dy) });
      shape('ball', [endX, endY, endZ], [height * .152, height * .052, height * .265],
        ['697448', '7d8250', '536748', '889360'][i % 4], 4, { turn: angle, tilt: (i % 3 - 1) * .8 });
    }
  }

  function loungeChair(x, z, turn, color) {
    const position = (dx, y, dz) => [x + dx * Math.cos(turn) + dz * Math.sin(turn), y, z - dx * Math.sin(turn) + dz * Math.cos(turn)];
    for (const dx of [-.34, .34]) for (const dz of [-.34, .30]) {
      round(position(dx, .136, dz), [.064, .27, .071], walnut, 1, { turn });
    }
    round(position(0, .33, -.006), [.84, .19, .84], color, 2, { turn });
    round(position(0, .645, -.367), [.83, .61, .18], color, 2, { turn, tilt: -.17 });
    for (const dx of [-.416, .416]) {
      round(position(dx, .5, .018), [.08, .077, .78], walnut, 1, { turn });
      round(position(dx, .37, .28), [.06, .30, .065], walnut, 1, { turn });
    }
  }

  function speaker(x, y, z) {
    round([x, y + .145, z], [.17, .29, .155], walnut, 1);
    for (const [offset, size] of [[.095, .097], [.216, .047]]) {
      cylinder([x, y + offset, z + .081], [size, .02, size], '434238', 0, { tilt: Math.PI / 2 });
      shape('ball', [x, y + offset, z + .096], [size * .42, size * .42, .018], '675b49');
    }
  }

  function recordPlayer(x, y, z) {
    box([x, y + .035, z], [.34, .07, .258], '4f4d41', 1);
    cylinder([x - .043, y + .079, z], [.205, .022, .205], '32342e', 0);
    cylinder([x - .043, y + .094, z], [.056, .004, .056], 'ab8254', 8);
    round([x + .101, y + .088, z], [.014, .022, .17], 'a09581', 0, { turn: .31 });
  }

  function diningChair(x, z, turn) {
    const position = (dx, y, dz) => [x + dx * Math.cos(turn) + dz * Math.sin(turn), y, z - dx * Math.sin(turn) + dz * Math.cos(turn)];
    for (const dx of [-.20, .20]) for (const dz of [-.19, .16]) {
      round(position(dx, .235, dz), [.043, .46, .047], walnut, 1, { turn });
    }
    round(position(0, .46, .02), [.49, .068, .47], 'ae956d', 3, { turn });
    for (const dx of [-.216, .216]) round(position(dx, .662, -.21), [.041, .45, .045], walnut, 1, { turn });
    round(position(0, .73, -.21), [.48, .24, .051], warmWood, 1, { turn });
    round(position(0, .737, -.181), [.40, .158, .011], 'b59e75', 3, { turn });
  }

  if (room === 'living') {
    rug(.08, 3.12, 3.57, 3.55, 'b59e82');
    const top = cabinet(.06, .46, 3.44, .59, .59, walnut, true);
    recordPlayer(-1.11, top, .47);
    speaker(1.34, top, .49);
    bookStack(.65, top, .51, 3);
    bowl(.63, top + .098, .51, .25, 'c9ba9b');
    shape('vase', [-.51, top + .13, .49], [.20, .26, .2], 'a46b4d', 6);
    loungeChair(-1.42, 2.56, .52, olive);
    round([1.83, .34, 2.94], [1.55, .36, .87], 'afaa93', 2, { turn: -.14 });
    round([2.15, .62, 2.56], [1.11, .51, .22], 'b2aa91', 2, { turn: -.14 });
    round([2.02, .63, 2.68], [.39, .38, .17], '9a704b', 2, { turn: -.21 });
    round([.66, .405, 2.47], [1.16, .098, .64], 'b2a08c', 6, { turn: .22 });
    round([.66, .202, 2.47], [.65, .36, .34], '82654f', 1, { turn: .22 });
    bookStack(.54, .458, 2.49, 6, 2);
    bowl(.95, .455, 2.43, .17, '595d42');
    pendant(1.62, 2.13, 2.22, .60);
    plant(-2.48, .78, 1.47, 4);
  }
  if (room === 'dining') {
    rug(.12, 2.68, 3.25, 2.92, 'b8ab8f');
    const top = cabinet(.39, .42, 2.66, .63, .54, oak, false);
    shape('vase', [-.48, top + .16, .47], [.19, .32, .19], '988159', 6);
    bookStack(.61, top, .49, 7, 2);
    bowl(1.19, top, .45, .24, 'b37b57');
    cylinder([.17, .74, 2.38], [1.84, .095, 1.21], walnut, 1, { turn: .12 });
    for (const x of [-.38, .7]) round([x, .355, 2.38], [.17, .71, .67], warmWood, 1);
    bowl(.34, .794, 2.28, .28, 'a88e6f');
    shape('vase', [-.04, .957, 2.36], [.26, .315, .24], '8a7e54', 6);
    diningChair(-.78, 2.6, 1.12);
    diningChair(.96, 2.79, -1.05);
    diningChair(.31, 3.13, Math.PI);
    pendant(.45, 2.22, 2.20, .64, 'e8d6ab');
    plant(-2.4, 1.49, 1.2, 8);
  }
  if (room === 'bedroom') {
    rug(.29, 2.12, 3.28, 3.06, 'bca98c');
    round([.26, .49, .34], [2.05, .95, .19], warmWood, 1);
    for (let x = -.69; x < 1.21; x += .073) {
      round([x, .55, .454], [.039, .71, .033], 'b19566', 1);
    }
    round([.26, .241, 1.44], [2.04, .42, 2.03], oak, 1);
    round([.26, .478, 1.48], [2.07, .27, 2.02], ivory, 2);
    round([.28, .599, 1.86], [2.07, .16, 1.18], 'b6a78f', 2);
    round([.36, .682, 2.20], [1.94, .06, .43], olive, 3, { turn: .034 });
    for (const x of [-.26, .77]) round([x, .699, .73], [.82, .22, .49], 'e6dac2', 2, { tilt: -.14 });
    const top = cabinet(1.70, .73, .54, .37, .46, walnut, false);
    bowl(1.84, top, .72, .18, 'd8c5a0');
    bookStack(1.55, top, .72, 5, 2);
    pendant(1.85, .73, 1.32, .33);
    plant(-2.28, 1.03, 1.08, 10);
  }
  if (room === 'entry') {
    rug(.09, 2.28, 1.88, 3.45, 'ac916f');
    const top = cabinet(.21, .43, 2.80, .57, .52, walnut, true);
    bookStack(.62, top, .44, 7, 4);
    bowl(1.12, top, .46, .24, '90825b');
    shape('vase', [-.77, top + .16, .47], [.25, .32, .23], 'ac7657', 6);
    plant(-2.27, .86, 1.34, 3);
    round([1.67, .42, 2.57], [.94, .094, .49], 'a88b69', 3, { turn: -.14 });
    for (const x of [1.34, 2.0]) round([x, .199, 2.57], [.077, .4, .395], walnut, 1);
    pendant(1.6, 1.87, 2.19, .48);
  }
  if (room === 'study') {
    rug(.08, 2.80, 3.24, 2.78, 'a99878');
    const top = cabinet(.03, .44, 3.72, .67, .52, warmWood, true);
    recordPlayer(-.70, top, .40);
    speaker(-1.39, top, .42);
    books(.49, top, .44, 11, 8, true);
    bowl(1.50, top, .44, .18, '938d6e');
    loungeChair(1.59, 2.48, -.44, '777951');
    cylinder([.57, .465, 2.18], [.69, .082, .57], 'b3a18e', 6);
    cylinder([.57, .22, 2.18], [.31, .44, .31], walnut, 1);
    bookStack(.52, .51, 2.13, 2, 2);
    plant(-2.36, 1.34, 1.44, 21);
    pendant(1.45, 2.15, 2.16, .49);
  }
  return objects;
}
