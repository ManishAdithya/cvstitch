import { STRIDE } from "./plane";

/** Draws paper with plain WebGL: lit sheets that are printed on one side, over their own soft shadow. */

const SHEET_VERTEX = `#version 300 es
layout(location=0) in vec3 at; layout(location=1) in vec3 facing; layout(location=2) in vec2 map;
uniform vec4 lens; uniform bool flat_; out vec3 n; out vec2 uv;
void main() {
  vec3 p = at;
  // A shadow is the same sheet, slid along the light onto a wall behind everything.
  if (flat_) { float drop = p.z + 1.15; p += vec3(0.34, -0.5, -1.0) * drop; }
  float w = lens.z - p.z;
  gl_Position = vec4(p.x * lens.x, p.y * lens.y, 1.25 * w - 2.25 * lens.w, w);
  n = facing; uv = map;
}`;
const SHEET_FRAGMENT = `#version 300 es
precision highp float;
in vec3 n; in vec2 uv; uniform sampler2D print; uniform vec3 paper; uniform vec3 ink; uniform bool flat_; out vec4 color;
void main() {
  if (flat_) { color = vec4(1.0); return; }
  vec3 face = normalize(gl_FrontFacing ? n : -n);
  float light = 0.65 + 0.35 * max(0.0, dot(face, normalize(vec3(-0.34, 0.44, 0.83))));
  // Text shows through the back of thin paper, very faintly.
  float mark = 1.0 - texture(print, uv).g;
  vec3 tone = mix(paper, ink, mark * (gl_FrontFacing ? 1.0 : 0.05));
  color = vec4(tone * mix(vec3(0.80, 0.86, 1.0), vec3(1.0), light) * light, 1.0);
}`;
const SHADOW_VERTEX = `#version 300 es
out vec2 uv; void main() { uv = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0; gl_Position = vec4(uv * 2.0 - 1.0, 0.0, 1.0); }`;
const SHADOW_FRAGMENT = `#version 300 es
precision highp float;
in vec2 uv; uniform sampler2D shape; uniform vec2 spread; out vec4 color;
void main() {
  float sum = 0.0;
  for (int i = 0; i < 40; i++) { float r = sqrt((float(i) + 0.5) / 40.0), a = float(i) * 2.39996; sum += texture(shape, uv + vec2(cos(a), sin(a)) * r * spread).r; }
  color = vec4(0.012, 0.022, 0.05, 1.0) * (sum / 40.0) * 0.42 * smoothstep(0.0, 0.14, uv.y);
}`;

export interface Sheet {
  corners: number[];
  print: number;
  accent?: boolean;
}

const PAPER = { paper: [0.985, 0.98, 0.965], ink: [0.09, 0.11, 0.15] };
const ACCENT = { paper: [0.8, 0.385, 0.27], ink: [0.98, 0.93, 0.9] };

/** Returns nothing if the browser cannot draw it. */
export function painter(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext("webgl2", { alpha: true, antialias: true, premultipliedAlpha: true });
  if (!gl) return undefined;
  const program = (vertex: string, fragment: string) => {
    const made = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(made, shader);
    }
    gl.linkProgram(made);
    return gl.getProgramParameter(made, gl.LINK_STATUS) ? made : undefined;
  };
  const sheet = program(SHEET_VERTEX, SHEET_FRAGMENT);
  const soft = program(SHADOW_VERTEX, SHADOW_FRAGMENT);
  if (!sheet || !soft) return undefined;
  const at = (name: string) => gl.getUniformLocation(sheet, name);
  const [lens, flat, paper, ink] = [at("lens"), at("flat_"), at("paper"), at("ink")];
  const spread = gl.getUniformLocation(soft, "spread");

  const array = gl.createVertexArray();
  const none = gl.createVertexArray();
  const buffer = gl.createBuffer();
  gl.bindVertexArray(array);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  [3, 3, 2].forEach((size, i) => {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, size, gl.FLOAT, false, STRIDE * 4, [0, 12, 24][i]!);
  });

  const texture = (filter: number) => {
    const made = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, made);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    return made;
  };
  const shape = texture(gl.LINEAR);
  const frame = gl.createFramebuffer();
  const prints: WebGLTexture[] = [];
  let small = { w: 1, h: 1 };

  return {
    /** Adds a printed page. Its number is its place in the order they were added. */
    addPrint(image: TexImageSource) {
      prints.push(texture(gl.LINEAR_MIPMAP_LINEAR));
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
      gl.generateMipmap(gl.TEXTURE_2D);
      const fine = gl.getExtension("EXT_texture_filter_anisotropic");
      if (fine) gl.texParameterf(gl.TEXTURE_2D, fine.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(fine.MAX_TEXTURE_MAX_ANISOTROPY_EXT) as number));
    },
    resize(width: number, height: number, density: number) {
      canvas.width = Math.round(width * density);
      canvas.height = Math.round(height * density);
      small = { w: Math.max(1, Math.round(width / 4)), h: Math.max(1, Math.round(height / 4)) };
      gl.bindTexture(gl.TEXTURE_2D, shape);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, small.w, small.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, shape, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    },
    /** `width` and `height` are how much of the scene fits on the canvas, in page heights. */
    draw(sheets: Sheet[], width: number, height: number) {
      const far = height * 2.1;
      const count = sheets.reduce((sum, { corners }) => sum + corners.length, 0);
      const data = new Float32Array(count);
      let end = 0;
      for (const { corners } of sheets) {
        data.set(corners, end);
        end += corners.length;
      }
      gl.bindVertexArray(array);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
      gl.useProgram(sheet);
      gl.uniform4f(lens, (far * 2) / width, (far * 2) / height, far, far * 0.3);
      gl.disable(gl.BLEND);
      gl.disable(gl.DEPTH_TEST);

      gl.uniform1i(flat, 1);
      gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
      gl.viewport(0, 0, small.w, small.h);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.bindTexture(gl.TEXTURE_2D, prints[0] ?? null);
      gl.drawArrays(gl.TRIANGLES, 0, count / STRIDE);

      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.useProgram(soft);
      gl.uniform2f(spread, 0.045 / width, 0.045 / height);
      gl.bindTexture(gl.TEXTURE_2D, shape);
      gl.bindVertexArray(none);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      gl.useProgram(sheet);
      gl.bindVertexArray(array);
      gl.uniform1i(flat, 0);
      gl.enable(gl.DEPTH_TEST);
      let start = 0;
      for (const { corners, print, accent } of sheets) {
        const tone = accent ? ACCENT : PAPER;
        gl.uniform3fv(paper, tone.paper);
        gl.uniform3fv(ink, tone.ink);
        gl.bindTexture(gl.TEXTURE_2D, prints[print] ?? prints[0] ?? null);
        gl.drawArrays(gl.TRIANGLES, start, corners.length / STRIDE);
        start += corners.length / STRIDE;
      }
    },
    close: () => gl.getExtension("WEBGL_lose_context")?.loseContext(),
  };
}
