import { buildInterior, interiors, lighting } from './room-interiors.js?v=2';
import { frameFinishes } from './frames.js';
import { interiorCamera, roomZoom } from './room-camera.js?v=2';

const backWall = .06;
const ground = [0, 1, 0];
const radians = (degrees) => degrees * Math.PI / 180;
const subtract = (a, b) => a.map((v, i) => v - b[i]);
const dot = (a, b) => a.reduce((value, v, i) => value + v * b[i], 0);
const cross = ([a, b, c], [x, y, z]) => [b * z - c * y, c * x - a * z, a * y - b * x];
const unit = (value) => value.map((v) => v / Math.hypot(...value));
const multiply = (a, b) => new Float32Array(Array.from({ length: 16 }, (_, i) => {
  const row = i % 4;
  const column = i - row;
  return a[row] * b[column] + a[row + 4] * b[column + 1] + a[row + 8] * b[column + 2] + a[row + 12] * b[column + 3];
}));

function viewMatrix(eye, target) {
  const z = unit(subtract(eye, target));
  const x = unit(cross(ground, z));
  const y = cross(z, x);
  return new Float32Array([
    x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0,
    -dot(x, eye), -dot(y, eye), -dot(z, eye), 1,
  ]);
}

function perspective(tangent, aspect, near, far) {
  const d = 1 / tangent;
  return new Float32Array([d / aspect, 0, 0, 0, 0, d, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, 2 * far * near / (near - far), 0]);
}

function orthographic(radius, near, far) {
  return new Float32Array([1 / radius, 0, 0, 0, 0, 1 / radius, 0, 0, 0, 0, -2 / (far - near), 0, 0, 0, -(far + near) / (far - near), 1]);
}

function modelMatrix({ at, scale, turn = 0, tilt = 0 }) {
  const [sx, sy, sz] = scale;
  const [x, y, z] = at;
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  const [d, t] = [Math.cos(tilt), Math.sin(tilt)];
  return new Float32Array([
    c * sx, 0, -s * sx, 0, s * t * sy, d * sy, c * t * sy, 0,
    s * d * sz, -t * sz, c * d * sz, 0, x, y, z, 1,
  ]);
}

function boxGeometry(rounded) {
  const data = [];
  const normals = [[0, 0, 1], [0, 0, -1], [0, 1, 0], [0, -1, 0], [1, 0, 0], [-1, 0, 0]];
  const grid = rounded ? [-.5, -.465, -.39, 0, .39, .465, .5] : [-.5, .5];
  for (const face of normals) {
    const u = Math.abs(face[0]) ? [0, 0, 1] : [1, 0, 0];
    const v = Math.abs(face[1]) ? [0, 0, 1] : [0, 1, 0];
    function vertex(a, b) {
      const p = face.map((n, i) => n * .5 + a * u[i] + b * v[i]);
      const center = p.map((n) => Math.max(-.37, Math.min(.37, n)));
      const normal = rounded ? unit(subtract(p, center)) : face;
      const point = rounded ? center.map((n, i) => n + normal[i] * .13) : p;
      data.push(...point, ...normal, a + .5, b + .5);
    }
    for (let x = 0; x < grid.length - 1; x++) {
      for (let y = 0; y < grid.length - 1; y++) {
        const [a, b, c, d] = [grid[x], grid[y], grid[x + 1], grid[y + 1]];
        vertex(a, b); vertex(c, b); vertex(c, d);
        vertex(a, b); vertex(c, d); vertex(a, d);
      }
    }
  }
  return data;
}

function revolution(profile, segments = 32) {
  const data = [];
  function vertex(index, step) {
    const [radius, y] = profile[index];
    const a = 2 * Math.PI * step / segments;
    const next = profile[Math.min(profile.length - 1, index + 1)];
    const previous = profile[Math.max(0, index - 1)];
    const dy = next[1] - previous[1];
    const dr = next[0] - previous[0];
    const n = unit([Math.cos(a) * dy, -dr, Math.sin(a) * dy]);
    data.push(Math.cos(a) * radius, y, Math.sin(a) * radius, ...n, step / segments, y + .5);
  }
  for (let i = 0; i < profile.length - 1; i++) {
    for (let j = 0; j < segments; j++) {
      vertex(i, j); vertex(i + 1, j); vertex(i + 1, j + 1);
      vertex(i, j); vertex(i + 1, j + 1); vertex(i, j + 1);
    }
  }
  return data;
}

function duvetGeometry() {
  const vertices = [];
  function point(u, v) {
    const x = u - .5;
    const z = v - .5;
    const hem = Math.max(Math.abs(x) / .49, v / 1.04);
    const fold = Math.max(0, Math.min(1, (hem - .75) / .25));
    const ripple = Math.sin(u * 48.0 + v * 8.0) * .030 + Math.cos(v * 24.0 + u * 8.0) * .024;
    return [x + ripple * fold * .37, .49 - .89 * fold ** 1.75 + ripple * (.35 + fold), z - ripple * fold * .55];
  }
  function vertex(u, v) {
    const p = point(u, v);
    const tangent = subtract(point(u+.001, v), point(u-.001, v));
    const along = subtract(point(u, v+.001), point(u, v-.001));
    vertices.push(...p, ...unit(cross(along, tangent)), u, v);
  }
  for (let x = 0; x < 34; x++) for (let y = 0; y < 28; y++) {
    const [u, v, nextU, nextV] = [x/34, y/28, (x+1)/34, (y+1)/28];
    vertex(u,v); vertex(nextU,v); vertex(nextU,nextV);
    vertex(u,v); vertex(nextU,nextV); vertex(u,nextV);
  }
  return vertices;
}

const sphereProfile = Array.from({ length: 17 }, (_, i) => {
  const angle = i * Math.PI / 16;
  return [Math.sin(angle) * .5, -Math.cos(angle) * .5];
});
const shadeProfile = Array.from({ length: 25 }, (_, i) => {
  const angle = i * Math.PI / 24;
  return [Math.sin(angle) ** .78 * .5, -Math.cos(angle) * .5];
});

const vertexSource = `#version 300 es
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec2 texCoord;
uniform mat4 model, camera, sun;
out vec3 point, surface, objectPoint, objectNormal;
out vec2 uv;
out vec4 lightMap;
void main() {
  vec4 p = model * vec4(position, 1.);
  gl_Position = camera * p;
  point = p.xyz;
  surface = mat3(transpose(inverse(model))) * normal;
  objectPoint = position * vec3(length(model[0].xyz), length(model[1].xyz), length(model[2].xyz));
  objectNormal = normal;
  uv = texCoord;
  lightMap = sun * p;
}`;

const fragmentSource = `#version 300 es
precision highp float;
in vec3 point, surface, objectPoint, objectNormal;
in vec2 uv;
in vec4 lightMap;
uniform sampler2D shadowMap, artMap, oakMap, oakNormal, linenMap, linenNormal, modelNormal;
uniform vec3 color, sunColor, sunDirection, eye, roomWindow, roomLamp, roomShell;
uniform float ambient, daylight, emission, detail, walkMode, surfaceMaps, shadowBlur;
uniform int material;
out vec4 pixel;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453123); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+1.),f.x), f.y);
}
float shadow(vec3 normal) {
  vec3 coords = lightMap.xyz / lightMap.w * .5 + .5;
  if (any(lessThan(coords, vec3(0.))) || any(greaterThan(coords, vec3(1.)))) return 1.;
  vec2 stepSize = shadowBlur / vec2(textureSize(shadowMap, 0));
  float bias = mix(.0019, .00055, max(0., dot(normal,sunDirection)));
  float light = 0.;
  for (int x = -1; x < 2; x++) for (int y = -1; y < 2; y++) {
    light += step(coords.z - bias, texture(shadowMap, coords.xy + vec2(x,y)*stepSize).r);
  }
  return light / 9.;
}
vec3 surfaceNormal(vec3 normal, vec2 tex, vec3 map, float depth) {
  vec3 dx = dFdx(point), dy = dFdy(point);
  vec2 tx = dFdx(tex), ty = dFdy(tex);
  vec3 su = cross(dy, normal)*tx.x + cross(normal, dx)*ty.x;
  vec3 sv = cross(dy, normal)*tx.y + cross(normal, dx)*ty.y;
  float basis = max(dot(su,su), dot(sv,sv));
  return normalize(normal + depth*(su*map.x + sv*map.y)*inversesqrt(max(basis,.0000001)));
}
float lampFalloff(vec3 lamp, vec3 normal) {
  vec3 ray = lamp-point;
  float distance2 = dot(ray,ray);
  return (.23+.77*max(0.,dot(normal,normalize(ray))))/(.7+distance2);
}
void main() {
  vec3 normal = normalize(surface);
  vec2 grain = abs(normal.y) > .7 ? point.xz : (abs(normal.z) > .5 ? point.xy : point.zy);
  vec3 base = color;
  float rough = .07;
  if (material == 1) {
    vec2 p = grain*vec2(4.,68.);
    float streak = sin(p.y + noise(grain*vec2(2.2,9.))*5.);
    base *= .86 + .18*noise(p*.51) + .09*streak + .08*noise(grain*11.);
    rough = .14;
  }
  if (material == 2 || material == 3) {
    vec2 weave = grain * (material == 2 ? 163. : 87.);
    float fibers = sin(weave.x*6.283)*cos(weave.y*6.283);
    float ridges = material == 2 ? .035 * cos(grain.x*330.) : 0.;
    base *= .96 + .055*fibers + ridges + .09*noise(grain*26.);
    rough = .025;
  }
  if (material == 4) {
    base *= .955 + .075*noise(grain*9.) + .039*noise(grain*160.);
    rough = .015;
  }
  if (material == 5) {
    base *= .91 + .07*noise(grain*19.) + .12*sin(uv.x*270.) * smoothstep(.07,.44,uv.y);
    rough = .035;
  }
  if (material == 6) {
    base *= .88 + .21*noise(grain*7.) + .1*noise(grain*91.);
    rough = .07;
  }
  if (material == 7) {
    base = pow(texture(artMap, uv).rgb, vec3(2.2));
    rough = .035;
  }
  if (material == 12) {
    base = pow(texture(artMap,uv).rgb,vec3(2.2));
    normal = surfaceNormal(normal,uv,texture(modelNormal,uv).rgb*2.-1.,.62);
    rough = .077;
  }
  if (material == 8) {
    base *= .93 + .12*noise(grain*39.);
    rough = .11;
  }
  if (material == 9) {
    vec2 coord = abs(uv - .5);
    float border = step(.37, max(coord.x, coord.y)) - step(.47, max(coord.x, coord.y));
    vec2 field = fract(uv * vec2(7., 5.)) - .5;
    float angle = atan(field.y,field.x);
    float petals = 1.-smoothstep(.016,.031,abs(length(field)-(.20+.09*cos(angle*6.))));
    float curls = step(.05,max(coord.x,coord.y))*pow(1.-abs(sin(22.*angle)),5.);
    base = mix(base, base * vec3(.40,.56,.53), border);
    base = mix(base, vec3(.47,.32,.18), petals*.52+curls*.07);
    base *= .81 + noise(grain*75.)*.34;
  }
  if (surfaceMaps > .5) {
    vec3 axis = abs(objectNormal);
    vec2 local = axis.y > .7 ? objectPoint.xz : (axis.z > .5 ? objectPoint.xy : objectPoint.zy);
    if (material == 1 || material == 10) {
      vec2 tex = material == 10 ? point.zx * vec2(.51,.63) : vec2(local.y, local.x)*vec2(.78,.12)+vec2(.27,.34);
      vec3 wood = texture(oakMap, tex).rgb;
      normal = surfaceNormal(normal,tex,texture(oakNormal,tex).rgb*2.-1.,material == 10 ? .58 : .25);
      base = material == 10 ? pow(wood,vec3(2.2))*vec3(1.07,.84,.68) : base*mix(.63,1.28,dot(wood,vec3(.27,.57,.16)));
      rough = .095;
    }
    if (material == 2 || material == 3 || material == 11) {
      vec2 tex = local*(material == 3 ? 2.8 : 6.0);
      float weave = dot(texture(linenMap,tex).rgb, vec3(.27,.54,.19));
      normal = surfaceNormal(normal,tex,texture(linenNormal,tex).rgb*2.-1.,material == 11 ? .74 : .44);
      base *= .71+.67*weave;
      if (material == 11) base *= .65+.35*smoothstep(-.22,.23,cos(local.x*95.));
    }
  }
  if (material == 15 || material == 16 || material == 17) {
    vec2 threads = grain * vec2(173., 139.);
    float fibers = sin(threads.x) * cos(threads.y);
    base *= .94 + .06 * fibers + .11 * noise(threads * .16);
    if (material == 15 && abs(normal.y) > .62) {
      float boundary = max(abs(uv.x-.5),abs(uv.y-.5));
      base = mix(base,base*vec3(.41,.43,.44),smoothstep(.473,.480,boundary));
    }
    if (material == 16) {
      float basket = sin(grain.x * 158. + 1.7*cos(grain.y * 122.));
      base *= .80 + basket*.13 + noise(grain*42.)*.16;
    }
    if (material == 17 && abs(normal.y) > .62) {
      float stripe = step(.60,fract(objectPoint.z*4.4+.15));
      float checker = step(.50,fract(objectPoint.x*1.25));
      base = mix(base, base * vec3(.42,.72,.95), stripe*.71+checker*.18);
    }
    rough = .025;
  }
  if (material == 18) {
    float glassGlow = max(0.,1.-length(uv-vec2(.16,.91)));
    base *= .56 + glassGlow*.46;
    rough = .24;
  }
  if (material == 19) {
    base *= mix(vec3(.83,.87,.97),vec3(1.12,1.05,.96),(1.-smoothstep(.4,3.9,point.y)));
  }
  float floorShade = smoothstep(-.08,.65,point.y);
  float sideShade = smoothstep(0.,1.6,point.x+3.13);
  float backShade = smoothstep(-.1,1.18,point.z);
  float enclosure = (.77 + .2*floorShade) * (.94 + .06*sideShade) * (.93 + .07*backShade);
  if (walkMode < .5 && point.z <= roomShell.z && abs(point.x) <= roomShell.x+.10) {
    float sideContact = smoothstep(-.19,.51,roomShell.x-abs(point.x));
    float backContact = smoothstep(-.16,.65,point.z);
    float ceilingContact = smoothstep(-.14,.61,roomShell.y-point.y);
    float corner = .62 + .38 * min(sideContact, backContact);
    enclosure = (.87 + .13 * floorShade) * (.82 + .18 * ceilingContact) * corner;
  }
  float diffuse = max(0.,dot(normal,sunDirection));
  float light = shadow(normal);
  vec3 halfway = normalize(normalize(eye-point)+sunDirection);
  float highlight = pow(max(0.,dot(normal,halfway)), 22.) * rough;
  vec3 outputColor = base * (ambient * enclosure * (.82 + .18*normal.y) + light*diffuse*daylight*sunColor);
  outputColor += highlight*light*daylight*sunColor + emission*base;
  if (walkMode < .5) {
    vec3 windowRay = roomWindow - point;
    float facing = .17 + .83 * max(0.,dot(normal, normalize(windowRay)));
    float bounce = (.27 + .73 * smoothstep(.0, 1.,normal.y)) * (1. - smoothstep(.2,6.5,length(windowRay)));
    outputColor += base * (facing*.62 + bounce*.38) * daylight * vec3(.19,.20,.23);
    outputColor += base * lampFalloff(roomLamp, normal) * (.075 + detail * 1.38) * vec3(1.,.70,.42);
  } else {
    vec2 lamp = point.xz - vec2(1.45,2.15);
    float glow = (1. - smoothstep(.1,4.8,length(lamp))) * max(0.,1.-abs(point.y-2.)*.65);
    outputColor += glow * detail * base * vec3(.95,.60,.29);
  }
  if (walkMode > .5) {
    float windowFill = (1.-smoothstep(.0,8.,abs(point.x+4.))) * (.30+.70*max(0.,-normal.x));
    float lamps = lampFalloff(vec3(-3.53,1.5,5.45), normal) + lampFalloff(vec3(6.18,2.46,3.54),normal)
                + lampFalloff(vec3(1.48,1.22,9.28),normal) + lampFalloff(vec3(-2.06,1.06,5.63),normal);
    outputColor += windowFill * daylight * base * vec3(.15,.19,.25);
    outputColor += (.10+.67*detail)*lamps * base * vec3(1.,.70,.38);
  }
  if (walkMode < .5) outputColor /= 1. + max(vec3(0.),outputColor-.67)*.42;
  pixel = vec4(pow(max(outputColor,0.), vec3(1./2.2)),1.);
}`;

function program(gl, vertex, fragment) {
  const handle = gl.createProgram();
  for (const [kind, input] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(kind);
    gl.shaderSource(shader, input);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
    gl.attachShader(handle, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(handle);
  if (!gl.getProgramParameter(handle, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(handle));
  return handle;
}

function buffer(gl, vertices) {
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  const data = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, data);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vertices), gl.STATIC_DRAW);
  for (const [location, count, offset] of [[0, 3, 0], [1, 3, 12], [2, 2, 24]]) {
    gl.vertexAttribPointer(location, count, gl.FLOAT, false, 32, offset);
    gl.enableVertexAttribArray(location);
  }
  return { vao, count: vertices.length / 8 };
}

const linear = (hex) => [0, 2, 4].map((offset) => (parseInt(hex.slice(offset, offset + 2), 16) / 255) ** 2.2);
const front = [
  -.5, -.5, 0, 0, 0, 1, 0, 0, .5, -.5, 0, 0, 0, 1, 1, 0, .5, .5, 0, 0, 0, 1, 1, 1,
  -.5, -.5, 0, 0, 0, 1, 0, 0, .5, .5, 0, 0, 0, 1, 1, 1, -.5, .5, 0, 0, 0, 1, 0, 1,
];

export function createInteriorRenderer(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true });
  if (!gl) return null;
  const main = program(gl, vertexSource, fragmentSource);
  const depth = program(gl, `#version 300 es
    layout(location=0) in vec3 position;
    uniform mat4 model, sun;
    void main(){gl_Position = sun * model * vec4(position,1.);}`,
  '#version 300 es\nprecision highp float;\nvoid main(){}');
  const uniforms = Object.fromEntries(
    'model camera sun color sunColor sunDirection eye roomWindow roomLamp roomShell ambient daylight emission detail material shadowMap artMap walkMode surfaceMaps shadowBlur oakMap oakNormal linenMap linenNormal modelNormal'.split(' ')
      .map((name) => [name, gl.getUniformLocation(main, name)]));
  const depthSun = gl.getUniformLocation(depth, 'sun');
  const depthModel = gl.getUniformLocation(depth, 'model');
  const meshes = {
    box: buffer(gl, boxGeometry(false)),
    round: buffer(gl, boxGeometry(true)),
    ball: buffer(gl, revolution(sphereProfile, 28)),
    cylinder: buffer(gl, revolution([[0, -.5], [.49, -.5], [.5, -.46], [.5, .46], [.49, .5], [0, .5]])),
    vase: buffer(gl, revolution([[0, -.5], [.29, -.5], [.42, -.37], [.47, -.14], [.39, .12], [.24, .29], [.19, .48], [.22, .5], [.15, .5]])),
    cup: buffer(gl, revolution([[.03,-.5],[.30,-.5],[.43,-.33],[.5,.45],[.48,.5],[.43,.49],[.39,.42],[.31,-.28],[.02,-.31]])),
    handle: buffer(gl, revolution([[.25,-.5],[.40,-.36],[.48,-.06],[.43,.29],[.25,.48],[.14,.41],[.29,.22],[.34,-.06],[.29,-.25],[.17,-.42]])),
    shade: buffer(gl, revolution(shadeProfile, 36)),
    coneShade: buffer(gl, revolution([[.44,-.50],[.50,-.48],[.49,-.38],[.20,.49],[.18,.50],[.156,.49]], 48)),
    duvet: buffer(gl, duvetGeometry()),
    artwork: buffer(gl, front),
  };
  const depthSize = Math.min(2048, gl.getParameter(gl.MAX_TEXTURE_SIZE));
  const shadowTexture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, shadowTexture);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, depthSize, depthSize);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const shadowPass = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, shadowPass);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shadowTexture, 0);
  gl.drawBuffers([gl.NONE]);
  gl.readBuffer(gl.NONE);
  if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('Shadow framebuffer failed');
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.enable(gl.DEPTH_TEST);
  const blankArt = gl.createTexture();
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, blankArt);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);

  const textures = new Map();
  const materials = [
    ['oakMap','oak.jpg'], ['oakNormal','oak-normal.jpg'], ['linenMap','linen.jpg'], ['linenNormal','linen-normal.jpg'],
  ].map(([name, filename], index) => ({ name, filename, unit: index+2, texture: gl.createTexture(), ready: false }));
  const detailModels = new Map();
  let settings;
  let roomKey;
  let geometry = [];
  let raf;
  let camera;
  let layout;
  let detailShadowDirty = false;
  let shadowState;
  let loadedModels = false;

  function loadMaterials() {
    for (const slot of materials) {
      const image = new Image();
      image.onload = () => {
        gl.activeTexture(gl.TEXTURE0 + slot.unit);
        gl.bindTexture(gl.TEXTURE_2D, slot.texture);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        slot.ready = true;
        requestDraw();
      };
      image.src = 'assets/materials/' + slot.filename;
    }
  }

  function loadModels() {
    if (loadedModels) return;
    loadedModels = true;
    for (const name of ['chair', 'sofa']) {
      const base = 'assets/materials/' + name;
      const color = loadArt(base + '-color.jpg');
      const normal = loadArt(base + '-normal.jpg');
      const piece = { color, normal };
      detailModels.set(name, piece);
      fetch(base + '.mesh').then((response) => {
        if (!response.ok) throw new Error('Furniture mesh missing');
        return response.arrayBuffer();
      }).then((data) => {
        meshes[name] = buffer(gl, new Float32Array(data));
        detailShadowDirty = true;
        requestDraw();
      }).catch(() => {});
    }
  }

  function inCamera(rect) {
    const aspect = rect.width / rect.height;
    if (settings.walk) {
      const { eye, aim } = settings.walk;
      const tangent = Math.tan(radians(31));
      return { eye, aim, tangent, aspect, transform: multiply(perspective(tangent, aspect, .045, 33), viewMatrix(eye, aim)) };
    }
    const scene = interiors[settings.room];
    const { eye, aim, verticalFov } = interiorCamera(settings.angle, false, scene.camera);
    const zoom = settings.close ? roomZoom : 1;
    if (settings.close) {
      const { left, right, top, bottom } = scene.artWall;
      aim[0] = left + scene.artPosition.x * .01 * (right - left);
      aim[1] = top - scene.artPosition.y * .01 * (top - bottom);
      aim[2] = backWall;
    }
    const tangent = Math.tan(radians(verticalFov / 2)) / zoom;
    return { eye, aim, tangent, aspect, transform: multiply(perspective(tangent, aspect, .07, 25), viewMatrix(eye, aim)) };
  }

  function loadArt(path) {
    const found = textures.get(path);
    if (found) return found;
    const slot = { texture: gl.createTexture(), ready: false };
    textures.set(path, slot);
    const img = new Image();
    img.onload = () => {
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, slot.texture);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      slot.ready = true;
      if (path.startsWith('assets/materials/')) detailShadowDirty = true;
      requestDraw();
    };
    img.src = path;
    return slot;
  }

  function hangingArt() {
    if (settings.walk) {
      return settings.walk.paintings.flatMap(({ at, turn, width, height, image, frame }) => mountArt(at, turn, width, height, image, frame));
    }
    if (!settings.art) return [];
    const [width, height] = settings.dimensions.map((v) => v * .01 * settings.scale);
    const { left, right, top, bottom } = interiors[settings.room].artWall;
    const x = left + settings.position.x * .01 * (right - left);
    const y = top - settings.position.y * .01 * (top - bottom);
    return mountArt([x, y, backWall], 0, width, height, settings.art.image, settings.frame);
  }

  function mountArt(at, turn, width, height, image, frame) {
    const border = Math.min(width, height) * .055;
    const material = frameFinishes[frame];
    const slot = loadArt(image);
    return [
      { kind: 'box', at, turn, scale: [width + border * 2, height + border * 2, .041], ...material },
      { kind: 'artwork', at: [at[0] + Math.sin(turn) * .024, at[1], at[2] + Math.cos(turn) * .024], turn, scale: [width, height, 1], color: '756653', material: slot.ready ? 7 : 4, slot, cast: false },
    ];
  }

  function draw() {
    raf = 0;
    const rect = canvas.getBoundingClientRect();
    if (!settings || !rect.width || !rect.height) return;
    const ratio = Math.min(devicePixelRatio, 1.8);
    const [width, height] = [Math.round(rect.width * ratio), Math.round(rect.height * ratio)];
    if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
    camera = inCamera(rect);
    const light = lighting[settings.light];
    const scene = interiors[settings.room];
    const position = settings.walk ? light.position : scene.sun;
    const aim = settings.walk ? [1.6, .72, 4.6] : [0, .76, 1.82];
    const sun = multiply(orthographic(settings.walk ? 9.6 : 6.8, 1, 23), viewMatrix(position, aim));
    const modelReady = (name) => meshes[name] && detailModels.get(name)?.color.ready && detailModels.get(name)?.normal.ready;
    const objects = [...geometry, ...hangingArt()]
      .filter((item) => item.detailModel ? modelReady(item.detailModel) : !item.fallbackFor || !modelReady(item.fallbackFor))
      .map((item) => ({
        ...item, mesh: meshes[item.kind], model: item.model ?? modelMatrix(item),
        ...(item.detailModel ? { slot: detailModels.get(item.detailModel).color, normalMap: detailModels.get(item.detailModel).normal } : {}),
      }));

    const currentShadow = settings.walk ? roomKey : [
      roomKey, settings.art?.id, settings.scale, settings.position.x, settings.position.y,
    ].join('/');
    if (shadowState !== currentShadow || settings.walk?.updateShadows || detailShadowDirty) {
      shadowState = currentShadow;
      detailShadowDirty = false;
      gl.bindFramebuffer(gl.FRAMEBUFFER, shadowPass);
      gl.viewport(0, 0, depthSize, depthSize);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.useProgram(depth);
      gl.uniformMatrix4fv(depthSun, false, sun);
      for (const object of objects) {
        if (object.cast === false) continue;
        gl.bindVertexArray(object.mesh.vao);
        gl.uniformMatrix4fv(depthModel, false, object.model);
        gl.drawArrays(gl.TRIANGLES, 0, object.mesh.count);
      }
    }

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, width, height);
    gl.clearColor(.62, .61, .55, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(main);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, shadowTexture);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, blankArt);
    gl.uniform1i(uniforms.shadowMap, 0);
    gl.uniform1i(uniforms.artMap, 1);
    gl.uniform1i(uniforms.modelNormal, 6);
    gl.activeTexture(gl.TEXTURE6);
    gl.bindTexture(gl.TEXTURE_2D, blankArt);
    gl.uniform1f(uniforms.walkMode, settings.walk ? 1 : 0);
    const materialReady = materials.every((slot) => slot.ready);
    gl.uniform1f(uniforms.surfaceMaps, materialReady ? 1 : 0);
    for (const slot of materials) {
      gl.activeTexture(gl.TEXTURE0 + slot.unit);
      gl.bindTexture(gl.TEXTURE_2D, slot.ready ? slot.texture : blankArt);
      gl.uniform1i(uniforms[slot.name], slot.unit);
    }
    gl.uniformMatrix4fv(uniforms.camera, false, camera.transform);
    gl.uniformMatrix4fv(uniforms.sun, false, sun);
    gl.uniform3fv(uniforms.eye, camera.eye);
    gl.uniform3fv(uniforms.sunColor, light.color);
    gl.uniform3fv(uniforms.sunDirection, unit(subtract(position, aim)));
    gl.uniform1f(uniforms.ambient, light.ambient);
    gl.uniform1f(uniforms.daylight, light.intensity);
    gl.uniform1f(uniforms.detail, light.glow * (scene?.glow ?? 1));
    gl.uniform1f(uniforms.shadowBlur, settings.light === 'overcast' ? 6.2 : 2.7);
    if (scene) {
      gl.uniform3fv(uniforms.roomWindow, scene.window);
      gl.uniform3fv(uniforms.roomLamp, scene.lamp);
      gl.uniform3fv(uniforms.roomShell, [scene.width / 2, scene.ceiling, scene.depth]);
    }
    let bound = null;
    for (const object of objects) {
      gl.bindVertexArray(object.mesh.vao);
      gl.uniformMatrix4fv(uniforms.model, false, object.model);
      gl.uniform3fv(uniforms.color, object.rgb ?? linear(object.color));
      gl.uniform1i(uniforms.material, object.material ?? 0);
      gl.uniform1f(uniforms.emission, object.emission ?? 0);
      if (object.slot?.ready && bound !== object.slot.texture) {
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, object.slot.texture);
        bound = object.slot.texture;
      }
      if (object.normalMap?.ready) {
        gl.activeTexture(gl.TEXTURE6);
        gl.bindTexture(gl.TEXTURE_2D, object.normalMap.texture);
      }
      gl.drawArrays(gl.TRIANGLES, 0, object.mesh.count);
    }
  }

  function requestDraw() {
    if (!raf) raf = requestAnimationFrame(draw);
  }

  loadMaterials();

  return {
    render(next) {
      if (next.walk) loadModels();
      settings = next;
      const key = [next.room, next.wall, next.light].join('/');
      if (key !== roomKey || next.walk?.geometry !== layout) {
        roomKey = key;
        layout = next.walk?.geometry;
        geometry = (layout ?? buildInterior(next.room, next.wall, next.light)).map((item) => ({
          ...item, model: modelMatrix(item), rgb: linear(item.color),
        }));
      }
      requestDraw();
    },
    wallCoordinates(clientX, clientY) {
      if (!camera) return;
      const rect = canvas.getBoundingClientRect();
      const x = ((clientX - rect.left) / rect.width * 2 - 1) * camera.aspect * camera.tangent;
      const y = (1 - (clientY - rect.top) / rect.height * 2) * camera.tangent;
      const forward = unit(subtract(camera.aim, camera.eye));
      const right = unit(cross(forward, ground));
      const up = cross(right, forward);
      const direction = forward.map((v, i) => v + x * right[i] + y * up[i]);
      const distance = (backWall - camera.eye[2]) / direction[2];
      const planeX = camera.eye[0] + direction[0] * distance;
      const planeY = camera.eye[1] + direction[1] * distance;
      const { left, right: wallRight, top, bottom } = interiors[settings.room].artWall;
      return {
        x: 100 * (planeX - left) / (wallRight - left),
        y: 100 * (top - planeY) / (top - bottom),
      };
    },
    ray(clientX, clientY) {
      if (!camera) return null;
      const rect = canvas.getBoundingClientRect();
      const x = ((clientX - rect.left) / rect.width * 2 - 1) * camera.aspect * camera.tangent;
      const y = (1 - (clientY - rect.top) / rect.height * 2) * camera.tangent;
      const forward = unit(subtract(camera.aim, camera.eye));
      const right = unit(cross(forward, ground));
      const up = cross(right, forward);
      return { origin: camera.eye, direction: unit(forward.map((v,i) => v + x * right[i] + y * up[i])) };
    },
  };
}
