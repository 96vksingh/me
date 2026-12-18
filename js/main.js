// ============================================================================
//  96 — interface: scroll choreography, theme, terminal, easter eggs
// ============================================================================
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

const EMAIL = '96vksingh@duck.com';
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const small = innerWidth < 760 || (navigator.hardwareConcurrency || 8) <= 4;
const SHAPES = ['logo', 'sphere', 'galaxy', 'network', 'helix'];
const THEMES = ['nebula', 'starlight', 'aurora'];

let scene = null;
// ?still renders the page without intro transitions (used for the social preview image)
if (new URLSearchParams(location.search).has('still')) document.documentElement.classList.add('still');

// ------------------------------------------------------------ theme
function cssVar(name) { return getComputedStyle(document.documentElement).getPropertyValue(name).trim(); }
function setTheme(name, persist = true) {
  if (!THEMES.includes(name)) return false;
  document.documentElement.dataset.theme = name;
  $$('[data-set-theme]').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.setTheme === name)));
  $('meta[name="theme-color"]').setAttribute('content', cssVar('--bg'));
  scene?.setTheme(cssVar('--c1'), cssVar('--c2'), cssVar('--c3'));
  if (persist) try { localStorage.setItem('96-theme', name); } catch { /* private mode */ }
  return true;
}
let saved = 'nebula';
try { saved = localStorage.getItem('96-theme') || 'nebula'; } catch { /* ignore */ }
setTheme(saved, false);
$$('[data-set-theme]').forEach((b) => b.addEventListener('click', () => setTheme(b.dataset.setTheme)));

// ------------------------------------------------------------ 3D scene
async function boot() {
  try {
    const probe = document.createElement('canvas');
    if (!(probe.getContext('webgl2') || probe.getContext('webgl'))) throw new Error('no webgl');
    const { createScene } = await import('./scene.js');
    scene = createScene($('#scene'), $('#labels'), { count: small ? 6500 : 13000, reduced });
    scene.setTheme(cssVar('--c1'), cssVar('--c2'), cssVar('--c3'));
    $('#hudCount').textContent = scene.count.toLocaleString('en-US');
  } catch (err) {
    document.body.classList.add('no-webgl');
    console.info('[96] running without WebGL:', err.message);
  }
}

// ------------------------------------------------------------ hero split + typed roles
$$('.split').forEach((el) => {
  const nodes = [...el.childNodes];
  el.textContent = '';
  let i = 0;
  nodes.forEach((n) => {
    if (n.nodeType === 3) {
      [...n.textContent].forEach((ch) => {
        const s = document.createElement('span');
        s.className = 'char';
        s.textContent = ch;
        s.style.transitionDelay = `${0.15 + i++ * 0.045}s`;
        el.appendChild(s);
      });
    } else {
      n.classList.add('char');
      n.style.transitionDelay = `${0.15 + i++ * 0.045}s`;
      el.appendChild(n);
    }
  });
});

const ROLES = [
  'build backends that hold',
  'run serverless pipelines on GCP & AWS',
  'make slow APIs fast',
  'map risk with Earth Engine',
  'break things, ethically',
  'do my best work after midnight',
];
function typeRoles() {
  const el = $('#typed');
  if (reduced) return;
  let r = 0, c = ROLES[0].length, dir = -1, hold = 70;
  setInterval(() => {
    if (hold-- > 0) return;
    c += dir;
    el.textContent = ROLES[r].slice(0, c);
    if (dir < 0 && c <= 0) { dir = 1; r = (r + 1) % ROLES.length; hold = 6; }
    else if (dir > 0 && c >= ROLES[r].length) { dir = -1; hold = 70; }
  }, 38);
}

// ------------------------------------------------------------ reveal on scroll
const io = new IntersectionObserver((entries) => {
  entries.forEach((e) => {
    if (!e.isIntersecting) return;
    e.target.classList.add('in');
    $$('.count', e.target).forEach(countUp);
    io.unobserve(e.target);
  });
}, { threshold: 0.15, rootMargin: '0px 0px -8% 0px' });
$$('.reveal').forEach((el) => {
  const sibs = $$(':scope > .reveal', el.parentElement);
  el.style.setProperty('--d', `${Math.max(0, sibs.indexOf(el)) * 0.08}s`);
  io.observe(el);
});

function countUp(el) {
  const to = +el.dataset.to, t0 = performance.now();
  const tick = (t) => {
    const k = Math.min(1, (t - t0) / 1400);
    el.textContent = String(Math.round(to * (1 - Math.pow(1 - k, 3)))).padStart(2, '0');
    if (k < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

// ------------------------------------------------------------ scroll choreography
const panels = $$('[data-shape]');
const navLinks = $$('.nav nav a');
let tops = [];
function measure() {
  tops = panels.map((p) => p.getBoundingClientRect().top + scrollY);
}
const stateOf = (p) => {
  const i = SHAPES.indexOf(p.dataset.shape);
  const y = +p.dataset.y, my = p.dataset.my !== undefined ? +p.dataset.my : y * 0.4;
  return { w: SHAPES.map((_, k) => (k === i ? 1 : 0)), x: +p.dataset.x, y, my, s: +p.dataset.s, dim: +p.dataset.dim };
};
const states = panels.map(stateOf);
const lerp = (a, b, t) => a + (b - a) * t;
const narrow = () => innerWidth / innerHeight < 0.85;
const smooth = (t) => t * t * (3 - 2 * t);

function sectionState() {
  const vh = innerHeight, vc = scrollY + vh * 0.5, band = vh * 0.38;
  let k = 0;
  for (let i = 0; i < tops.length; i++) if (tops[i] <= vc) k = i;
  // nearest boundary: top of k (between k-1 and k) or top of k+1
  let a = k, b = k, t = 0;
  if (k + 1 < tops.length && vc > tops[k + 1] - band) { a = k; b = k + 1; t = (vc - (tops[k + 1] - band)) / (2 * band); }
  else if (k > 0 && vc < tops[k] + band) { a = k - 1; b = k; t = (vc - (tops[k] - band)) / (2 * band); }
  t = smooth(Math.min(1, Math.max(0, t)));
  const A = states[a], B = states[b];
  return {
    weights: A.w.map((v, i) => lerp(v, B.w[i], t)),
    x: lerp(A.x, B.x, t), y: narrow() ? lerp(A.my, B.my, t) : lerp(A.y, B.y, t), s: lerp(A.s, B.s, t), dim: lerp(A.dim, B.dim, t), turb: 0,
    active: t < 0.5 ? a : b,
  };
}

const pipeline = $('#pipeline');
const pipeItems = $$('li', pipeline);
const bar = $('#progressBar');
let lastY = scrollY, vel = 0;

function onFrame() {
  const st = sectionState();
  scene?.setSection(st);

  const dy = scrollY - lastY; lastY = scrollY;
  vel = vel * 0.86 + dy * 60 * 0.14;
  scene?.setVelocity(vel);

  const max = document.documentElement.scrollHeight - innerHeight;
  bar.style.transform = `scaleX(${max > 0 ? scrollY / max : 0})`;

  document.body.classList.toggle('at-end', st.active === panels.length - 1);
  const id = panels[st.active].id;
  navLinks.forEach((a) => a.classList.toggle('active', id && a.getAttribute('href') === `#${id}`));

  const r = pipeline.getBoundingClientRect();
  const vertical = innerWidth <= 1000;
  const p = Math.min(1, Math.max(0, vertical
    ? (innerHeight * 0.7 - r.top) / r.height
    : (innerHeight * 0.85 - r.top) / (innerHeight * 0.5)));
  pipeline.style.setProperty('--p', p.toFixed(3));
  pipeItems.forEach((li, i) => li.classList.toggle('lit', p >= (vertical ? i / pipeItems.length : i / (pipeItems.length - 1)) - 0.001 && p > 0));

  requestAnimationFrame(onFrame);
}

setInterval(() => {
  if (!scene) return;
  $('#hudShape').textContent = scene.shape;
  $('#hudVel').textContent = Math.min(0.99, Math.abs(scene.velocity) / 4000 + 0.01).toFixed(2);
}, 200);

// ------------------------------------------------------------ cards: 3D tilt + light
$$('.card').forEach((card) => {
  card.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const r = card.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    card.style.setProperty('--mx', `${x * 100}%`);
    card.style.setProperty('--my', `${y * 100}%`);
    card.style.setProperty('--ry', `${(x - 0.5) * 10}deg`);
    card.style.setProperty('--rx', `${(0.5 - y) * 8}deg`);
  });
  card.addEventListener('pointerleave', () => {
    card.style.setProperty('--rx', '0deg');
    card.style.setProperty('--ry', '0deg');
  });
});

// ------------------------------------------------------------ stack ↔ constellation
$$('[data-node]').forEach((li) => {
  li.tabIndex = 0;
  const on = () => scene?.focusNode(+li.dataset.node);
  const off = () => scene?.focusNode(-1);
  li.addEventListener('pointerenter', on);
  li.addEventListener('pointerleave', off);
  li.addEventListener('focus', on);
  li.addEventListener('blur', off);
});

// ------------------------------------------------------------ brand: turn it upside down
$('.brand').addEventListener('click', () => scene?.spin());

// ------------------------------------------------------------ warp
function warp() {
  scene?.warp();
  document.body.classList.add('warping');
  setTimeout(() => document.body.classList.remove('warping'), 1600);
}

// ------------------------------------------------------------ konami
const KONAMI = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
let kpos = 0;
addEventListener('keydown', (e) => {
  if (e.target.matches('input, textarea')) return;
  kpos = e.key === KONAMI[kpos] ? kpos + 1 : (e.key === KONAMI[0] ? 1 : 0);
  if (kpos === KONAMI.length) {
    kpos = 0;
    warp();
    const next = THEMES[(THEMES.indexOf(document.documentElement.dataset.theme) + 1) % THEMES.length];
    setTimeout(() => setTheme(next), 600);
  }
});

// ------------------------------------------------------------ terminal
const term = $('#termBody'), form = $('#termForm'), input = $('#termIn');
const esc = (s) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const history = [];
let hpos = 0;

function print(html, cls = 'out') {
  const d = document.createElement('div');
  d.className = cls;
  d.innerHTML = html;
  term.appendChild(d);
  term.scrollTop = term.scrollHeight;
}
function echoCmd(cmd) {
  print(`<span class="ps1">guest@96</span><span class="ps2">~ $</span>${esc(cmd)}`, 'cmd');
}

const NEOFETCH = () => {
  const art = [
    '▄▀▀▀▄   ▄▀▀▀',
    '█   █  █    ',
    ' ▀▀▀█  █▀▀▀▄',
    '    █  █   █',
    '▀▀▀▀    ▀▀▀ ',
  ].join('\n');
  const info = [
    `<span class="hi">guest</span>@<span class="hi">96</span>`,
    `<span class="ok">role</span>     backend · cloud · security`,
    `<span class="ok">cloud</span>    gcp, aws · serverless`,
    `<span class="ok">langs</span>    python, node.js, sql, shell`,
    `<span class="ok">uptime</span>   mostly nocturnal`,
  ].join('\n');
  return `<div class="nf"><div class="nf-art">${art}</div><div>${info}</div></div>`;
};

const COMMANDS = {
  help: () => [
    '<span class="hi">available commands</span>',
    '  <span class="ok">whoami</span>          who is this',
    '  <span class="ok">work</span>            selected projects',
    '  <span class="ok">stack</span>           tools in orbit',
    '  <span class="ok">certs</span>           certifications &amp; awards',
    '  <span class="ok">contact</span>         ways to reach me',
    '  <span class="ok">theme</span> [name]    nebula · starlight · aurora',
    '  <span class="ok">morph</span> [shape]   logo · sphere · galaxy · network · helix · off',
    '  <span class="ok">warp</span>            engage hyperdrive',
    '  <span class="ok">flip</span>            turn the 96 upside down',
    '  <span class="ok">neofetch</span>        system info',
    '  <span class="ok">clear</span>           wipe the screen',
  ].join('\n'),
  whoami: () => 'Vishal Singh, a.k.a. 96.\nBackend engineer, 6+ years. Python and Node.js on GCP and AWS.\nServerless, event-driven, search and geospatial.\nAWS Certified Developer and Certified Ethical Hacker.',
  work: () => [
    '<span class="hi">01</span>  climate-risk intelligence platform   serverless · earth engine   2024→',
    '<span class="hi">02</span>  workplace occupancy analytics        python · aws               2022–23',
    '<span class="hi">03</span>  commerce &amp; payments backends        node.js · gcp              2020–22',
    '<span class="hi">04</span>  travel back-office automation        django · aws',
    '<span class="hi">05</span>  fledge: image → hashtags             tensorflow · vision api',
    '',
    'scroll up to <a href="#work">#work</a> for the details.',
  ].join('\n'),
  stack: () => 'languages   python · javascript · node.js · sql · shell\nframeworks  django · flask · express · react · next.js\ndata        postgresql · mysql · firestore · dynamodb · redis · elasticsearch\ncloud       gcp (cloud run, functions, tasks, pub/sub, earth engine)\n            aws (lambda, sns, dynamodb, cloudwatch)\ndelivery    docker · jenkins · github actions · nginx · sentry · kibana\n\ntip: <span class="ok">morph network</span> to see them as a constellation.',
  certs: () => '<span class="ok">cert</span>   AWS Certified Developer – Associate   Amazon Web Services\n<span class="ok">cert</span>   AWS Certified Cloud Practitioner      Amazon Web Services\n<span class="ok">cert</span>   Certified Ethical Hacker v10          EC-Council\n<span class="hi">award</span>  International IoT Design Contest      WIZnet\n<span class="hi">award</span>  2nd place, Tag Coding                 Techleons 2018',
  contact: () => `email     <a href="mailto:${EMAIL}">${EMAIL}</a>\ngithub    <a href="https://github.com/96vksingh" target="_blank" rel="noopener">github.com/96vksingh</a>\nlinkedin  <a href="https://linkedin.com/in/96vksingh" target="_blank" rel="noopener">linkedin.com/in/96vksingh</a>`,
  theme: (arg) => {
    if (!arg) return `current theme: <span class="hi">${document.documentElement.dataset.theme}</span>\nusage: theme ${THEMES.join(' | ')}`;
    return setTheme(arg) ? `<span class="ok">✓</span> theme set to ${esc(arg)}` : `unknown theme "${esc(arg)}". try: ${THEMES.join(', ')}`;
  },
  morph: (arg) => {
    if (!scene) return 'the 3D engine is offline on this device.';
    if (!arg) return `usage: morph ${SHAPES.join(' | ')} | off`;
    if (arg === 'off') { scene.release(); return '<span class="ok">✓</span> the sky follows your scroll again.'; }
    if (!SHAPES.includes(arg)) return `unknown shape "${esc(arg)}".`;
    scene.morph(arg);
    return `<span class="ok">✓</span> morphing ${scene.count.toLocaleString('en-US')} particles into a ${arg}…  (morph off to release)`;
  },
  warp: () => { warp(); return '<span class="hi">engaging hyperdrive…</span> hold on.'; },
  flip: () => { scene?.spin(); return 'flipped. still reads 96. that\'s the point.'; },
  neofetch: NEOFETCH,
  date: () => new Date().toString(),
  echo: (_, raw) => esc(raw),
  ls: () => 'about/  work/  stack/  recognition/  contact/  .secrets',
  cat: (arg) => arg === '.secrets' ? 'there are no secrets here. a CEH keeps them elsewhere. 😉' : `cat: ${esc(arg || '')}: try "ls"`,
  sudo: (arg, raw) => /hire/.test(raw)
    ? `<span class="ok">permission granted.</span> say hi → <a href="mailto:${EMAIL}">${EMAIL}</a>`
    : 'guest is not in the sudoers file. this incident will be reported. (try: sudo hire-me)',
  rm: () => 'nice try. this box was hardened by an ethical hacker.',
  exit: () => 'there is no escape. only <span class="ok">warp</span>.',
  hello: () => 'hey 👋 type <span class="ok">help</span> to look around.',
};
COMMANDS.hi = COMMANDS.hello;
COMMANDS.projects = COMMANDS.work;
COMMANDS.about = COMMANDS.whoami;

function run(raw) {
  const line = raw.trim();
  echoCmd(line);
  if (!line) return;
  history.push(line); hpos = history.length;
  const [cmd, ...rest] = line.split(/\s+/);
  const name = cmd.toLowerCase();
  if (name === 'clear') { term.innerHTML = ''; return; }
  const fn = COMMANDS[name];
  print(fn ? fn((rest[0] || '').toLowerCase(), rest.join(' ')) : `zsh: command not found: ${esc(cmd)}. type <span class="ok">help</span>.`);
}

form.addEventListener('submit', (e) => { e.preventDefault(); run(input.value); input.value = ''; });
input.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowUp' && history.length) { hpos = Math.max(0, hpos - 1); input.value = history[hpos]; e.preventDefault(); }
  else if (e.key === 'ArrowDown') { hpos = Math.min(history.length, hpos + 1); input.value = history[hpos] || ''; e.preventDefault(); }
  else if (e.key === 'Tab') {
    e.preventDefault();
    const v = input.value.trim().toLowerCase();
    const parts = v.split(/\s+/);
    if (parts.length === 1) {
      const m = Object.keys(COMMANDS).concat('clear').filter((c) => c.startsWith(v));
      if (m.length === 1) input.value = `${m[0]} `; else if (m.length) print(m.join('  '));
    } else {
      const pool = parts[0] === 'theme' ? THEMES : parts[0] === 'morph' ? [...SHAPES, 'off'] : [];
      const m = pool.filter((c) => c.startsWith(parts[1]));
      if (m.length === 1) input.value = `${parts[0]} ${m[0]}`;
    }
  }
});
$('#term').addEventListener('click', (e) => { if (!e.target.closest('a') && !getSelection().toString()) input.focus({ preventScroll: true }); });

// type a little intro the first time the terminal comes into view
const termIO = new IntersectionObserver(async ([e]) => {
  if (!e.isIntersecting) return;
  termIO.disconnect();
  const demo = 'neofetch';
  if (!reduced) {
    for (let i = 0; i <= demo.length; i++) { input.value = demo.slice(0, i); await new Promise((r) => setTimeout(r, 90)); }
    await new Promise((r) => setTimeout(r, 250));
  }
  input.value = '';
  run(demo);
  print('\ntype <span class="ok">help</span> to see what this shell can do.');
}, { threshold: 0.5 });
termIO.observe($('#term'));

// ------------------------------------------------------------ go
$('#year').textContent = new Date().getFullYear();
addEventListener('resize', measure);
addEventListener('load', measure);

(async () => {
  const t0 = performance.now();
  await Promise.all([boot(), Promise.race([document.fonts?.ready, new Promise((r) => setTimeout(r, 1800))])]);
  measure();
  requestAnimationFrame(onFrame);
  await new Promise((r) => setTimeout(r, Math.max(0, 900 - (performance.now() - t0))));
  $('#loader').classList.add('done');
  scene?.startIntro();
  setTimeout(() => $('.hero-title').classList.add('in'), 250);
  setTimeout(typeRoles, 2200);
})();
