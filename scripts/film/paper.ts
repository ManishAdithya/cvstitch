/** Draws a small world of paper with plain WebGL2: lit sheets that cast soft shadows, with motion blur. */

export type Vec = [number, number, number];
/** Corners as x, y, z, then the place on the front picture, then the place on the back picture. */
export const STEP = 7;
export type Tone = readonly [number, number, number];

export interface Thing {
  corners: number[];
  /** A picture by name, or plain paper. */
  front?: string;
  back?: string;
  tone?: Tone;
  backTone?: Tone;
  /** Cut out along the picture's transparent parts. */
  cut?: boolean;
  desk?: boolean;
}
export interface View {
  eye: Vec;
  target: Vec;
  roll: number;
  /** Degrees from bottom to top. */
  lens: number;
}

const sub = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a: Vec): Vec => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
type Mat = number[];
const times = (a: Mat, b: Mat): Mat => Array.from({ length: 16 }, (_, i) => [0, 1, 2, 3].reduce((sum, k) => sum + a[(i % 4) + k * 4]! * b[(i >> 2) * 4 + k]!, 0));
function look(eye: Vec, target: Vec, up: Vec): Mat {
  const z = unit(sub(eye, target));
  const x = unit(cross(up, z));
  const y = cross(z, x);
  return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1];
}

const VERTEX = `#version 300 es
layout(location=0) in vec3 at; layout(location=1) in vec2 a; layout(location=2) in vec2 b;
uniform mat4 view; uniform mat4 sun; out vec3 p; out vec2 fa; out vec2 fb; out vec4 s;
void main() { p = at; fa = a; fb = b; s = sun * vec4(at, 1.0); gl_Position = view * vec4(at, 1.0); }`;
const FRAGMENT = `#version 300 es
precision highp float; precision highp sampler2DShadow;
in vec3 p; in vec2 fa; in vec2 fb; in vec4 s; out vec4 color;
uniform sampler2D front; uniform sampler2D back; uniform sampler2DShadow shade;
uniform vec3 tone; uniform vec3 backTone; uniform bvec4 has; uniform vec3 light; uniform vec3 eye; uniform bool depthOnly; uniform float turn;
float hash(vec2 q) { q = fract(q * vec2(123.34, 456.21)); q += dot(q, q + 45.32); return fract(q.x * q.y); }
float noise(vec2 q) { vec2 i = floor(q), f = fract(q); f = f*f*(3.0-2.0*f); return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
void main() {
  vec3 n = normalize(cross(dFdx(p), dFdy(p)));
  bool isFront = gl_FrontFacing;
  vec4 pic = isFront ? (has.x ? texture(front, fa) : vec4(tone, 1.0)) : (has.y ? texture(back, fb) : vec4(backTone, 1.0));
  if (has.z) { float cut = texture(front, fa).a; if (cut < 0.5) discard; pic = vec4(isFront ? pic.rgb / max(pic.a, 0.01) : backTone, 1.0); }
  if (depthOnly) { color = vec4(1.0); return; }
  if (dot(n, eye - p) < 0.0) n = -n;
  vec3 base = pow(pic.rgb, vec3(2.2));
  vec2 g = has.w ? p.xy : fa * 14.0;
  // Fibres in the paper.
  base *= 0.965 + 0.05 * noise(g * (has.w ? 26.0 : 60.0)) + 0.02 * noise(g * vec2(9.0, 70.0));
  float lit = 0.0;
  vec3 q = s.xyz * 0.5 + 0.5;
  float slope = 1.0 - abs(dot(n, light));
  for (int i = 0; i < 8; i++) { float r = sqrt((float(i) + 0.5) / 8.0) * 0.0011, t = float(i) * 2.4 + turn; lit += texture(shade, vec3(q.xy + vec2(cos(t), sin(t)) * r, q.z - 0.0006 - 0.0022 * slope)); }
  lit /= 8.0;
  float facing = max(0.0, dot(n, light)) / light.z;
  float sky = 0.31 + (has.z ? 0.12 : 0.0);
  if (has.z) facing = max(facing, 0.75);
  vec3 c = base * (vec3(0.86, 0.93, 1.10) * sky + vec3(1.02, 1.0, 0.965) * 0.69 * lit * min(1.35, facing));
  color = vec4(pow(c, vec3(1.0 / 2.2)), 1.0);
}`;
const COPY_VERTEX = `#version 300 es
out vec2 uv; void main() { uv = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0; gl_Position = vec4(uv * 2.0 - 1.0, 0.0, 1.0); }`;
const COPY_FRAGMENT = `#version 300 es
precision highp float; in vec2 uv; uniform sampler2D shot; uniform float part; uniform bool last; out vec4 color;
void main() { vec4 c = texture(shot, uv); if (last) { vec2 d = uv - 0.5; c.rgb *= 1.0 - 0.42 * dot(d, d); } color = vec4(c.rgb * part, 1.0); }`;

const SHADE = 4096;

export function studio(canvas: HTMLCanvasElement, width: number, height: number) {
  canvas.width = width;
  canvas.height = height;
  const gl = canvas.getContext("webgl2", { antialias: false, preserveDrawingBuffer: true })!;
  gl.getExtension("EXT_color_buffer_float");
  const fine = gl.getExtension("EXT_texture_filter_anisotropic");
  const program = (vertex: string, fragment: string) => {
    const made = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? "");
      gl.attachShader(made, shader);
    }
    gl.linkProgram(made);
    const spots = new Map<string, WebGLUniformLocation | null>();
    return { made, at: (name: string) => (spots.has(name) ? spots.get(name)! : (spots.set(name, gl.getUniformLocation(made, name)), spots.get(name)!)) };
  };
  const paper = program(VERTEX, FRAGMENT);
  const copy = program(COPY_VERTEX, COPY_FRAGMENT);
  const buffer = gl.createBuffer();
  const array = gl.createVertexArray();
  const none = gl.createVertexArray();
  gl.bindVertexArray(array);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  [3, 2, 2].forEach((size, i) => {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, size, gl.FLOAT, false, STEP * 4, [0, 12, 20][i]!);
  });
  const surface = (w: number, h: number, inner: number, format: number, type: number, filter: number) => {
    const made = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, made);
    gl.texImage2D(gl.TEXTURE_2D, 0, inner, w, h, 0, format, type, null);
    for (const [key, value] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]] as const) gl.texParameteri(gl.TEXTURE_2D, key, value);
    return made;
  };
  const target = (color: WebGLTexture | undefined, depth?: WebGLTexture) => {
    const made = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, made);
    if (color) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, color, 0);
    if (depth) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0);
    return made;
  };
  const shade = surface(SHADE, SHADE, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
  const shadeInto = target(undefined, shade);
  const shot = surface(width, height, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.NEAREST);
  const shotInto = target(shot, surface(width, height, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, gl.NEAREST));
  const sum = surface(width, height, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, gl.NEAREST);
  const sumInto = target(sum);
  const blank = surface(1, 1, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.NEAREST);
  const pictures = new Map<string, WebGLTexture>();

  const need = async (names: string[], from: (name: string) => string) => {
    await Promise.all(
      [...new Set(names)].map(async (name) => {
        const kept = pictures.get(name);
        if (kept) return void (pictures.delete(name), pictures.set(name, kept));
        const image = await createImageBitmap(await (await fetch(from(name))).blob(), { premultiplyAlpha: "premultiply" });
        const made = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, made);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        if (fine) gl.texParameterf(gl.TEXTURE_2D, fine.TEXTURE_MAX_ANISOTROPY_EXT, 12);
        image.close();
        pictures.set(name, made);
      }),
    );
    // Screens are large, so the ones used longest ago make room.
    while (pictures.size > 34) {
      const [oldest, picture] = pictures.entries().next().value!;
      gl.deleteTexture(picture);
      pictures.delete(oldest);
    }
  };

  /** Each part is the world at a slightly later moment. Together they are one blurred picture. */
  const draw = (parts: { things: Thing[]; view: View }[]) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, sumInto);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    parts.forEach(({ things, view }, index) => {
      const total = things.reduce((count, thing) => count + thing.corners.length, 0);
      const data = new Float32Array(total);
      let end = 0;
      for (const { corners } of things) {
        data.set(corners, end);
        end += corners.length;
      }
      gl.bindVertexArray(array);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STREAM_DRAW);

      // The sun moves a little between parts, which softens the shadows.
      const spin = index * 2.399963;
      const wide = Math.sqrt((index + 0.5) / parts.length);
      const light = unit([-0.42 + Math.cos(spin) * wide * 0.035, -0.3 + Math.sin(spin) * wide * 0.035, 1]);
      const reach = Math.min(46, 9 + Math.hypot(...sub(view.eye, view.target)) * 0.72);
      const middle = view.target;
      const from: Vec = [middle[0] + light[0] * 40, middle[1] + light[1] * 40, middle[2] + light[2] * 40];
      const sun = times([1 / reach, 0, 0, 0, 0, 1 / reach, 0, 0, 0, 0, -2 / 80, 0, 0, 0, -1, 1], look(from, middle, [0, 1, 0]));

      const forward = unit(sub(view.target, view.eye));
      const side = unit(cross(forward, [0, 0.0001, 1]));
      const over = cross(side, forward);
      const up: Vec = [0, 1, 2].map((i) => over[i]! * Math.cos(view.roll) + side[i]! * Math.sin(view.roll)) as Vec;
      const f = 1 / Math.tan((view.lens * Math.PI) / 360);
      const jx = ((index * 0.754877) % 1) - 0.5;
      const jy = ((index * 0.569840) % 1) - 0.5;
      const [near, far] = [0.4, 220];
      const camera = times([(f * height) / width, 0, 0, 0, 0, f, 0, 0, (jx * 2) / width, (jy * 2) / height, (far + near) / (near - far), -1, 0, 0, (2 * far * near) / (near - far), 0], look(view.eye, view.target, up));

      gl.useProgram(paper.made);
      gl.enable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);
      gl.uniform3fv(paper.at("light"), light);
      gl.uniform3fv(paper.at("eye"), view.eye);
      gl.uniform1f(paper.at("turn"), index * 1.7);
      gl.uniformMatrix4fv(paper.at("sun"), false, sun);
      gl.uniform1i(paper.at("front"), 0);
      gl.uniform1i(paper.at("back"), 1);
      gl.uniform1i(paper.at("shade"), 2);
      for (const depthOnly of [true, false]) {
        gl.activeTexture(gl.TEXTURE2);
        gl.bindTexture(gl.TEXTURE_2D, depthOnly ? null : shade);
        gl.bindFramebuffer(gl.FRAMEBUFFER, depthOnly ? shadeInto : shotInto);
        gl.viewport(0, 0, depthOnly ? SHADE : width, depthOnly ? SHADE : height);
        gl.clearColor(0.06, 0.09, 0.15, 1);
        gl.clear(depthOnly ? gl.DEPTH_BUFFER_BIT : gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.uniform1i(paper.at("depthOnly"), depthOnly ? 1 : 0);
        gl.uniformMatrix4fv(paper.at("view"), false, depthOnly ? sun : camera);
        let start = 0;
        for (const { corners, front, back, tone = PAPER, backTone = PAPER, cut, desk } of things) {
          const count = corners.length / STEP;
          if (!(depthOnly && desk)) {
            gl.activeTexture(gl.TEXTURE0);
            gl.bindTexture(gl.TEXTURE_2D, (front && pictures.get(front)) || blank);
            gl.activeTexture(gl.TEXTURE1);
            gl.bindTexture(gl.TEXTURE_2D, (back && pictures.get(back)) || blank);
            gl.uniform3fv(paper.at("tone"), tone);
            gl.uniform3fv(paper.at("backTone"), backTone);
            gl.uniform4i(paper.at("has"), front ? 1 : 0, back ? 1 : 0, cut ? 1 : 0, desk ? 1 : 0);
            gl.drawArrays(gl.TRIANGLES, start, count);
          }
          start += count;
        }
      }
      gl.useProgram(copy.made);
      gl.bindVertexArray(none);
      gl.disable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.bindFramebuffer(gl.FRAMEBUFFER, sumInto);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, shot);
      gl.uniform1i(copy.at("shot"), 0);
      gl.uniform1i(copy.at("last"), 0);
      gl.uniform1f(copy.at("part"), 1 / parts.length);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    });
    gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, width, height);
    gl.bindTexture(gl.TEXTURE_2D, sum);
    gl.uniform1i(copy.at("last"), 1);
    gl.uniform1f(copy.at("part"), 1);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  return { need, draw };
}

export const PAPER: Tone = [0.965, 0.96, 0.945];
