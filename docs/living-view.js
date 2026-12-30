import { interiorCamera, livingAngles, livingCaptureFov, livingFrameKey, roomLights, roomRatio } from './room-camera.js';

const root = 'assets/interiors/';
export const livingImage = (angle, light) => root + livingFrameKey(angle, light) + '.jpg';
export const nearestLivingAngle = (angle) => livingAngles.reduce((nearest, candidate) =>
  Math.abs(candidate - angle) < Math.abs(nearest - angle) ? candidate : nearest);

const wallTints = {
  ivory: [1, 1, 1],
  linen: [.94, .89, .81],
  olive: [.77, .80, .66],
  clay: [1.02, .80, .70],
};
const subtract = (a, b) => a.map((value, index) => value - b[index]);
const unit = (a) => a.map((value) => value / Math.hypot(...a));
const cross = ([a, b, c], [x, y, z]) => [b * z - c * y, c * x - a * z, a * y - b * x];

function shader(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
  return shader;
}

export function createLivingView(gl, redraw) {
  const program = gl.createProgram();
  const vertex = shader(gl, gl.VERTEX_SHADER, `#version 300 es
    layout(location=0) in vec3 point;
    layout(location=1) in vec2 texCoord;
    uniform mat4 camera;
    uniform float priority;
    out vec2 uv;
    out vec3 world;
    void main() {
      gl_Position = camera * vec4(point, 1.);
      gl_Position.z += priority * gl_Position.w;
      uv = texCoord;
      world = point;
    }`);
  const fragment = shader(gl, gl.FRAGMENT_SHADER, `#version 300 es
    precision highp float;
    uniform sampler2D image;
    uniform vec3 tint;
    in vec2 uv;
    in vec3 world;
    out vec4 pixel;
    void main() {
      vec3 color = texture(image, uv).rgb;
      bool back = abs(world.z) < .036;
      bool right = abs(world.x - 3.06) < .052;
      bool left = abs(world.x + 3.05) < .045 &&
        (world.y > 2.94 || world.y < .58 || world.z < .98 || world.z > 4.41);
      bool aboveTrim = world.y > .177 && world.y < 3.17;
      color *= (back || right || left) && aboveTrim ? tint : vec3(1.);
      pixel = vec4(color, 1.);
    }`);
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  gl.deleteShader(vertex);
  gl.deleteShader(fragment);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  const uniforms = Object.fromEntries(['camera', 'priority', 'image', 'tint'].map((name) => [name, gl.getUniformLocation(program, name)]));
  const geometry = new Map();
  const images = new Map();
  let primed = false;

  function buildMesh(angle, bytes) {
    const source = new DataView(bytes);
    const width = source.getUint16(0, true);
    const height = source.getUint16(2, true);
    if (width * height * 2 + 4 !== bytes.byteLength || width * height >= 65536) throw new Error('Invalid room depth grid');
    const data = new Float32Array(width * height * 5);
    const depths = new Float32Array(width * height);
    const { eye, aim } = interiorCamera(angle, false);
    const forward = unit(subtract(aim, eye));
    const right = unit(cross(forward, [0, 1, 0]));
    const up = cross(right, forward);
    const tangent = Math.tan(livingCaptureFov * Math.PI / 360);
    for (let j = 0; j < height; j++) {
      const v = j / (height - 1);
      const y = (1 - 2 * v) * tangent;
      for (let i = 0; i < width; i++) {
        const index = j * width + i;
        const u = i / (width - 1);
        const x = (2 * u - 1) * roomRatio * tangent;
        const depth = source.getUint16(4 + index * 2, true) / 1000;
        depths[index] = depth;
        const p = eye.map((origin, axis) => origin + depth * (forward[axis] + right[axis] * x + up[axis] * y));
        data.set([...p, u, 1 - v], index * 5);
      }
    }
    const indices = [];
    function addTriangle(a, b, c) {
      const near = Math.min(depths[a], depths[b], depths[c]);
      const far = Math.max(depths[a], depths[b], depths[c]);
      if (far - near < .08 + near * .055) indices.push(a, b, c);
    }
    for (let j = 0; j < height - 1; j++) {
      for (let i = 0; i < width - 1; i++) {
        const a = j * width + i, b = a + 1, c = a + width, d = c + 1;
        addTriangle(a, b, c);
        addTriangle(b, d, c);
      }
    }
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const vertexBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 20, 12);
    gl.enableVertexAttribArray(1);
    const indexBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    return { vao, count: indices.length };
  }

  function load(angle, light) {
    if (!geometry.has(angle)) {
      const slot = {};
      geometry.set(angle, slot);
      fetch(root + livingFrameKey(angle) + '.depth')
        .then((response) => { if (!response.ok) throw new Error('Depth unavailable'); return response.arrayBuffer(); })
        .then((buffer) => { slot.mesh = buildMesh(angle, buffer); redraw(); })
        .catch(() => { slot.failed = true; });
    }
    const key = livingFrameKey(angle, light);
    if (images.has(key)) return;
    const slot = {};
    images.set(key, slot);
    const img = new Image();
    img.onload = () => {
      const texture = gl.createTexture();
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      slot.texture = texture;
      redraw();
    };
    img.src = livingImage(angle, light);
  }

  function draw(settings, camera) {
    const order = [...livingAngles].sort((a, b) => Math.abs(settings.angle - a) - Math.abs(settings.angle - b));
    for (const angle of order.slice(0, 3)) load(angle, settings.light);
    if (!primed) {
      primed = true;
      setTimeout(() => {
        for (const light of roomLights) for (const angle of order) load(angle, light);
      }, 350);
    }
    const sources = order.flatMap((angle) => {
      const mesh = geometry.get(angle)?.mesh;
      const texture = images.get(livingFrameKey(angle, settings.light))?.texture;
      return mesh && texture ? [{ mesh, texture }] : [];
    }).slice(0, 2);
    if (!sources.length) return false;
    gl.useProgram(program);
    gl.uniformMatrix4fv(uniforms.camera, false, camera);
    gl.uniform3fv(uniforms.tint, wallTints[settings.wall] ?? wallTints.ivory);
    gl.uniform1i(uniforms.image, 2);
    gl.activeTexture(gl.TEXTURE2);
    for (let i = sources.length - 1; i >= 0; i--) {
      const { mesh, texture } = sources[i];
      gl.bindVertexArray(mesh.vao);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.uniform1f(uniforms.priority, i === 0 ? 0 : .00016);
      gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
    }
    return true;
  }

  return { draw };
}
