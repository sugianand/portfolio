// The opening title's renderer. The name is cut out of a black wall with a lamp moving
// behind it in haze: the letters are openings, and every shaft of light is a real shadow
// volume, found by marching the view ray and asking what the lamp can see through them.

export type Vec3 = [number, number, number]
/** Camera, target and lamp, in units of the name block's width with its center at the origin. */
export type Shot = { eye: Vec3; at: Vec3; lamp: Vec3; haze: number; blur: number; depth: number }
export type Frame = Shot & { settle: number; fade: number }

/** Focal length in screen heights. */
export const FOCAL = 1.5

const VERTEX = `#version 300 es
in vec2 p;
void main() { gl_Position = vec4(p, 0.0, 1.0); }`

const COMMON = `#version 300 es
precision highp float;
uniform vec2 uRes;
uniform vec3 uEye, uRight, uUp, uFwd, uLamp;
uniform float uTall, uTexW, uTime;
uniform sampler2D uName;
out vec4 o;
float name(vec2 q, float lod) { return textureLod(uName, vec2(q.x + 0.5, 0.5 - q.y / uTall), lod).r; }
vec3 ray() {
  vec2 p = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y;
  return normalize(uRight * p.x + uUp * p.y + uFwd * ${FOCAL.toFixed(2)});
}
// White noise, so undersampling reads as film grain instead of a repeating pattern.
float grain(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
`

// Pass 1, small: the shafts. Each step also stands for one wavelength, and wavelengths
// bend by slightly different amounts, which is where the color at the edges comes from.
const SHAFTS = `${COMMON}
const int STEPS = 44;
void main() {
  vec3 rd = ray();
  float hit = rd.z < -0.02 ? min(-uEye.z / rd.z, 4.0) : 4.0;
  float from = max(0.0, hit - 1.3);
  float jit = grain(gl_FragCoord.xy + fract(uTime) * 61.0);
  vec3 sum = vec3(0.0);
  for (int i = 0; i < STEPS; i++) {
    float f = (float(i) + jit) / float(STEPS);
    vec3 x = uEye + rd * mix(hit, from, f * f);
    if (x.z < 0.0) continue;
    float s = fract(float(i) * 0.618 + jit) * 2.0 - 1.0;
    float k = x.z / (x.z - uLamp.z * (1.0 + s * 0.14));
    vec2 q = x.xy + (uLamp.xy - x.xy) * k;
    float open = name(q, clamp(log2(1.0 + k * 0.012 * uTexW), 1.0, 7.0));
    vec3 d = x - uLamp;
    vec3 tint = s < 0.0 ? mix(vec3(1.0, 0.76, 0.5), vec3(1.1, 0.42, 0.14), -s) : mix(vec3(1.0, 0.76, 0.5), vec3(0.34, 0.3, 0.86), s);
    sum += tint * tint * open * exp(-x.z * 2.2) / (dot(d, d) * 9.0 + 0.12) * f;
  }
  o = vec4(sum * (hit - from) / float(STEPS), 1.0);
}`

// Pass 2, full size: the letters themselves, with real thickness to their sides.
const LETTERS = `${COMMON}
uniform sampler2D uShafts;
uniform float uHaze, uBlur, uDepth, uSettle, uFade;
uniform vec3 uInk, uStop;
// Out of focus, one mip lookup shows its square texels, so spread four around the point.
float soft(vec2 q, float lod, vec2 turn) {
  if (lod < 1.5) return name(q, lod);
  vec2 a = turn * exp2(lod) * 0.7 / uTexW;
  vec2 b = vec2(-a.y, a.x);
  return 0.25 * (name(q + a, lod - 0.4) + name(q - a, lod - 0.4) + name(q + b, lod - 0.4) + name(q - b, lod - 0.4));
}
void main() {
  vec3 rd = ray();
  float jit = grain(gl_FragCoord.xy + fract(uTime) * 37.0);
  vec2 turn = vec2(cos(jit * 6.2832), sin(jit * 6.2832));
  float front = 0.0, stop = 0.0;
  vec3 col = vec3(0.0);
  if (rd.z < -0.02) {
    float t = -uEye.z / rd.z;
    vec2 q = uEye.xy + rd.xy * t;
    float px = t * uTexW / (uRes.y * ${FOCAL.toFixed(2)});
    float lod = log2(max(1.0, px + uBlur * abs(t - length(uEye)) * uTexW * 0.02));
    front = soft(q, lod, turn);
    stop = textureLod(uName, vec2(q.x + 0.5, 0.5 - q.y / uTall), lod).g;
    if (front > 0.002) {
      float through = front;
      vec3 side = vec3(0.0);
      vec2 slide = rd.xy / -rd.z * uDepth / 12.0;
      for (int i = 1; i <= 12; i++) {
        float next = min(through, soft(q + slide * (float(i) - jit), lod, turn));
        vec3 w = vec3(q + slide * float(i), -uDepth * float(i) / 12.0) - uLamp;
        side += (through - next) * mix(vec3(0.5, 0.1, 0.12), vec3(1.0, 0.5, 0.3), exp(-dot(w, w) * 30.0)) * 0.011 / (dot(w, w) + 0.012);
        through = next;
      }
      vec3 b = uEye + rd * (uLamp.z - uEye.z) / rd.z;
      float g = length(b.xy - uLamp.xy);
      vec3 sky = vec3(1.0, 0.9, 0.82) * 0.05 / (g * g + 0.012)
        + vec3(1.0, 0.34, 0.18) * 0.75 * exp(-g * 2.4)
        + vec3(0.2, 0.2, 0.62) * 0.55;
      col = sky * through + side;
    }
  }
  col += texture(uShafts, gl_FragCoord.xy / uRes).rgb * uHaze;
  col = 1.0 - exp(-col * 1.5);
  col += (grain(gl_FragCoord.xy + fract(uTime) * 97.0) - 0.5) * 0.022;
  // Landing: the wall clears to show the site while the letters turn into its ink.
  vec4 lit = vec4(max(col, 0.0), 1.0);
  vec4 ink = vec4(mix(uInk, uStop, stop / max(front, 0.01)) * front, front);
  // On the light theme white letters turn dark, so that swap happens quickly, midway.
  float swap = mix(uSettle, smoothstep(0.38, 0.6, uSettle), front);
  o = mix(lit, ink, swap) * uFade;
}`

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const norm = (a: Vec3): Vec3 => {
  const l = Math.hypot(...a)
  return [a[0] / l, a[1] / l, a[2] / l]
}
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]

function link(gl: WebGL2RenderingContext, fragment: string) {
  const program = gl.createProgram()!
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(type)!
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
  }
  gl.bindAttribLocation(program, 0, 'p')
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error('title shader failed to link')
  const seen = new Map<string, WebGLUniformLocation | null>()
  return {
    program,
    at: (name: string) => {
      if (!seen.has(name)) seen.set(name, gl.getUniformLocation(program, name))
      return seen.get(name)!
    },
  }
}

/** Sets up the renderer, or returns null where the GPU can't run it well. */
export function createTitleLight(canvas: HTMLCanvasElement, allowSlow: boolean) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: true, premultipliedAlpha: true, failIfMajorPerformanceCaveat: !allowSlow })
  if (!gl) return null
  let shafts: ReturnType<typeof link>
  let letters: ReturnType<typeof link>
  try {
    shafts = link(gl, SHAFTS)
    letters = link(gl, LETTERS)
  } catch {
    return null
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)

  const nameTex = gl.createTexture()
  const shaftTex = gl.createTexture()
  const target = gl.createFramebuffer()
  let texW = 1
  let tall = 0.2
  let quality = 1
  let small: [number, number] = [1, 1]

  const clamp = (min: number) => {
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, min)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
  }

  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5) * quality
    canvas.width = Math.max(1, Math.round(canvas.clientWidth * dpr))
    canvas.height = Math.max(1, Math.round(canvas.clientHeight * dpr))
    const scale = Math.min(0.5, 900 / Math.max(canvas.width, canvas.height))
    small = [Math.ceil(canvas.width * scale), Math.ceil(canvas.height * scale)]
    gl.bindTexture(gl.TEXTURE_2D, shaftTex)
    // Half floats keep the falloff smooth; 8-bit is the fallback where they can't be drawn to.
    const float = gl.getExtension('EXT_color_buffer_float')
    gl.texImage2D(gl.TEXTURE_2D, 0, float ? gl.RGBA16F : gl.RGBA8, small[0], small[1], 0, gl.RGBA, float ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, null)
    clamp(gl.LINEAR)
    gl.bindFramebuffer(gl.FRAMEBUFFER, target)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, shaftTex, 0)
  }

  return {
    resize,
    /** Drops the resolution once, for GPUs that can't keep up. */
    ease() {
      quality = 0.6
      resize()
    },
    /** Uploads the lettering: red is every letter, green only the full stop. */
    setName(source: HTMLCanvasElement) {
      texW = source.width
      tall = source.height / source.width
      gl.bindTexture(gl.TEXTURE_2D, nameTex)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source)
      gl.generateMipmap(gl.TEXTURE_2D)
      clamp(gl.LINEAR_MIPMAP_LINEAR)
    },
    draw(f: Frame, time: number, ink: Vec3, stop: Vec3) {
      const fwd = norm(sub(f.at, f.eye))
      const right = norm(cross(fwd, [0, 1, 0]))
      const up = cross(right, fwd)
      const pass = (p: typeof shafts, w: number, h: number) => {
        gl.useProgram(p.program)
        gl.viewport(0, 0, w, h)
        gl.uniform2f(p.at('uRes'), w, h)
        gl.uniform3fv(p.at('uEye'), f.eye)
        gl.uniform3fv(p.at('uRight'), right)
        gl.uniform3fv(p.at('uUp'), up)
        gl.uniform3fv(p.at('uFwd'), fwd)
        gl.uniform3fv(p.at('uLamp'), f.lamp)
        gl.uniform1f(p.at('uTall'), tall)
        gl.uniform1f(p.at('uTexW'), texW)
        gl.uniform1f(p.at('uTime'), time)
        gl.uniform1i(p.at('uName'), 0)
      }
      gl.activeTexture(gl.TEXTURE0)
      gl.bindTexture(gl.TEXTURE_2D, nameTex)
      gl.bindFramebuffer(gl.FRAMEBUFFER, target)
      pass(shafts, small[0], small[1])
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      pass(letters, canvas.width, canvas.height)
      gl.activeTexture(gl.TEXTURE1)
      gl.bindTexture(gl.TEXTURE_2D, shaftTex)
      gl.uniform1i(letters.at('uShafts'), 1)
      gl.uniform1f(letters.at('uHaze'), f.haze)
      gl.uniform1f(letters.at('uBlur'), f.blur)
      gl.uniform1f(letters.at('uDepth'), f.depth)
      gl.uniform1f(letters.at('uSettle'), f.settle)
      gl.uniform1f(letters.at('uFade'), f.fade)
      gl.uniform3fv(letters.at('uInk'), ink)
      gl.uniform3fv(letters.at('uStop'), stop)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      gl.activeTexture(gl.TEXTURE0)
    },
  }
}
