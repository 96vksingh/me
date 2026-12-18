// ============================================================================
//  96 — the particle engine
//  One cloud of particles, five bodies: the 96 logo, a planet, a galaxy,
//  a constellation network of the tool stack, and a double helix.
//  Every particle carries all five positions; the GPU blends between them.
// ============================================================================
import * as THREE from 'three';

export const SHAPES = ['logo', 'sphere', 'galaxy', 'network', 'helix'];

export const NODES = [
  { name: 'Python',           p: [-2.0,  1.2,  0.4] },
  { name: 'Django',           p: [-3.3,  2.4, -0.2] },
  { name: 'Flask',            p: [-3.5,  0.2,  0.1] },
  { name: 'Node.js',          p: [-0.5,  2.6,  0.3] },
  { name: 'React · Next.js',  p: [ 1.1,  3.2, -0.3] },
  { name: 'PostgreSQL',       p: [-2.5, -1.2,  0.3] },
  { name: 'Firestore',        p: [ 0.5,  1.1,  0.6] },
  { name: 'Redis',            p: [-1.0, -0.3, -0.3] },
  { name: 'Elasticsearch',    p: [-3.0, -2.7, -0.2] },
  { name: 'Google Cloud',     p: [ 2.4,  1.7,  0.2] },
  { name: 'AWS',              p: [ 1.5, -1.6,  0.4] },
  { name: 'Docker',           p: [ 0.4, -0.4,  0.2] },
  { name: 'Jenkins · CI/CD',  p: [ 3.4, -0.3, -0.3] },
  { name: 'Pub/Sub · events', p: [ 3.3,  3.0,  0.0] },
  { name: 'Linux · Shell',    p: [-0.6, -2.5,  0.5] },
  { name: 'Security · CEH',   p: [ 2.4, -3.0, -0.2] },
];
const EDGES = [
  [0, 1], [0, 2], [0, 3], [0, 7], [1, 5], [2, 5], [5, 8], [7, 11],
  [3, 4], [3, 6], [6, 9], [9, 13], [4, 9], [11, 12], [11, 10], [10, 12],
  [9, 12], [10, 15], [14, 15], [14, 11], [8, 14], [6, 11],
];

// ---------------------------------------------------------------- GLSL bits
const NOISE = /* glsl */`
vec3 mod289(vec3 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 mod289(vec4 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 permute(vec4 x){return mod289(((x*34.0)+1.0)*x);}
vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}
float snoise(vec3 v){
  const vec2 C=vec2(1.0/6.0,1.0/3.0);
  const vec4 D=vec4(0.0,0.5,1.0,2.0);
  vec3 i=floor(v+dot(v,C.yyy));
  vec3 x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz);
  vec3 l=1.0-g;
  vec3 i1=min(g.xyz,l.zxy);
  vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx;
  vec3 x2=x0-i2+C.yyy;
  vec3 x3=x0-D.yyy;
  i=mod289(i);
  vec4 p=permute(permute(permute(i.z+vec4(0.0,i1.z,i2.z,1.0))+i.y+vec4(0.0,i1.y,i2.y,1.0))+i.x+vec4(0.0,i1.x,i2.x,1.0));
  float n_=0.142857142857;
  vec3 ns=n_*D.wyz-D.xzx;
  vec4 j=p-49.0*floor(p*ns.z*ns.z);
  vec4 x_=floor(j*ns.z);
  vec4 y_=floor(j-7.0*x_);
  vec4 x=x_*ns.x+ns.yyyy;
  vec4 y=y_*ns.x+ns.yyyy;
  vec4 h=1.0-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy);
  vec4 b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.0+1.0;
  vec4 s1=floor(b1)*2.0+1.0;
  vec4 sh=-step(h,vec4(0.0));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy;
  vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x);
  vec3 p1=vec3(a0.zw,h.y);
  vec3 p2=vec3(a1.xy,h.z);
  vec3 p3=vec3(a1.zw,h.w);
  vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
  p0*=norm.x;p1*=norm.y;p2*=norm.z;p3*=norm.w;
  vec4 m=max(0.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0);
  m=m*m;
  return 42.0*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
}
vec3 rotY(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(c*p.x+s*p.z,p.y,-s*p.x+c*p.z);}
`;

const PARTICLE_VERT = /* glsl */`
uniform float uTime, uIntro, uTurb, uPR, uSize;
uniform float uW0;          // logo weight
uniform vec4  uW;           // sphere, galaxy, network, helix weights
uniform vec3  uMouse;
uniform float uMouseStr;
uniform vec3  uFocus;
uniform float uFocusStr;
attribute vec3 aSphere;
attribute vec3 aGalaxy;
attribute vec3 aNetA;
attribute vec3 aNetB;
attribute vec3 aHelix;
attribute vec4 aRand;       // x: colour, y: size, z: phase, w: edge offset
varying float vAlpha;
varying float vMix;
varying float vHi;
${NOISE}
void main(){
  vec3 pLogo = position;
  pLogo.z += sin(uTime*1.1 + position.x*1.3 + position.y)*0.09;

  vec3 pSph = aSphere * (1.0 + 0.035*sin(uTime*1.6 + aRand.z*6.2831));

  float gr = length(aGalaxy.xz);
  vec3 pGal = rotY(aGalaxy, uTime*0.32/(gr*0.55+0.5));

  float tt = fract(aRand.w + uTime*0.07*(0.4+aRand.x));
  vec3 pNet = mix(aNetA, aNetB, tt);
  pNet += vec3(sin(aRand.z*40.0+uTime), cos(aRand.z*31.0+uTime*1.3), sin(aRand.z*23.0))*0.035;

  float ha = aHelix.x + uTime*0.55;
  vec3 pHel = vec3(cos(ha)*aHelix.z, aHelix.y, sin(ha)*aHelix.z);

  vec3 p = pLogo*uW0 + pSph*uW.x + pGal*uW.y + pNet*uW.z + pHel*uW.w;

  // curl-ish turbulence: always a whisper, a storm while morphing
  float amp = 0.045 + uTurb;
  vec3 q = p*0.32 + vec3(0.0, uTime*0.12, aRand.x*0.5);
  vec3 n = vec3(snoise(q), snoise(q+vec3(19.1,3.3,7.7)), snoise(q+vec3(5.2,41.0,13.0)));
  p += n*amp*(0.55+aRand.x*0.9);

  // intro: particles fall in from deep space
  vec3 scatter = rotY(normalize(aSphere+0.0001)*(10.0+aRand.y*18.0), aRand.z*3.0);
  float e = clamp(uIntro*1.35 - aRand.x*0.35, 0.0, 1.0);
  e = e*e*(3.0-2.0*e);
  p = mix(scatter, p, e);

  vec4 world = modelMatrix * vec4(p, 1.0);

  // the cursor is a gravity well that pushes particles away
  vec2 dm = world.xy - uMouse.xy;
  float dl = length(dm);
  float push = smoothstep(2.0, 0.0, dl) * uMouseStr;
  world.xy += normalize(dm + 1e-4) * push * 0.85;
  world.z  += push * 0.8;

  float fd = distance(world.xyz, uFocus);
  vHi = smoothstep(1.0, 0.0, fd) * uFocusStr;

  vec4 mv = viewMatrix * world;
  gl_Position = projectionMatrix * mv;
  float size = uSize * (0.3 + aRand.y*aRand.y*1.7) * (1.0 + vHi*1.8 + push*0.8);
  gl_PointSize = size * uPR * (13.0 / -mv.z);

  vAlpha = 0.5 + 0.5*sin(uTime*2.2 + aRand.z*6.2831);
  vMix = clamp(aRand.x*0.4 + (p.x*0.1 - p.y*0.04 + 0.5)*0.6, 0.0, 1.0);
}
`;

const PARTICLE_FRAG = /* glsl */`
uniform vec3 uC1, uC2, uC3;
uniform float uDim;
varying float vAlpha;
varying float vMix;
varying float vHi;
void main(){
  vec2 c = gl_PointCoord - 0.5;
  float d = length(c);
  if (d > 0.5) discard;
  float k = smoothstep(0.5, 0.0, d);
  k = pow(k, 1.7);
  vec3 col = mix(uC1, uC2, smoothstep(0.15, 0.85, vMix));
  col = mix(col, uC3, step(0.9, vMix) * 0.9);
  col = mix(col, vec3(1.0), vHi*0.55 + k*k*0.22);
  gl_FragColor = vec4(col, k * (0.55 + vAlpha*0.6) * uDim);
}
`;

const STAR_VERT = /* glsl */`
uniform float uTravel, uPR, uStretch, uTime;
attribute float aEnd;
attribute vec2 aStar;       // x: size, y: phase
varying float vA;
varying float vTint;
void main(){
  vec3 p = position;
  p.z = mod(p.z + uTravel + 110.0, 120.0) - 110.0;
  p.z -= aEnd * uStretch;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float tw = 0.55 + 0.45*sin(uTime*1.7 + aStar.y*6.2831);
  gl_PointSize = min(aStar.x * uPR * tw * (55.0 / -mv.z), 9.0*uPR);
  float fadeNear = smoothstep(10.0, 2.0, p.z);
  float fadeFar  = smoothstep(-110.0, -80.0, p.z);
  vA = fadeNear * fadeFar * tw;
  vTint = aStar.y;
}
`;
const STAR_FRAG = /* glsl */`
uniform vec3 uC1, uC2;
uniform float uLine, uLineA;
varying float vA;
varying float vTint;
void main(){
  float a = 1.0;
  if (uLine < 0.5) {
    float d = length(gl_PointCoord - 0.5);
    if (d > 0.5) discard;
    a = pow(smoothstep(0.5, 0.0, d), 2.0);
  } else {
    a = uLineA;
  }
  vec3 col = mix(vec3(1.0), mix(uC1, uC2, vTint), 0.45);
  gl_FragColor = vec4(col, a * vA);
}
`;

const GLOW_VERT = /* glsl */`
varying vec2 vUv;
void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;
const GLOW_FRAG = /* glsl */`
uniform vec3 uC1, uC2;
uniform float uDim, uTime;
varying vec2 vUv;
void main(){
  float d = length(vUv - 0.5) * 2.0;
  float a = pow(max(0.0, 1.0 - d), 4.0) * 0.16;
  vec3 col = mix(uC1, uC2, 0.5 + 0.5*sin(uTime*0.3 + vUv.x*2.0));
  gl_FragColor = vec4(col, a * uDim);
}
`;

// --------------------------------------------------------- shape generators
const rnd = (a = 0, b = 1) => a + Math.random() * (b - a);
const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;

function sampleLogo(count) {
  // Draw the 96 mark on a hidden canvas and sample the lit pixels.
  const S = 10, W = 56 * S, H = 44 * S;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d', { willReadFrequently: true });
  ctx.setTransform(S, 0, 0, S, -4 * S, -10 * S);
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 5.5;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(19, 22, 8.5, 0, Math.PI * 2); ctx.stroke();
  ctx.stroke(new Path2D('M27.5 22V38Q27.5 48 17.5 48'));
  ctx.beginPath(); ctx.arc(45, 42, 8.5, 0, Math.PI * 2); ctx.stroke();
  ctx.stroke(new Path2D('M36.5 42V26Q36.5 16 46.5 16'));
  const data = ctx.getImageData(0, 0, W, H).data;
  const pts = [];
  for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) {
    if (data[(y * W + x) * 4 + 3] > 128) pts.push(x, y);
  }
  const worldW = 7.6, k = worldW / W;
  const out = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const j = (Math.random() * (pts.length / 2)) | 0;
    out[i * 3]     = (pts[j * 2] + rnd(-1, 1) - W / 2) * k;
    out[i * 3 + 1] = -(pts[j * 2 + 1] + rnd(-1, 1) - H / 2) * k;
    out[i * 3 + 2] = gauss() * 0.32;
  }
  return out;
}

function makeSphere(count) {
  const out = new Float32Array(count * 3);
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < count; i++) {
    const inner = Math.random() < 0.12;
    const y = 1 - (i / (count - 1)) * 2;
    const r = Math.sqrt(1 - y * y);
    const th = golden * i;
    const R = inner ? rnd(0.3, 2.4) : 2.75 + gauss() * 0.05;
    out[i * 3] = Math.cos(th) * r * R;
    out[i * 3 + 1] = y * R;
    out[i * 3 + 2] = Math.sin(th) * r * R;
  }
  return out;
}

function makeGalaxy(count) {
  const out = new Float32Array(count * 3);
  const arms = 3;
  for (let i = 0; i < count; i++) {
    const bulge = Math.random() < 0.16;
    let r, a, y;
    if (bulge) {
      r = Math.abs(gauss()) * 0.9;
      a = rnd(0, Math.PI * 2);
      y = gauss() * 0.35;
    } else {
      r = 0.4 + Math.pow(Math.random(), 0.75) * 5.6;
      const arm = (i % arms) / arms * Math.PI * 2;
      a = arm + r * 0.95 + gauss() * (0.55 / (r * 0.4 + 0.6));
      y = gauss() * 0.22 * (1.2 - r / 6.5);
    }
    out[i * 3] = Math.cos(a) * r;
    out[i * 3 + 1] = y;
    out[i * 3 + 2] = Math.sin(a) * r;
  }
  return out;
}

function makeNetwork(count) {
  const A = new Float32Array(count * 3), B = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    if (Math.random() < 0.32) {
      const n = NODES[(Math.random() * NODES.length) | 0].p;
      const s = Math.random() < 0.5 ? 0.09 : 0.26;
      const jx = gauss() * s, jy = gauss() * s, jz = gauss() * s;
      A[i * 3] = B[i * 3] = n[0] + jx;
      A[i * 3 + 1] = B[i * 3 + 1] = n[1] + jy;
      A[i * 3 + 2] = B[i * 3 + 2] = n[2] + jz;
    } else {
      let [a, b] = EDGES[(Math.random() * EDGES.length) | 0];
      if (Math.random() < 0.5) [a, b] = [b, a];
      const pa = NODES[a].p, pb = NODES[b].p;
      for (let c = 0; c < 3; c++) {
        A[i * 3 + c] = pa[c] + gauss() * 0.02;
        B[i * 3 + c] = pb[c] + gauss() * 0.02;
      }
    }
  }
  return [A, B];
}

function makeHelix(count) {
  const out = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    if (Math.random() < 0.24) {
      const step = Math.round(rnd(-9, 9));
      const y = step * 0.46;
      out[i * 3] = y * 1.35;
      out[i * 3 + 1] = y + gauss() * 0.02;
      out[i * 3 + 2] = rnd(-1.55, 1.55);
    } else {
      const y = rnd(-4.3, 4.3);
      const strand = Math.random() < 0.5 ? 0 : Math.PI;
      out[i * 3] = y * 1.35 + strand + gauss() * 0.06;
      out[i * 3 + 1] = y;
      out[i * 3 + 2] = 1.55 + gauss() * 0.08;
    }
  }
  return out;
}

// ------------------------------------------------------------------ scene
export function createScene(canvas, labelsEl, { count = 12000, reduced = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true, powerPreference: 'high-performance' });
  const PR = Math.min(window.devicePixelRatio || 1, 2);
  renderer.setPixelRatio(PR);
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 300);
  camera.position.set(0, 0, 14);

  const colors = {
    c1: new THREE.Color('#9d7bff'), c2: new THREE.Color('#2de2c5'), c3: new THREE.Color('#f7b7d9'),
  };
  const target = { c1: colors.c1.clone(), c2: colors.c2.clone(), c3: colors.c3.clone() };

  // ---- particles
  const geo = new THREE.BufferGeometry();
  const [netA, netB] = makeNetwork(count);
  geo.setAttribute('position', new THREE.BufferAttribute(sampleLogo(count), 3));
  geo.setAttribute('aSphere', new THREE.BufferAttribute(makeSphere(count), 3));
  geo.setAttribute('aGalaxy', new THREE.BufferAttribute(makeGalaxy(count), 3));
  geo.setAttribute('aNetA', new THREE.BufferAttribute(netA, 3));
  geo.setAttribute('aNetB', new THREE.BufferAttribute(netB, 3));
  geo.setAttribute('aHelix', new THREE.BufferAttribute(makeHelix(count), 3));
  const rand = new Float32Array(count * 4);
  for (let i = 0; i < count * 4; i++) rand[i] = Math.random();
  geo.setAttribute('aRand', new THREE.BufferAttribute(rand, 4));

  const uniforms = {
    uTime: { value: 0 }, uIntro: { value: reduced ? 1 : 0 }, uTurb: { value: 0 },
    uPR: { value: PR }, uSize: { value: count < 9000 ? 5.2 : 4.6 },
    uW0: { value: 1 }, uW: { value: new THREE.Vector4(0, 0, 0, 0) },
    uMouse: { value: new THREE.Vector3(99, 99, 0) }, uMouseStr: { value: 0 },
    uFocus: { value: new THREE.Vector3(99, 99, 99) }, uFocusStr: { value: 0 },
    uC1: { value: colors.c1 }, uC2: { value: colors.c2 }, uC3: { value: colors.c3 },
    uDim: { value: 1 },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms, vertexShader: PARTICLE_VERT, fragmentShader: PARTICLE_FRAG,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;

  const group = new THREE.Group();
  group.add(points);

  const glow = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.ShaderMaterial({
      uniforms: { uC1: uniforms.uC1, uC2: uniforms.uC2, uDim: uniforms.uDim, uTime: uniforms.uTime },
      vertexShader: GLOW_VERT, fragmentShader: GLOW_FRAG,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    })
  );
  glow.scale.setScalar(15);
  glow.position.z = -2;
  group.add(glow);
  scene.add(group);

  // ---- starfield: points + warp streaks share the same stars
  const STARS = count < 9000 ? 1400 : 2600;
  const sPos = new Float32Array(STARS * 3), sAttr = new Float32Array(STARS * 2);
  for (let i = 0; i < STARS; i++) {
    sPos[i * 3] = rnd(-70, 70); sPos[i * 3 + 1] = rnd(-45, 45); sPos[i * 3 + 2] = rnd(-110, 10);
    sAttr[i * 2] = Math.random() < 0.06 ? rnd(2.5, 4) : rnd(0.6, 1.8); sAttr[i * 2 + 1] = Math.random();
  }
  const starU = {
    uTravel: { value: 0 }, uPR: { value: PR }, uStretch: { value: 0 }, uTime: uniforms.uTime,
    uC1: uniforms.uC1, uC2: uniforms.uC2, uLine: { value: 0 }, uLineA: { value: 0 },
  };
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
  starGeo.setAttribute('aStar', new THREE.BufferAttribute(sAttr, 2));
  starGeo.setAttribute('aEnd', new THREE.BufferAttribute(new Float32Array(STARS), 1));
  const stars = new THREE.Points(starGeo, new THREE.ShaderMaterial({
    uniforms: starU, vertexShader: STAR_VERT, fragmentShader: STAR_FRAG,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  stars.frustumCulled = false;
  scene.add(stars);

  const lPos = new Float32Array(STARS * 6), lAttr = new Float32Array(STARS * 4), lEnd = new Float32Array(STARS * 2);
  for (let i = 0; i < STARS; i++) {
    for (let e = 0; e < 2; e++) {
      lPos.set(sPos.subarray(i * 3, i * 3 + 3), (i * 2 + e) * 3);
      lAttr.set(sAttr.subarray(i * 2, i * 2 + 2), (i * 2 + e) * 2);
      lEnd[i * 2 + e] = e;
    }
  }
  const lineGeo = new THREE.BufferGeometry();
  lineGeo.setAttribute('position', new THREE.BufferAttribute(lPos, 3));
  lineGeo.setAttribute('aStar', new THREE.BufferAttribute(lAttr, 2));
  lineGeo.setAttribute('aEnd', new THREE.BufferAttribute(lEnd, 1));
  const lineU = { ...starU, uLine: { value: 1 } };
  const streaks = new THREE.LineSegments(lineGeo, new THREE.ShaderMaterial({
    uniforms: lineU, vertexShader: STAR_VERT, fragmentShader: STAR_FRAG,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  streaks.frustumCulled = false;
  scene.add(streaks);

  // ---- labels for the network nodes
  const labels = NODES.map((n) => {
    const el = document.createElement('div');
    el.className = 'node-label';
    el.textContent = n.name;
    labelsEl.appendChild(el);
    return el;
  });

  // ---- state
  const S = {
    w: [1, 0, 0, 0, 0], wT: [1, 0, 0, 0, 0],
    x: 3, y: 0, s: 1, dim: 1, xT: 3, yT: 0, sT: 1, dimT: 1,
    turbT: 0, mouse: new THREE.Vector2(0, 0), mouseS: new THREE.Vector2(0, 0), mouseOn: 0,
    focus: -1, focusS: 0, warp: 0, velocity: 0, travel: 0, spin: 0, spinT: 0,
    morph: null, intro: reduced ? 1 : 0, introStart: -1, width: 1, height: 1, aspect: 1,
  };

  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    S.width = w; S.height = h; S.aspect = w / h;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  resize();
  window.addEventListener('resize', resize);

  window.addEventListener('pointermove', (e) => {
    S.mouse.set((e.clientX / S.width) * 2 - 1, -(e.clientY / S.height) * 2 + 1);
    S.mouseOn = e.pointerType === 'mouse' ? 1 : 0.6;
  }, { passive: true });
  document.addEventListener('pointerleave', () => { S.mouseOn = 0; });

  // ---- public api
  const api = {
    count,
    get shape() { const i = S.w.indexOf(Math.max(...S.w)); return SHAPES[i]; },
    get velocity() { return S.velocity; },
    setSection(state) {
      // state: { weights:[5], x, y, s, dim, turb }
      if (!S.morph) S.wT = state.weights;
      S.xT = state.x; S.yT = state.y; S.sT = state.s; S.dimT = state.dim; S.turbT = state.turb;
    },
    setVelocity(v) { S.velocity = v; },
    setTheme(c1, c2, c3) { target.c1.set(c1); target.c2.set(c2); target.c3.set(c3); },
    focusNode(i) { S.focus = i; },
    warp() { S.warp = 1; },
    spin() { S.spinT += Math.PI; },
    morph(name) {
      const i = SHAPES.indexOf(name);
      if (i < 0) { S.morph = null; return; }
      S.morph = name;
      S.wT = SHAPES.map((_, k) => (k === i ? 1 : 0));
    },
    release() { S.morph = null; },
    startIntro() { S.introStart = performance.now(); },
  };

  // ---- loop
  const clock = new THREE.Clock();
  const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), hit = new THREE.Vector3();
  const tmp = new THREE.Vector3();
  let running = true, time = 0;
  document.addEventListener('visibilitychange', () => { running = !document.hidden; if (running) { clock.getDelta(); loop(); } });

  const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

  function loop() {
    if (!running) return;
    requestAnimationFrame(loop);
    const dt = Math.min(clock.getDelta(), 0.05);
    time += dt * (reduced ? 0.25 : 1);
    uniforms.uTime.value = time;

    // intro
    if (S.introStart > 0 && S.intro < 1) {
      S.intro = Math.min(1, (performance.now() - S.introStart) / 2600);
    }
    uniforms.uIntro.value = S.intro;

    // shape weights + transform easing
    let turb = 0;
    for (let i = 0; i < 5; i++) {
      S.w[i] = damp(S.w[i], S.wT[i], 3.2, dt);
      turb += Math.abs(S.wT[i] - S.w[i]);
    }
    uniforms.uW0.value = S.w[0];
    uniforms.uW.value.set(S.w[1], S.w[2], S.w[3], S.w[4]);

    const visW = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.position.z * S.aspect;
    const fit = THREE.MathUtils.clamp(visW / 9.5, 0.5, 1);
    const narrow = S.aspect < 0.85;
    const xScale = narrow ? 0 : Math.min(1, visW / 20);
    S.x = damp(S.x, S.xT * xScale, 2.4, dt);
    S.y = damp(S.y, S.yT, 2.4, dt);
    S.s = damp(S.s, S.sT * fit, 2.4, dt);
    const dimT = narrow ? Math.min(S.dimT, 0.55) : S.dimT;
    S.dim = damp(S.dim, dimT, 3, dt);
    uniforms.uDim.value = S.dim * (0.4 + 0.6 * S.intro);

    S.warp = Math.max(0, S.warp - dt * 0.45);
    const warpE = S.warp * S.warp * (3 - 2 * S.warp);
    uniforms.uTurb.value = damp(uniforms.uTurb.value, Math.min(turb * 1.4, 1.6) + S.turbT + warpE * 2.2, 4, dt);

    // mouse → world plane
    S.mouseS.x = damp(S.mouseS.x, S.mouse.x, 6, dt);
    S.mouseS.y = damp(S.mouseS.y, S.mouse.y, 6, dt);
    ray.setFromCamera(S.mouseS, camera);
    if (ray.ray.intersectPlane(plane, hit)) uniforms.uMouse.value.copy(hit);
    uniforms.uMouseStr.value = damp(uniforms.uMouseStr.value, S.mouseOn, 3, dt);

    S.spin = damp(S.spin, S.spinT, 2.2, dt);
    group.position.set(S.x, S.y, 0);
    group.scale.setScalar(S.s);
    const galaxyTilt = S.w[2] * 0.55;
    group.rotation.x = damp(group.rotation.x, -S.mouseS.y * 0.18 + galaxyTilt + (reduced ? 0 : Math.sin(time * 0.3) * 0.04), 3, dt);
    group.rotation.y = damp(group.rotation.y, S.mouseS.x * 0.32 + (reduced ? 0 : Math.sin(time * 0.21) * 0.12), 3, dt);
    group.rotation.z = S.spin + S.w[2] * -0.18;
    glow.scale.setScalar(13 + S.w[2] * 6);
    group.updateMatrixWorld();

    // camera breathes with scroll velocity
    camera.position.x = damp(camera.position.x, S.mouseS.x * 0.4, 2, dt);
    camera.position.y = damp(camera.position.y, S.mouseS.y * 0.3, 2, dt);
    camera.lookAt(0, 0, 0);

    // starfield travel
    const speed = (reduced ? 0.3 : 1.2) + Math.min(Math.abs(S.velocity) * 0.03, 22) + warpE * 140;
    S.travel += dt * speed;
    starU.uTravel.value = S.travel;
    starU.uStretch.value = Math.min(speed * 0.14, 24);
    lineU.uLineA.value = THREE.MathUtils.clamp((speed - 6) / 30, 0, 0.85);
    streaks.visible = lineU.uLineA.value > 0.01;
    camera.fov = damp(camera.fov, 45 + warpE * 22, 4, dt);
    camera.updateProjectionMatrix();

    // colours
    colors.c1.lerp(target.c1, 1 - Math.exp(-3 * dt));
    colors.c2.lerp(target.c2, 1 - Math.exp(-3 * dt));
    colors.c3.lerp(target.c3, 1 - Math.exp(-3 * dt));

    // focus highlight + labels
    const netW = S.w[3];
    S.focusS = damp(S.focusS, S.focus >= 0 ? 1 : 0, 6, dt);
    if (S.focus >= 0) {
      tmp.fromArray(NODES[S.focus].p).applyMatrix4(group.matrixWorld);
      uniforms.uFocus.value.copy(tmp);
    }
    uniforms.uFocusStr.value = S.focusS * netW;

    for (let i = 0; i < labels.length; i++) {
      const el = labels[i];
      const op = netW * S.intro;
      if (op < 0.02) { if (el.style.opacity !== '0') el.style.opacity = '0'; continue; }
      tmp.fromArray(NODES[i].p).applyMatrix4(group.matrixWorld).project(camera);
      const sx = (tmp.x * 0.5 + 0.5) * S.width, sy = (-tmp.y * 0.5 + 0.5) * S.height;
      el.style.transform = `translate3d(${sx + 10}px, ${sy - 11}px, 0)`;
      el.style.opacity = (op * (narrow ? 0.7 : 1)).toFixed(3);
      el.classList.toggle('active', i === S.focus);
    }

    renderer.render(scene, camera);
  }
  loop();

  return api;
}
