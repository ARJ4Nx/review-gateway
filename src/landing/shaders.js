// The picture behind everything: misty sky, water, and the world under it.
export const NOISE = /* glsl */ `
  float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
  float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { v += a * noise(p); p = p * 2.03 + 17.1; a *= 0.5; } return v; }
  vec3 rgb(float r, float g, float b) { return pow(vec3(r, g, b) / 255.0, vec3(2.2)); }
`;

export const SKY = /* glsl */ `
  ${NOISE}
  vec3 sky(vec3 d, float t) {
    float y = max(d.y, 0.0);
    float az = atan(d.x, -d.z);
    vec3 low = rgb(236., 247., 244.), mid = rgb(176., 224., 224.), high = rgb(88., 162., 174.);
    vec3 c = mix(low, mid, smoothstep(0.0, 0.2, y));
    c = mix(c, high, smoothstep(0.14, 0.5, y));
    float cloud = fbm(vec2(az * 2.6 + t * 0.006, y * 10.0 - 1.2)) ;
    c = mix(c, rgb(246., 252., 250.), smoothstep(0.44, 0.78, cloud) * 0.6 * smoothstep(0.0, 0.08, y));
    // light coming through the mist
    float glow = exp(-pow(length(vec2((az - 0.12) * 1.1, (y - 0.11) * 2.6)), 2.0) * 11.0);
    c = mix(c, rgb(253., 255., 250.), glow * 0.7);
    // far shoreline, three layers that fade into the mist
    for (int i = 0; i < 3; i++) {
      float k = float(i);
      float ridge = 0.05 - k * 0.013 + (fbm(vec2(az * (3.0 + k * 2.4) + k * 31.7, k * 7.0)) - 0.5) * (0.13 - k * 0.026);
      float edge = smoothstep(ridge + 0.004, ridge - 0.004, d.y);
      vec3 land = mix(rgb(178., 214., 216.), rgb(124., 178., 184.), k * 0.5);
      land = mix(rgb(226., 243., 240.), land, smoothstep(0.0, 0.055, d.y));
      c = mix(c, land, edge * (0.5 + k * 0.12));
    }
    return c;
  }
`;

export const skyVert = /* glsl */ `
  varying vec3 vDir;
  void main() { vDir = position; gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); }
`;
export const skyFrag = /* glsl */ `
  uniform float uTime; varying vec3 vDir;
  ${SKY}
  void main() { gl_FragColor = vec4(sky(normalize(vDir), uTime), 0.0); }
`;

export const quadVert = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

// Ripples: each pixel is a point of water that pulls on its neighbours
export const simFrag = /* glsl */ `
  uniform sampler2D uPrev; uniform vec2 uTexel; uniform vec4 uDrops[10]; varying vec2 vUv;
  void main() {
    vec4 s = texture2D(uPrev, vUv);
    float sum = texture2D(uPrev, vUv + vec2(uTexel.x, 0.0)).r + texture2D(uPrev, vUv - vec2(uTexel.x, 0.0)).r
              + texture2D(uPrev, vUv + vec2(0.0, uTexel.y)).r + texture2D(uPrev, vUv - vec2(0.0, uTexel.y)).r;
    float vel = (s.g + (sum * 0.25 - s.r) * 1.5) * 0.985;
    float h = (s.r + vel) * 0.997;
    for (int i = 0; i < 10; i++) {
      float d = length(vUv - uDrops[i].xy) / max(uDrops[i].z, 1e-5);
      h += uDrops[i].w * exp(-d * d * 3.0) * (1.0 - d * d * 1.4);
    }
    vec2 e = smoothstep(vec2(0.0), vec2(0.06), vUv) * smoothstep(vec2(0.0), vec2(0.06), 1.0 - vUv);
    float k = mix(0.9, 1.0, e.x * e.y);
    gl_FragColor = vec4(clamp(h * k, -2.0, 2.0), vel * k, 0.0, 1.0);
  }
`;

export const waterVert = /* glsl */ `
  varying vec3 vWorld; varying vec4 vMirror; uniform mat4 uMirror;
  void main() { vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; vMirror = uMirror * w; gl_Position = projectionMatrix * viewMatrix * w; }
`;
export const waterFrag = /* glsl */ `
  uniform sampler2D uReflect, uSim; uniform float uTime, uSize, uTexel; uniform vec2 uCentre; uniform float uCalm;
  varying vec3 vWorld; varying vec4 vMirror;
  ${SKY}
  void main() {
    vec3 toCam = cameraPosition - vWorld;
    float dist = length(toCam);
    vec3 v = toCam / dist;
    vec2 uv = (vWorld.xz - uCentre) / uSize + 0.5;
    vec2 g = vec2(0.0);
    float h = 0.0;
    if (uv.x > 0.0 && uv.x < 1.0 && uv.y > 0.0 && uv.y < 1.0) {
      h = texture2D(uSim, uv).r;
      g = vec2(texture2D(uSim, uv + vec2(uTexel, 0.0)).r - texture2D(uSim, uv - vec2(uTexel, 0.0)).r,
               texture2D(uSim, uv + vec2(0.0, uTexel)).r - texture2D(uSim, uv - vec2(0.0, uTexel)).r);
    }
    vec2 p = vWorld.xz;
    float near = 1.0 / (1.0 + dist * 0.06);
    vec2 swell = vec2(noise(p * vec2(0.9, 2.2) + uTime * 0.16) - 0.5, noise(p * vec2(0.8, 2.6) - uTime * 0.19 + 9.0) - 0.5) * 0.028
               + vec2(noise(p * vec2(3.0, 7.0) + uTime * 0.5) - 0.5, noise(p * vec2(3.0, 8.0) - uTime * 0.42 + 4.0) - 0.5) * 0.014 * near;
    vec3 n = normalize(vec3(-g.x * 1.5 - swell.x, 1.0, -g.y * 1.5 - swell.y));
    vec2 mir = vMirror.xy / vMirror.w + n.xz * vec2(0.34, 0.5) * (0.35 + 0.65 * near);
    vec3 refl = texture2D(uReflect, clamp(mir, 0.001, 0.999)).rgb;
    float f = 0.1 + 0.9 * pow(1.0 - clamp(dot(v, n), 0.0, 1.0), 3.2);
    vec3 body = mix(rgb(24., 122., 132.), rgb(152., 228., 212.), smoothstep(3.0, 16.0, dist));
    body += h * vec3(0.10, 0.22, 0.2);
    vec3 c = mix(body, refl * vec3(0.93, 0.985, 0.98), f);
    vec3 sun = normalize(vec3(0.16, 0.24, -1.0));
    float s = pow(max(dot(reflect(-v, n), sun), 0.0), 420.0);
    c += s * vec3(1.0, 1.0, 0.95) * 0.45;
    float rim = clamp(length(g) * 1.7, 0.0, 1.0);
    c += rim * rim * vec3(0.55, 0.62, 0.6) * clamp(dot(normalize(g + 1e-5), vec2(-0.2, -0.98)), 0.0, 1.0);
    c = mix(c, rgb(228., 243., 241.), smoothstep(14.0, 60.0, dist) * 0.92);
    gl_FragColor = vec4(c, 0.0);
  }
`;

export const addFrag = /* glsl */ `
  uniform sampler2D uTex; uniform float uWeight; varying vec2 vUv;
  void main() { gl_FragColor = texture2D(uTex, vUv) * uWeight; }
`;

// Last step: the waterline that climbs the screen, the deep below it, and a little grain to stop banding
export const finalFrag = /* glsl */ `
  uniform sampler2D uTex; uniform float uTime, uLine, uAspect, uChop; varying vec2 vUv;
  ${NOISE}
  float surface(float x) {
    x *= uAspect;
    return sin(x * 2.1 + uTime * 0.9) * 0.011 + sin(x * 4.7 - uTime * 1.35) * 0.007 + sin(x * 9.3 + uTime * 2.1) * 0.003
      + (noise(vec2(x * 3.0, uTime * 0.7)) - 0.5) * uChop;
  }
  vec3 deep(vec2 uv) {
    vec3 c = mix(rgb(3., 26., 34.), rgb(16., 104., 114.), smoothstep(-0.1, 1.15, uv.y));
    vec2 q = vec2((uv.x - 0.56) * uAspect, uv.y - 1.5);
    float a = atan(q.x, -q.y);
    float rays = fbm(vec2(a * 7.0 + uTime * 0.03, uTime * 0.07)) * 0.6 + noise(vec2(a * 22.0 - uTime * 0.06, uTime * 0.12)) * 0.4;
    c += rgb(150., 238., 232.) * smoothstep(0.38, 0.86, rays) * smoothstep(-0.15, 1.0, uv.y) * exp(-abs(a) * 1.5) * 0.5;
    c += rgb(120., 220., 214.) * exp(-pow(length(q * vec2(0.7, 1.0)), 2.0) * 1.8) * 0.75;
    for (int i = 0; i < 3; i++) {
      float k = float(i) + 1.0;
      vec2 p = uv * vec2(uAspect, 1.0) * (5.0 + k * 4.0) + vec2(sin(uTime * 0.2 + k) * 0.2, -uTime * (0.1 + 0.05 * k));
      vec2 id = floor(p);
      float r = hash(id + k * 13.0);
      vec2 o = vec2(hash(id + 3.1), hash(id + 7.7)) * 0.7 + 0.15;
      float d = length(fract(p) - o);
      c += rgb(190., 246., 240.) * smoothstep(0.03 + r * 0.05, 0.0, d) * step(0.8, r) * 0.45;
    }
    return c;
  }
  void main() {
    vec4 s = texture2D(uTex, vUv);
    vec3 c = s.rgb;
    // the corners sink into teal, like the edge of a lens
    vec2 e = (vUv - vec2(0.5, 0.6)) * vec2(1.0, 0.95);
    c = mix(c, c * rgb(120., 196., 202.), smoothstep(0.3, 0.86, length(e)) * 0.6 * (1.0 - s.a));
    if (uLine > -0.1) {
      float line = uLine + surface(vUv.x);
      float d = line - vUv.y;
      if (d > 0.0) {
        float bend = exp(-d * 26.0) * 0.03;
        vec4 o = texture2D(uTex, vUv + vec2(sin(vUv.y * 60.0 + uTime * 2.0) * 0.0003, bend));
        vec3 under = deep(vUv);
        c = mix(under, o.rgb * rgb(196., 240., 240.), o.a);
        c += rgb(200., 255., 248.) * exp(-d * 46.0) * 0.55;
      } else {
        c = mix(c, rgb(255., 255., 255.), exp(d * 420.0) * 0.85);
      }
    }
    c = pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2));
    c += (hash(gl_FragCoord.xy + fract(uTime) * 61.0) - 0.5) / 160.0;
    gl_FragColor = vec4(c, 1.0);
  }
`;
