'use strict';
// Девушка: сетка MakeHuman (CC0), форма подбирается по обхватам. Грузится только на вкладке «Замеры».
const Figure = (() => {
  const KEYS = ['bust', 'under', 'waist', 'hips', 'thigh', 'calf'];
  let host = null, loading = null, R = null, want = null, yaw = -.38, bar = null;
  const script = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(Error(src)); document.head.append(s); });
  const step = v => { if (bar) bar.style.width = v + '%'; };
  async function pic(url) {
    try { const b = await (await fetch(url)).blob(); return await createImageBitmap(b, {imageOrientation: 'flipY'}); }
    catch (e) { return new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url; }); }
  }
  // веса форм из обхватов: сначала общая полнота по весу, затем точная подгонка каждого обхвата
  function solve(m, B) {
    const k = B.height / m.h, n = B.names, w = Object.fromEntries(n.map(x => [x, 0])), J = Object.fromEntries(n.map((x, i) => [x, B.J[i]]));
    const f = (m.bmi - 20.5); w.fat = Math.max(0, Math.min(1.5, f / 9)); w.thin = Math.max(0, Math.min(1, -f / 4));
    const x = {}; B.keys.forEach(q => x[q] = 0);
    const girth = i => { let c = B.girth[i] + J.fat[i] * w.fat + J.thin[i] * w.thin; for (const q of B.keys) c += x[q] >= 0 ? x[q] * J[q + '+'][i] : -x[q] * J[q + '-'][i]; return c; };
    for (let t = 0; t < 60; t++) B.keys.forEach((q, i) => { const r = m[KEYS[i]] * k - girth(i), g = r + x[q] * 0 >= 0 ? J[q + '+'][i] : -J[q + '-'][i]; x[q] = Math.max(-1.5, Math.min(2.4, x[q] + .6 * r / Math.max(2, Math.abs(g)))); });
    for (const q of B.keys) { w[q + '+'] = Math.max(0, x[q]); w[q + '-'] = Math.max(0, -x[q]); }
    return n.map(q => w[q]);
  }
  async function load() {
    step(8); const names = ['skin', 'hair', 'shoes', 'eye', 'brow', 'lash'];
    let done = 0; const tick = p => p.then(v => { step(8 + ++done * 11); return v; });
    const [, , ...tx] = await Promise.all([tick(window.THREE ? Promise.resolve() : script('https://cdn.jsdelivr.net/npm/three@0.149.0/build/three.min.js')), tick(window.MESH ? Promise.resolve() : script('body.js')), ...names.map(n => tick(pic(n + '.webp')))]);
    const T = THREE, B = window.MESH, raw = atob(B.b64), u8 = new Uint8Array(raw.length); for (let i = 0; i < raw.length; i++) u8[i] = raw.charCodeAt(i); B.b64 = '';
    const u16 = a => new Uint16Array(u8.buffer, a[0], a[1]), i16 = a => new Int16Array(u8.buffer, a[0], a[1]);
    B.parts.forEach(p => { p.idx = u16(p.idx); p.pos = i16(p.pos); p.uv = u16(p.uv); p.src = u16(p.src); p.d = p.d.map(d => [u16(d[0]), i16(d[1])]); });
    const g = new T.WebGLRenderer({antialias: true, alpha: true, powerPreference: 'high-performance'});
    g.outputEncoding = T.sRGBEncoding; g.toneMapping = T.ACESFilmicToneMapping; g.toneMappingExposure = .96; g.shadowMap.enabled = true; g.shadowMap.type = T.PCFSoftShadowMap;
    const sc = new T.Scene(), cam = new T.PerspectiveCamera(20, 1, 10, 120);
    // студийный свет: софтбоксы для отражений
    const es = new T.Scene(), box = (c, x, y, z, w, h, s) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({color: new T.Color(c).multiplyScalar(s), side: T.DoubleSide})); m.position.set(x, y, z); m.lookAt(0, 0, 0); es.add(m); };
    es.background = new T.Color('#57493d'); box('#fff3e2', -6, 7, 6, 7, 7, 5); box('#ffe2bf', 8, 3, -3, 3, 9, 5); box('#dfe6f2', -8, 1, -4, 3, 9, 3.5); box('#8a7460', 0, -7, 0, 14, 14, .8);
    const pm = new T.PMREMGenerator(g); sc.environment = pm.fromScene(es, .05).texture;
    const key = new T.DirectionalLight('#ffe6cc', 1.05); key.position.set(-9, 24, 15); key.target.position.set(0, 8, 0); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, {left: -11, right: 11, top: 12, bottom: -12, near: 5, far: 60}); key.shadow.bias = -.0012; key.shadow.normalBias = .07; key.shadow.radius = 5;
    const rim = new T.DirectionalLight('#ffd6a6', .6); rim.position.set(10, 13, -12); sc.add(key, key.target, rim);
    const tex = i => { const t = new T.Texture(tx[i]); t.flipY = !(window.ImageBitmap && tx[i] instanceof ImageBitmap); t.encoding = T.sRGBEncoding; t.anisotropy = 8; t.needsUpdate = true; return t; };
    const S = o => new T.MeshStandardMaterial(o), mat = {
      body: new T.MeshPhysicalMaterial({map: tex(0), roughness: .52, envMapIntensity: .42, sheen: .2, sheenColor: new T.Color('#ff9a78'), sheenRoughness: .5}),
      hair: S({map: tex(1), roughness: .45, envMapIntensity: .5, alphaTest: .5, side: T.DoubleSide}), clothes: S({map: tex(2), roughness: .6, envMapIntensity: .45, side: T.DoubleSide}),
      wisp: S({map: tex(1), color: '#c9b3a2', roughness: .5, envMapIntensity: .5, transparent: true, depthWrite: false, alphaTest: .02, side: T.DoubleSide}),
      eyes: S({map: tex(3), color: '#dff0e2', roughness: .12, envMapIntensity: .5, alphaTest: .3}), eyebrows: S({map: tex(4), roughness: .8, transparent: true, depthWrite: false}), eyelashes: S({map: tex(5), roughness: .8, transparent: true, depthWrite: false, side: T.DoubleSide}),
      suit: new T.MeshPhysicalMaterial({color: '#100c0a', roughness: .55, envMapIntensity: .22, side: T.DoubleSide})};
    mat.body.color.set('#f6e4d8'); mat.hair.color.set('#c9b3a2');
    // край ткани и бронзовый кант режутся в шейдере, поэтому ровные
    mat.suit.onBeforeCompile = s => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 cut;varying vec2 vCut;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvCut=cut;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vCut;').replace('#include <color_fragment>', '#include <color_fragment>\nfloat cf=(vCut.x-.5)*2.5;if(cf<0.)discard;float pw=fwidth(cf);float tr=1.-smoothstep(.055-pw,.055+pw,cf);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.40,.23,.11),tr);float sm=smoothstep(.0,.02+pw,abs(cf-.30))*.5+.5;if(vCut.y>.5&&cf<.4)diffuseColor.rgb*=sm;');
    };
    const pd = (r, h, y, m) => { const x = new T.Mesh(new T.CylinderGeometry(r, r, h, 96), m); x.position.y = y; x.receiveShadow = true; sc.add(x); return x; };
    const base = pd(1, .5, -.3, S({color: '#d9cbb9', roughness: .55, envMapIntensity: .4})), ring = pd(1.004, .07, -.12, S({color: '#c79a63', metalness: 1, roughness: .28}));
    const people = [0, 1].map(() => { const o = new T.Group(); o.meshes = B.parts.map(p => {
      const e = new T.BufferGeometry(), n = p.pos.length / 3; e.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3)); e.setAttribute('normal', new T.BufferAttribute(new Float32Array(n * 3), 3));
      const uv = new Float32Array(p.uv.length); for (let i = 0; i < uv.length; i++) uv[i] = p.uv[i] / 65535; e.setAttribute(p.n === 'suit' ? 'cut' : 'uv', new T.BufferAttribute(uv, 2)); e.setIndex(new T.BufferAttribute(p.idx, 1));
      const m = new T.Mesh(e, mat[p.n]); m.frustumCulled = false; m.castShadow = !/brow|lash|eyes/.test(p.n); m.receiveShadow = !/lash/.test(p.n); m.part = p; if (/brow/.test(p.n)) m.renderOrder = 1; if (/lash/.test(p.n)) m.renderOrder = 2; o.add(m); if (p.n === 'hair') { const f = new T.Mesh(e, mat.wisp); f.frustumCulled = false; f.renderOrder = 3; o.add(f); } return m; }); sc.add(o); return o; });
    R = {g, sc, cam, people, B, base, ring, cur: [null, null], goal: [null, null], t: 0, raf: 0};
    const c = g.domElement; let px = 0, down = false;
    c.setAttribute('role', 'img'); c.setAttribute('aria-label', 'Фигура девушки по твоим замерам. Её можно поворачивать.');
    c.addEventListener('pointerdown', e => { down = true; px = e.clientX; c.setPointerCapture(e.pointerId); }); c.addEventListener('pointermove', e => { if (!down) return; yaw += (e.clientX - px) * .011; px = e.clientX; ask(); }); for (const n of ['pointerup', 'pointercancel']) c.addEventListener(n, () => down = false);
    c.addEventListener('webglcontextlost', e => e.preventDefault()); c.addEventListener('webglcontextrestored', ask);
    R.ro = new ResizeObserver(ask); step(100);
  }
  function form(o, w) {
    let low = 1e9;
    for (const m of o.meshes) {
      const p = m.part, a = m.geometry.attributes.position.array, q = p.pos; for (let i = 0; i < a.length; i++) a[i] = q[i];
      p.d.forEach(([k, x], j) => { const s = w[j]; if (s) for (let i = 0; i < k.length; i++) { const v = k[i] * 3; a[v] += x[i * 3] * s; a[v + 1] += x[i * 3 + 1] * s; a[v + 2] += x[i * 3 + 2] * s; } });
      for (let i = 0; i < a.length; i++) a[i] /= 2000; if (p.n === 'clothes') for (let i = 1; i < a.length; i += 3) low = Math.min(low, a[i]);
      // сглаженные нормали без швов на развёртке
      const n = m.geometry.attributes.normal.array, s = p.src, I = p.idx, N = new Float32Array(a.length);
      for (let i = 0; i < I.length; i += 3) { const A = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3, ux = a[b] - a[A], uy = a[b + 1] - a[A + 1], uz = a[b + 2] - a[A + 2], vx = a[c] - a[A], vy = a[c + 1] - a[A + 1], vz = a[c + 2] - a[A + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (let t = 0; t < 3; t++) { const g = s[I[i + t]] * 3; N[g] += x; N[g + 1] += y; N[g + 2] += z; } }
      for (let i = 0; i < s.length; i++) { const g = s[i] * 3, l = Math.hypot(N[g], N[g + 1], N[g + 2]) || 1; n[i * 3] = N[g] / l; n[i * 3 + 1] = N[g + 1] / l; n[i * 3 + 2] = N[g + 2] / l; }
      m.geometry.attributes.position.needsUpdate = m.geometry.attributes.normal.needsUpdate = true;
    }
    o.lift = -low;
  }
  function draw(now) {
    R.raf = 0; if (!host || !host.isConnected) return;
    const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return;
    const p = Math.min(1, (now - R.t) / 800), e = 1 - (1 - p) ** 3, two = !!R.goal[1];
    R.people.forEach((o, i) => { o.visible = !!R.goal[i]; if (!R.goal[i]) { R.cur[i] = null; return; } const from = R.from[i] || R.goal[i]; if (R.dirty || p < 1) { R.cur[i] = R.goal[i].map((v, j) => from[j] + (v - from[j]) * e); form(o, R.cur[i]); } o.position.set(two ? (i ? 2.95 : -2.95) : 0, o.lift, 0); o.rotation.y = yaw; });
    if (p >= 1) R.dirty = false;
    const r = Math.min(2, devicePixelRatio || 1); if (R.g.getPixelRatio() !== r) R.g.setPixelRatio(r); const s = R.g.getSize(new THREE.Vector2()); if (s.x !== w || s.y !== h) R.g.setSize(w, h, false);
    const pr = two ? 6.3 : 3.7; R.base.scale.set(pr, 1, pr); R.ring.scale.set(pr, 1, pr);
    const a = w / h, need = Math.max(19.6, (two ? 12.6 : 8.2) / a), D = need / 2 / Math.tan(Math.PI / 18); R.cam.aspect = a; R.cam.position.set(0, 9.6, D); R.cam.lookAt(0, two ? 7.3 : 7.75, 0); R.cam.near = D - 14; R.cam.far = D + 20; R.cam.updateProjectionMatrix();
    R.g.render(R.sc, R.cam); if (p < 1) ask();
  }
  const ask = () => { if (R && !R.raf) R.raf = requestAnimationFrame(draw); };
  function apply() {
    if (!R || !want) return; const g = [solve(want[0], R.B), want[1] ? solve(want[1], R.B) : null]; R.from = [R.cur[0], R.cur[1]]; R.goal = g; R.dirty = true;
    R.t = R.cur[0] && !matchMedia('(prefers-reduced-motion:reduce)').matches ? performance.now() : -1e9; ask();
  }
  return {
    show(a, b) { want = [a, b]; apply(); },
    async mount(el) {
      host = el; bar = el.querySelector('#load u');
      try { await (loading = loading || load()); } catch (e) { console.error(e); loading = null; if (el.isConnected) el.querySelector('#load').textContent = 'Девушка не загрузилась. Проверь интернет и открой вкладку ещё раз'; return; }
      if (host !== el || !el.isConnected) return; el.prepend(R.g.domElement); R.ro.disconnect(); R.ro.observe(el); const l = el.querySelector('#load'); if (l) l.remove(); apply();
    }
  };
})();
