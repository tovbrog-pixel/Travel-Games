// ===== 3D WORLD: ports, decks, rail compartments =====
const W3 = (() => {
  let renderer, scene, camera, clock3, container, running = false, mode = null;
  let sun, hemi, sky, water, rainPts, starPts, clouds, moon, lampLights = [];
  let followSun = false, siteSpeed = 1, summitSave = null; // pass 101: open sites (Giza) walk faster and carry the shadow camera with the player
  let colliders = [], bounds = null, venues = [], npcs = [], movers = [], tickers = [], idlers = [];
  const keys = {}; let yaw = 0, pitch = 0, dragging = false, lastX = 0, lastY = 0, locked = false;
  const P = { x: 0, z: 10, y: 1.65, vy: 0 };
  let nearCb = () => { }, interactCb = () => { }, nearVenue = null, frameCb = () => { };
  let seaState = 0.3, seaSpeed = 0, timeHour = 12, weatherRain = 0, bobT = 0;
  const texCache = {};
  let R = mulberry32(1);
  const rr = (a, b) => a + (b - a) * R();
  const pick = (arr) => arr[Math.floor(R() * arr.length)];

  // ---------- textures ----------
  function canvasTex(key, w, h, draw, rep = [1, 1]) {
    const k = key + rep.join('x'); if (texCache[k]) return texCache[k];
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h);
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; texCache[k] = t; return t;
  }
  const noise = (g, w, h, a) => { for (let i = 0; i < w * h / 18; i++) { g.fillStyle = `rgba(${R() < 0.5 ? '0,0,0' : '255,255,255'},${R() * a})`; g.fillRect(R() * w, R() * h, 1 + R() * 2, 1 + R() * 2); } };
  function brickTex(col) { return canvasTex('brick' + col, 128, 128, (g, w, h) => { g.fillStyle = '#6a5a4a'; g.fillRect(0, 0, w, h); const bc = new THREE.Color(col); for (let y = 0; y < 16; y++) for (let x = 0; x < 8; x++) { const c = bc.clone().offsetHSL(0, 0, (R() - 0.5) * 0.08); g.fillStyle = '#' + c.getHexString(); g.fillRect(x * 16 + (y % 2) * 8 - 8 + 1, y * 8 + 1, 14, 6); g.fillRect(x * 16 + (y % 2) * 8 + 8 + 1, y * 8 + 1, 14, 6); } noise(g, w, h, 0.15); }); }
  function plasterTex(col) { return canvasTex('pl' + col, 128, 128, (g, w, h) => { g.fillStyle = col; g.fillRect(0, 0, w, h); noise(g, w, h, 0.08); g.fillStyle = 'rgba(80,60,40,0.06)'; for (let i = 0; i < 6; i++) g.fillRect(0, R() * h, w, 1 + R() * 6); }); }
  function stoneTex(col) { return canvasTex('st' + col, 128, 128, (g, w, h) => { g.fillStyle = col; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(60,50,40,0.25)'; for (let y = 0; y < 4; y++) for (let x = 0; x < 3; x++) g.strokeRect(x * 43 + (y % 2) * 21, y * 32, 43, 32); noise(g, w, h, 0.12); }); }
  function woodTex(col, key = 'wd') { return canvasTex(key + col, 128, 128, (g, w, h) => { g.fillStyle = col; g.fillRect(0, 0, w, h); for (let x = 0; x < 8; x++) { g.fillStyle = `rgba(0,0,0,${0.08 + R() * 0.08})`; g.fillRect(x * 16, 0, 1.5, h); for (let i = 0; i < 6; i++) { g.fillStyle = `rgba(60,30,10,${R() * 0.1})`; g.fillRect(x * 16 + 2, R() * h, 12, 1); } } noise(g, w, h, 0.08); }); }
  function cobbleTex() { return canvasTex('cob', 256, 256, (g, w, h) => { g.fillStyle = '#5c5550'; g.fillRect(0, 0, w, h); for (let y = 0; y < 24; y++) for (let x = 0; x < 20; x++) { const v = 90 + R() * 50; g.fillStyle = `rgb(${v},${v - 6},${v - 12})`; g.beginPath(); g.ellipse(x * 13 + (y % 2) * 6 + 6, y * 11 + 5, 5.5, 4.5, 0, 0, 7); g.fill(); } }); }
  function dirtTex(col) { return canvasTex('dirt' + col, 128, 128, (g, w, h) => { g.fillStyle = col; g.fillRect(0, 0, w, h); noise(g, w, h, 0.18); }); }
  function signTex(text, bg = '#2b1d10', fg = '#f3e3b5', w = 512, h = 96) {
    return canvasTex('sign' + text + bg, w, h, (g) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = fg; g.lineWidth = 4; g.strokeRect(6, 6, w - 12, h - 12); g.fillStyle = fg; let fs = 54; g.font = `bold ${fs}px "Old Standard TT", Georgia, serif`; while (g.measureText(text).width > w - 40 && fs > 16) { fs -= 2; g.font = `bold ${fs}px "Old Standard TT", Georgia, serif`; } g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2 + 2); });
  }
  let SNOWY = false, officeKind = null, chimneyPots = []; let QUALITY = 'high'; try { QUALITY = localStorage.getItem('bly-quality') || 'high'; } catch (e) { }
  const LOW = () => QUALITY === 'low'; let tgt = null, FAR = 0; const add = (o) => { if (FAR && o.material) o.material = farOf(o.material, FAR); (tgt || cityRoot || scene).add(o); };
  // pass 21: distant landmarks take a thinner share of the scene fog, so the Eiffel Tower or Fuji reads through the haze
  const farCache = {};
  function farOf(m, k) { if (!m || !m.isMeshStandardMaterial) return m; const key = m.uuid + k; if (farCache[key]) return farCache[key]; const f = m.clone(); f.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <fog_fragment>', '#ifdef USE_FOG\n float farDz = vFogDepth * ' + k.toFixed(3) + ';\n #ifdef FOG_EXP2\n float fogFactor = 1.0 - exp( - fogDensity * fogDensity * farDz * farDz );\n #else\n float fogFactor = smoothstep( fogNear, fogFar, farDz );\n #endif\n gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );\n#endif'); }; f.customProgramCacheKey = () => 'far' + k; return (farCache[key] = f); }
  const M = (opts) => new THREE.MeshStandardMaterial(Object.assign({ roughness: 0.9, metalness: 0 }, opts));
  const matCache = {}; const mat = (key, f) => matCache[key] || (matCache[key] = f());

  // ---------- styles ----------
  const STY = {
    american: { quoins: true, sash: true, shops: true, frame: '#efe9dc', plinth: '#5a5048', fam: 'western', walls: ['#8a4b38', '#9b5a43', '#6e3f33', '#a86b4f'], tex: 'brick', roof: 'flat', floors: [3, 5], ground: 'cobble', fog: '#9d9a92', sky: ['#9fb0bd', '#d9d6cc'], tree: null, cloth: ['#2b2b30', '#3a3226', '#4a3b2b', '#1f2430'], hat: 'bowler', cornice: true },
    english: { quoins: true, sash: true, shops: true, frame: '#f2eee4', plinth: '#4e4a46', fam: 'english', walls: ['#7d4a3a', '#8c5444', '#c9c0a8', '#b9ae95', '#6e4334'], tex: 'brick', roof: 'gable', roofCol: '#4b4f55', floors: [2, 4], ground: 'cobble', fog: '#8f969b', sky: ['#8e9aa3', '#c4c6c2'], fogDensity: 0.022, tree: null, cloth: ['#2b2b30', '#3a3226', '#262a33', '#3d2f2a'], hat: 'bowler', chimneys: true },
    french: { quoins: true, tallWin: true, balconette: true, shops: true, frame: '#e8e0d0', plinth: '#8a8070', fam: 'western', walls: ['#d8ccb0', '#cbbd9c', '#e0d6bf', '#c4b393'], tex: 'stone', roof: 'mansard', roofCol: '#5b6670', floors: [3, 5], ground: 'cobble', fog: '#a3a7a6', sky: ['#9eadb6', '#d4d4cc'], tree: null, cloth: ['#2b2b30', '#384050', '#4a3b2b', '#203040'], hat: 'cap', shutters: '#58705a' },
    italian: { arched: true, balconette: true, shops: true, frame: '#3b2a1c', plinth: '#9a8a70', fam: 'italian', walls: ['#e3c49a', '#d9a978', '#e8d6b5', '#c98f6a'], tex: 'plaster', roof: 'hip', roofCol: '#a5532e', floors: [2, 3], ground: 'cobble', fog: '#5b6a7a', sky: ['#1e2a44', '#4a5a78'], tree: null, cloth: ['#2b2b30', '#5a4030', '#303848'], hat: 'cap', shutters: '#3f6650' },
    portsaid: { shops: true, frame: '#6a5038', plinth: '#b8a888', fam: 'egypt', walls: ['#efe9dc', '#e6dcc6', '#f2efe6', '#e0d4b8'], tex: 'plaster', roof: 'flat', floors: [2, 4], ground: 'dirt', groundCol: '#cdb98f', fog: '#e4d6b4', sky: ['#7fa8cf', '#f0e2c0'], tree: 'palm', cloth: ['#f2efe6', '#d8d0c0', '#3a5a8a', '#2b2b30', '#9a4a30'], hat: 'fez', verandah: true },
    aden: { frame: '#5a4030', plinth: '#a89878', awnings: false, fam: 'aden', walls: ['#e9e1cf', '#d9cdb5', '#cfc2a3'], tex: 'plaster', roof: 'flat', floors: [1, 2], ground: 'dirt', groundCol: '#a08a6a', fog: '#e7cfa2', sky: ['#78a6d0', '#f2dcb0'], tree: null, cloth: ['#f2efe6', '#d8c8a8', '#7a4a2a'], hat: 'turban', cliffs: '#4a3428' },
    colonial: { shops: true, balustrade: true, frame: '#3a4a3a', plinth: '#a89878', trim: '#f4efe4', fam: 'colonial', walls: ['#f2eadb', '#e8d9bd', '#f0e0c8', '#efe2d0'], tex: 'plaster', roof: 'hip', roofCol: '#9c4a2c', floors: [2, 3], ground: 'dirt', groundCol: '#b0784e', fog: '#d8d4b8', sky: ['#6aa0cf', '#e8e2c8'], tree: 'palm', cloth: ['#f4f1e8', '#e8e0c8', '#c25a2a', '#2a5a8a'], hat: 'topi', arcade: true },
    straits: { shops: true, frame: '#2a4a3a', plinth: '#8a6a50', trim: '#f2ead8', fam: 'straits', walls: ['#e6c9a8', '#d8e0c0', '#e8b9a8', '#c9d8e0', '#f0e2b0'], tex: 'plaster', roof: 'gable', roofCol: '#9c4a2c', floors: [2, 3], ground: 'dirt', groundCol: '#a87a52', fog: '#cfd8c4', sky: ['#6c9fca', '#e4e4cc'], tree: 'palm', cloth: ['#3a4a6a', '#f2efe6', '#2a2a2a', '#8a3a2a'], hat: 'conical', arcade: true, lanterns: true },
    hongkong: { quoins: true, arched: true, balustrade: true, shops: true, frame: '#2a3a2a', plinth: '#7a7468', trim: '#e2dccd', fam: 'hongkong', walls: ['#c9c3b5', '#d8d2c4', '#bfb6a6', '#d2c8b4'], tex: 'stone', roof: 'flat', floors: [3, 4], ground: 'cobble', fog: '#b8c0b8', sky: ['#7d9fbf', '#dcdcd0'], tree: 'palm', cloth: ['#2a3550', '#3a3a3a', '#f2efe6', '#5a4a3a'], hat: 'conical', verandah: true, peak: '#4f6b3e', junks: true },
    japan: { lattice: true, frame: '#2a1d14', fam: 'japan', walls: ['#5a3d2b', '#6b4a33', '#4a3326'], tex: 'wood', roof: 'curved', roofCol: '#383c42', floors: [1, 2], ground: 'dirt', groundCol: '#8a7a62', fog: '#b9c2c6', sky: ['#89a9c6', '#e4e2d8'], tree: 'pine', cloth: ['#2a3550', '#5a3a4a', '#3a4a3a', '#1a1a2a'], hat: 'none', lanterns: true, fuji: true, hills: '#4e6a44' },
    sf: { sash: true, shops: true, frame: '#f2eee4', plinth: '#6a5a4a', fam: 'western', walls: ['#d8c9a0', '#b8c4c8', '#e0d0b8', '#c8a888'], tex: 'wood', roof: 'flat', floors: [2, 3], ground: 'cobble', fog: '#b4bcc2', sky: ['#a9bccc', '#e0e0d8'], fogDensity: 0.016, tree: null, cloth: ['#2b2b30', '#3a3226', '#4a3b2b'], hat: 'bowler', cornice: true, hills: '#7a8a6a' },
    wood: { sash: true, shops: true, frame: '#f2eee4', plinth: '#5a4a3a', fam: 'western', walls: ['#a88b6a', '#b89b7a', '#8a6e52'], tex: 'wood', roof: 'gable', roofCol: '#4a4038', floors: [1, 2], ground: 'dirt', groundCol: '#6a5a48', fog: '#a9b4b6', sky: ['#8ea8b8', '#d8dcd8'], tree: 'pine', cloth: ['#2b2b30', '#4a3b2b'], hat: 'bowler', hills: '#3e5a44' },
    stone: { quoins: true, sash: true, shops: true, frame: '#e8e0d0', plinth: '#5a5a58', fam: 'western', walls: ['#9a968e', '#8a8680', '#a8a296'], tex: 'stone', roof: 'mansard', roofCol: '#4b5058', floors: [3, 4], ground: 'snow', fog: '#c4cad0', sky: ['#a4b2bf', '#e4e6e8'], tree: null, cloth: ['#2b2b30', '#3a3226', '#202020'], hat: 'fur', snow: true },
    cairo: { arched: true, mashrabiya: true, shops: true, frame: '#5a3a22', plinth: '#b8a888', fam: 'egypt', walls: ['#e8d8b8', '#dcc8a0', '#efe2c4', '#d8c4a0', '#e6d0a8'], tex: 'plaster', roof: 'flat', floors: [2, 4], ground: 'dirt', groundCol: '#c8b088', fog: '#e2d2ae', fogDensity: 0.0045, sky: ['#7fa8cf', '#f0e2c0'], tree: 'palm', cloth: ['#f2efe6', '#d8d0c0', '#3a5a8a', '#2b2b30', '#9a4a30', '#1a1a1a'], hat: 'fez' },
    levant: { arched: true, balustrade: true, shops: true, frame: '#5a4030', plinth: '#c0b090', awnings: false, fam: 'levant', walls: ['#e8dcc0', '#ddd0b0', '#efe5cc'], tex: 'stone', roof: 'flat', floors: [1, 3], ground: 'dirt', groundCol: '#c8b48c', fog: '#e4dcc4', sky: ['#7aa6d2', '#efe4c8'], tree: 'olive', cloth: ['#f2efe6', '#5a4a3a', '#2a3a5a', '#7a2a2a'], hat: 'keffiyeh', domes: true },
  };

  // ---------- init ----------
  function init(el) {
    container = el;
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(LOW() ? 1 : Math.min(2, window.devicePixelRatio || 1));
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    el.appendChild(renderer.domElement);
    camera = new THREE.PerspectiveCamera(70, 1, 0.08, 2500);
    clock3 = new THREE.Clock();
    const cv = renderer.domElement; cv.tabIndex = 0;
    cv.addEventListener('click', () => { if (!locked && running) { try { const p = cv.requestPointerLock && cv.requestPointerLock(); if (p && p.catch) p.catch(() => { }); } catch (e) { } } cv.focus(); });
    document.addEventListener('pointerlockchange', () => { locked = document.pointerLockElement === cv; });
    cv.addEventListener('mousedown', e => { dragging = true; lastX = e.clientX; lastY = e.clientY; });
    window.addEventListener('mouseup', () => dragging = false);
    window.addEventListener('mousemove', e => {
      if (!running) return;
      if (locked) { yaw -= e.movementX * 0.0022; pitch -= e.movementY * 0.0022; }
      else if (dragging) { yaw -= (e.clientX - lastX) * 0.005; pitch -= (e.clientY - lastY) * 0.005; lastX = e.clientX; lastY = e.clientY; }
      pitch = Math.max(-1.3, Math.min(1.3, pitch));
    });
    window.addEventListener('keydown', e => { keys[e.code] = true; if (running && e.code === 'KeyE' && nearVenue) { interactCb(nearVenue); } });
    window.addEventListener('keyup', e => keys[e.code] = false);
    window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
    new ResizeObserver(resize).observe(el);
    resize();
    renderer.setAnimationLoop(loop);
  }
  function resize() { if (!container) return; const w = container.clientWidth || 1, h = container.clientHeight || 1; renderer.setSize(w, h, false); renderer.domElement.style.width = '100%'; renderer.domElement.style.height = '100%'; camera.aspect = w / h; camera.updateProjectionMatrix(); }
  function releaseLock() { try { if (document.pointerLockElement) document.exitPointerLock(); } catch (e) { } }

  // pass 29: free the previous scene's GPU memory (geometry, materials, textures, shadow maps) before building the next
  function disposeScene(sc) {
    const keepG = new Set(Object.values(G)), keepM = new Set([...Object.values(matCache), ...Object.values(farCache), ...Object.values(PMC)]), keepT = new Set(Object.values(texCache));
    sc.traverse(o => { if (o.isLight && o.shadow && o.shadow.map) { o.shadow.map.dispose(); o.shadow.map = null; }
      if (o.geometry && !keepG.has(o.geometry)) o.geometry.dispose();
      const ms = Array.isArray(o.material) ? o.material : o.material ? [o.material] : []; ms.forEach(m => { if (keepM.has(m)) return; for (const k of ['map', 'normalMap', 'roughnessMap', 'emissiveMap', 'alphaMap']) if (m[k] && !keepT.has(m[k])) m[k].dispose(); m.dispose(); }); });
    if (renderer) renderer.renderLists.dispose();
  }
  function reset() {
    if (scene) disposeScene(scene);
    scene = new THREE.Scene(); chimneyPots = []; cityRoot = null; vehicles = []; critters = []; smoke = []; colliders = []; venues = []; idlers = []; npcs = []; movers = []; tickers = []; lampLights = []; nearVenue = null; rainPts = null; starPts = null; water = null; clouds = null; moon = null; followSun = false; siteSpeed = 1; summitSave = null;
    for (const k in keys) keys[k] = false;
  }

  // ---------- sky, light, water ----------
  function addSky(st) {
    const geo = new THREE.SphereGeometry(1800, 32, 16);
    const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { top: { value: new THREE.Color(st.sky[0]) }, bot: { value: new THREE.Color(st.sky[1]) }, sunDir: { value: new THREE.Vector3(0, 1, 0) }, night: { value: 0 } },
      vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);} ',
      fragmentShader: 'uniform vec3 top; uniform vec3 bot; uniform vec3 sunDir; uniform float night; varying vec3 vP; void main(){ vec3 d = normalize(vP); float h = clamp(d.y*1.4+0.15,0.0,1.0); vec3 c = mix(bot, top, pow(h,0.8)); vec3 sd = normalize(sunDir); float s = max(dot(d, sd),0.0); float low = 1.0 - smoothstep(0.0, 0.45, sd.y); float haze = exp(-abs(d.y)*9.0); c = mix(c, bot*1.08, haze*0.55); c += vec3(1.0,0.55,0.25)*haze*low*pow(s,3.0)*0.9*(1.0-night); c += vec3(1.0,0.92,0.75)*smoothstep(0.9993,0.9997,s)*2.0*(1.0-night) + vec3(1.0,0.85,0.6)*pow(s,180.0)*1.2*(1.0-night) + vec3(1.0,0.7,0.4)*pow(s,8.0)*(0.25+low*0.35)*(1.0-night); c = mix(c, vec3(0.02,0.03,0.07)+c*0.08, night); gl_FragColor = vec4(c,1.0);} ' });
    sky = new THREE.Mesh(geo, m); scene.add(sky);
    const sp = []; for (let i = 0; i < 1400; i++) { const t = R() * Math.PI * 2, u = R() * 0.9 + 0.08; const r = 1500; sp.push(Math.cos(t) * Math.sqrt(1 - u * u) * r, u * r, Math.sin(t) * Math.sqrt(1 - u * u) * r); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
    // pass 64: stars of different brightness and tint that twinkle, the Milky Way, and the odd shooting star
    { const n = sp.length / 3, sz = new Float32Array(n), ph = new Float32Array(n), col = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const b = Math.pow(R(), 3); sz[i] = 1.2 + b * 3.4; ph[i] = R() * 6.28; const tint = R(); const c = tint < 0.15 ? [0.75, 0.85, 1] : tint < 0.3 ? [1, 0.88, 0.7] : [1, 1, 1]; col.set(c, i * 3); } sg.setAttribute('size', new THREE.BufferAttribute(sz, 1)); sg.setAttribute('phase', new THREE.BufferAttribute(ph, 1)); sg.setAttribute('color', new THREE.BufferAttribute(col, 3)); }
    starPts = new THREE.Points(sg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, opacity: { value: 0 } }, vertexShader: 'attribute float size; attribute float phase; attribute vec3 color; uniform float t; varying vec3 vC; varying float vA; void main(){ vC = color; vA = 0.7 + 0.3*sin(t*2.3 + phase*7.0)*sin(t*1.1+phase); vec4 mv = modelViewMatrix*vec4(position,1.0); gl_Position = projectionMatrix*mv; gl_PointSize = size; }', fragmentShader: 'uniform float opacity; varying vec3 vC; varying float vA; void main(){ vec2 d = gl_PointCoord-0.5; float a = smoothstep(0.5,0.1,length(d)); gl_FragColor = vec4(vC, a*vA*opacity); }' }));
    starPts.material.opacity = 0; Object.defineProperty(starPts.material, 'opacity', { get() { return this.uniforms.opacity.value; }, set(v) { if (this.uniforms) this.uniforms.opacity.value = v; } }); scene.add(starPts);
    { const mw = new THREE.Mesh(new THREE.CylinderGeometry(1450, 1450, 700, 48, 1, true), new THREE.MeshBasicMaterial({ side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, opacity: 0, color: 0xc8d0e8, map: canvasTex('milkyway', 512, 64, (g, w, h) => { g.clearRect(0, 0, w, h); for (let i = 0; i < 900; i++) { const x = Math.random() * w, y = h / 2 + (Math.random() - 0.5) * h * 0.8 * Math.random(), r = 2 + Math.random() * 10; const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,0.12)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); } g.fillStyle = 'rgba(0,0,0,0.35)'; for (let i = 0; i < 60; i++) { g.beginPath(); g.ellipse(Math.random() * w, h / 2 + (Math.random() - 0.5) * 8, 6 + Math.random() * 20, 2, 0, 0, 7); g.fill(); } }, [2, 1]) })); mw.rotation.set(1.1, 0.4, 0.3); starPts.add(mw); starPts.userData.mw = mw; }
    { const sh = new THREE.Mesh(new THREE.PlaneGeometry(60, 0.8), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, opacity: 0, map: canvasTex('meteor', 64, 4, (g, w, h) => { const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(255,255,255,1)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }) })); starPts.add(sh); starPts.userData.meteor = { m: sh, next: 6 + Math.random() * 10, life: 0 }; }
    // pass 48: regional skies: overcast in the North Atlantic and England, towering cumulus in the tropics, thin cirrus over the deserts
    const gk = scene.userData.grade || st.fam; const ctype = ['english', 'atlantic'].includes(gk) ? 'overcast' : ['straits', 'colonial', 'hongkong', 'tropic', 'india'].includes(gk) ? 'cumulus' : ['egypt', 'aden', 'levant', 'desert'].includes(gk) ? 'cirrus' : 'fair';
    scene.userData.ctype = ctype;
    const blob = (g, w, xx, yy, rr2, a, col) => { const gr = g.createRadialGradient(xx, yy, 0, xx, yy, rr2); gr.addColorStop(0, `rgba(${col},${a})`); gr.addColorStop(1, `rgba(${col},0)`); g.fillStyle = gr; for (const ox of [-w, 0, w]) { g.save(); g.translate(ox, 0); g.fillRect(xx - rr2, yy - rr2, rr2 * 2, rr2 * 2); g.restore(); } };
    const ct = ctype === 'fair' ? (canvasTex('clouds', 1024, 512, (g, w, h) => { g.clearRect(0, 0, w, h); for (let i = 0; i < 140; i++) { const x = R() * w, y = h * (0.15 + R() * 0.75), r = 20 + R() * 70 * (y / h); for (let k = 0; k < 6; k++) { const xx = x + (R() - 0.5) * r * 2.2, yy = y + (R() - 0.5) * r * 0.5, rr2 = r * (0.5 + R() * 0.6); const gr = g.createRadialGradient(xx, yy, 0, xx, yy, rr2); gr.addColorStop(0, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; for (const ox of [-w, 0, w]) { g.save(); g.translate(ox, 0); g.fillRect(xx - rr2, yy - rr2, rr2 * 2, rr2 * 2); g.restore(); } } } }, [2, 1])) : canvasTex('clouds' + ctype, 1024, 512, (g, w, h) => { g.clearRect(0, 0, w, h);
      if (ctype === 'overcast') { for (let i = 0; i < 420; i++) { const x = R() * w, y = h * (0.05 + R() * 0.9), r = 40 + R() * 110 * (0.4 + y / h); blob(g, w, x, y, r, 0.42, R() < 0.5 ? '235,236,238' : '200,204,210'); } }
      else if (ctype === 'cumulus') { for (let i = 0; i < 60; i++) { const x = R() * w, y = h * (0.25 + R() * 0.65), r = 25 + R() * 60 * (y / h); for (let k = 0; k < 9; k++) { const xx = x + (R() - 0.5) * r * 2.4, yy = y - R() * r * 1.2, rr2 = r * (0.45 + R() * 0.6); blob(g, w, xx, yy + rr2 * 0.35, rr2, 0.5, '170,176,188'); blob(g, w, xx, yy, rr2 * 0.9, 0.75, '255,255,255'); } } }
      else { for (let i = 0; i < 34; i++) { const x = R() * w, y = h * (0.1 + R() * 0.7), len = 80 + R() * 200; g.save(); g.translate(0, y); g.scale(1, 0.08); blob(g, w, x, 0, len, 0.2, '255,255,255'); g.restore(); } } }, [2, 1]);
    ct.wrapT = THREE.ClampToEdgeWrapping;
    clouds = new THREE.Mesh(new THREE.SphereGeometry(1500, 40, 12, 0, Math.PI * 2, 0, Math.PI * 0.48), new THREE.MeshBasicMaterial({ map: ct, transparent: true, side: THREE.BackSide, depthWrite: false, fog: false, opacity: 0.85 }));
    clouds.renderOrder = -1; scene.add(clouds);
    moon = new THREE.Mesh(new THREE.SphereGeometry(28, 16, 12), new THREE.MeshBasicMaterial({ color: 0xf4f0e0, fog: false, transparent: true, opacity: 0 })); scene.add(moon);
    hemi = new THREE.HemisphereLight(0xdde8ff, new THREE.Color(st.groundCol || '#6a5a48').multiplyScalar(0.7), 0.9); scene.add(hemi);
    sun = new THREE.DirectionalLight(0xfff1d8, 2.2); sun.castShadow = true; sun.shadow.mapSize.set(LOW() ? 1024 : 2048, LOW() ? 1024 : 2048);
    const sc = sun.shadow.camera; sc.left = -80; sc.right = 80; sc.top = 80; sc.bottom = -80; sc.near = 1; sc.far = 400; sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.03;
    scene.add(sun); scene.add(sun.target);
    scene.fog = new THREE.FogExp2(new THREE.Color(st.fog), st.fogDensity || 0.0065); scene.userData.fogBase = st.fogDensity || 0.0065;
  }
  // pass 27: regional colour grading of sunlight, sky fill and exposure
  const GRADE = {
    english: { h: 0.58, s: 0.08, k: 0.85, hemi: 0xd4dce4, exp: 1.05 }, western: { h: 0.1, s: 0.35, k: 1.0, hemi: 0xdde6f4, exp: 1.0 }, italian: { h: 0.09, s: 0.55, k: 1.05, hemi: 0xe8e4dc, exp: 1.0 },
    egypt: { h: 0.1, s: 0.7, k: 1.12, hemi: 0xf0e4cc, exp: 0.97 }, aden: { h: 0.08, s: 0.75, k: 1.15, hemi: 0xf0dcc0, exp: 0.95 }, levant: { h: 0.11, s: 0.55, k: 1.08, hemi: 0xeee6d4, exp: 0.98 },
    colonial: { h: 0.09, s: 0.7, k: 1.1, hemi: 0xf0e2c4, exp: 0.97 }, straits: { h: 0.13, s: 0.45, k: 1.05, hemi: 0xdcf0e4, exp: 1.0 }, hongkong: { h: 0.12, s: 0.35, k: 1.0, hemi: 0xdce8e8, exp: 1.0 },
    japan: { h: 0.05, s: 0.3, k: 0.98, hemi: 0xe8e4f0, exp: 1.02 }, atlantic: { h: 0.55, s: 0.12, k: 0.9, hemi: 0xd8e0e8, exp: 1.03 }, tropic: { h: 0.11, s: 0.6, k: 1.1, hemi: 0xe8eee8, exp: 0.98 },
    desert: { h: 0.09, s: 0.65, k: 1.12, hemi: 0xf0e4cc, exp: 0.96 }, india: { h: 0.09, s: 0.65, k: 1.1, hemi: 0xf0e2c4, exp: 0.97 }, alps: { h: 0.58, s: 0.15, k: 1.0, hemi: 0xe0e8f4, exp: 1.02 },
  };
  function setTime(hour, st) {
    timeHour = hour;
    const ang = (hour - 6) / 12 * Math.PI; const el = Math.sin(ang); const az = Math.cos(ang);
    const dir = new THREE.Vector3(az * 0.8, Math.max(el, -0.3), 0.45).normalize();
    sun.position.set(dir.x * 200, Math.max(dir.y, 0.05) * 200, dir.z * 200 + 10); sun.target.position.set(0, 0, 10); sun.userData.d = dir;
    const night = Math.max(0, Math.min(1, (-el + 0.08) / 0.25));
    const dusk = Math.max(0, 1 - Math.abs(el) / 0.3) * (1 - night);
    sun.intensity = 2.3 * (1 - night) * (0.35 + 0.65 * Math.max(0, el)) * (1 - weatherRain * 0.6);
    const gr = GRADE[scene.userData.grade || (st && st.fam)] || GRADE.western;
    sun.color.setHSL(gr.h + (0.06 - gr.h) * dusk, gr.s + (0.8 - gr.s) * dusk, 0.6 + 0.3 * Math.max(0, el)); sun.intensity *= gr.k;
    hemi.intensity = 0.25 + 0.75 * (1 - night) * (1 - weatherRain * 0.3);
    hemi.color.set(night > 0.5 ? 0x6070a0 : gr.hemi);
    sky.material.uniforms.sunDir.value.copy(dir); sky.material.uniforms.night.value = night * 0.92;
    starPts.material.opacity = night * (1 - weatherRain);
    if (clouds) { const lowSun = Math.max(0, 1 - Math.abs(el - 0.05) / 0.14) * (1 - night); const cc = new THREE.Color(0xffffff).lerp(new THREE.Color('#ffb070'), dusk * 0.6).lerp(new THREE.Color(el > 0 ? '#ff8a60' : '#c86a8a'), lowSun * 0.75).lerp(new THREE.Color('#1a2030'), night * 0.85); /* pass 94: clouds blush rose and flame as the sun touches the horizon, then mauve after it sets */ if (weatherRain) cc.lerp(new THREE.Color('#8a9098'), weatherRain * 0.6); clouds.material.color.copy(cc); clouds.material.opacity = (scene.userData.ctype === 'overcast' ? 0.92 : scene.userData.ctype === 'cirrus' ? 0.6 : 0.78) + weatherRain * 0.2; }
    if (scene.userData.rainbow) { const rb = scene.userData.rainbow, ok = el > 0.02 && el < 0.55; rb.material.opacity = ok ? 0.8 * (1 - el / 0.6) * Math.min(1, weatherRain * 2) : 0; const anti = new THREE.Vector3(-dir.x, 0, -dir.z).normalize(); rb.position.set(anti.x * 900, -60 - el * 300, anti.z * 900 + 10); rb.lookAt(0, rb.position.y, 10); }
    if (scene.userData.shafts) { const sh = scene.userData.shafts, low = Math.max(0, 1 - Math.abs(el - 0.18) / 0.2); sh.m.opacity = low * (1 - night) * (1 - weatherRain) * 0.16; const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize()); sh.list.forEach(g => { g.quaternion.copy(q); g.visible = sh.m.opacity > 0.005; }); }
    if (moon) { moon.position.set(-dir.x * 1300, Math.max(0.25, -dir.y + 0.35) * 900, -dir.z * 1300); moon.material.opacity = night * (1 - weatherRain); }
    if (scene.fog) { const fc = new THREE.Color(st.fog); const dc = new THREE.Color('#e0a070'); fc.lerp(dc, dusk * 0.35); fc.lerp(new THREE.Color('#0c1020'), night * 0.85); if (weatherRain) fc.lerp(new THREE.Color('#6a7076'), weatherRain * 0.5); scene.fog.color.copy(fc); }
    if (scene.fog && scene.userData.fogBase) { const misty = st.fam === 'english' || st.fam === 'western' || st.fam === 'italian' || st.fam === 'hongkong' || st.fam === 'japan' || mode === 'deck'; const dawn = misty ? Math.max(0, 1 - Math.abs(hour - 6.5) / 2.8) : 0; scene.fog.density = scene.userData.fogBase * (1 + dawn * 1.1 + weatherRain * 0.55 + night * 0.25); }
    renderer.toneMappingExposure = gr.exp + night * 0.4;
    if (mode === 'saloon' || mode === 'cabin' || mode === 'office') { sun.intensity = 0; hemi.intensity = 0.45; renderer.toneMappingExposure = 1.05; }
    lampLights.forEach(l => l.intensity = night > 0.3 ? l.userData.base : 0);
    glowMats.forEach(m => m.emissiveIntensity = night > 0.3 ? m.userData.on : 0.05);
    { const k = Math.max(0, Math.min(1, (night - 0.15) / 0.4)) * (1 + weatherRain * 0.5); nightMats.forEach(m => { m.opacity = m.userData.on * k; m.visible = k > 0.01; }); }
    scene.traverse(o => { if (o.userData.glow) o.material.emissiveIntensity = night > 0.3 ? 1.6 : 0.05; });
  }
  function addWater(y, col, size = 3000) {
    const geo = new THREE.PlaneGeometry(size, size, 160, 160); geo.rotateX(-Math.PI / 2);
    const m = new THREE.ShaderMaterial({ transparent: false, fog: true,
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { t: { value: 0 }, amp: { value: 0.3 }, off: { value: 0 }, col: { value: new THREE.Color(col) }, deep: { value: new THREE.Color(col).multiplyScalar(0.45) }, sunDir: { value: new THREE.Vector3(0, 1, 0) }, moonDir: { value: new THREE.Vector3(0, 1, 0) }, night: { value: 0 } }]),
      vertexShader: `uniform float t; uniform float amp; uniform float off; varying vec3 vW; varying vec3 vN; varying float vH;
        #include <fog_pars_vertex>
        float wv(vec2 p){ return sin(p.x*0.09+t*0.9)*0.6 + sin(p.y*0.13+t*1.3+p.x*0.04)*0.5 + sin((p.x+p.y)*0.21 - t*1.7)*0.25 + sin(p.x*0.4-p.y*0.33+t*2.3)*0.1; }
        void main(){ vec3 p = position; vec2 q = p.xz + vec2(off,0.0); float h = wv(q)*amp; float e=0.8; float hx = wv(q+vec2(e,0.0))*amp; float hz = wv(q+vec2(0.0,e))*amp; p.y += h; vH = h; vN = normalize(vec3(h-hx, e, h-hz)); vec4 wp = modelMatrix*vec4(p,1.0); vW = wp.xyz; vec4 mvPosition = viewMatrix*wp; gl_Position = projectionMatrix*mvPosition;
        #include <fog_vertex>
        }`,
      fragmentShader: `uniform vec3 col; uniform vec3 deep; uniform vec3 sunDir; uniform vec3 moonDir; uniform float night; uniform float amp; uniform float t; varying vec3 vW; varying vec3 vN; varying float vH;
        #include <fog_pars_fragment>
        float hsh(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
        float vno(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(hsh(i),hsh(i+vec2(1,0)),f.x), mix(hsh(i+vec2(0,1)),hsh(i+vec2(1,1)),f.x), f.y); }
        void main(){ vec3 V = normalize(cameraPosition - vW); vec3 N = normalize(vN); float fr = pow(1.0-max(dot(N,V),0.0),3.0); vec3 sky = mix(vec3(0.62,0.72,0.8), vec3(0.05,0.07,0.12), night); vec3 c = mix(deep, col, 0.5+vH*0.6); c = mix(c, sky, fr*0.6); vec3 Hh = normalize(normalize(sunDir)+V); float sp = pow(max(dot(N,Hh),0.0),90.0)*(1.0-night); c += vec3(1.0,0.9,0.7)*sp*1.2; c += vec3(0.9)*smoothstep(0.55,0.9,vH)*0.25; float fn = vno(vW.xz*0.35 + vec2(t*0.3, 0.0))*0.6 + vno(vW.xz*1.3 - vec2(0.0, t*0.5))*0.4; float crest = smoothstep(0.25, 0.7, vH/max(amp,0.05)); float cap = smoothstep(0.62, 0.8, fn) * crest * smoothstep(0.75, 1.25, amp); c = mix(c, vec3(0.92,0.95,0.96), cap*0.85); /* pass 60: whitecaps break on the crests as the sea gets up */
        c *= mix(1.0,0.3,night); vec3 Hm = normalize(normalize(moonDir)+V); float sm = pow(max(dot(N,Hm),0.0),70.0)*night; c += vec3(0.78,0.84,0.95)*sm*0.85; gl_FragColor = vec4(c,1.0);
        #include <fog_fragment>
        }` });
    water = new THREE.Mesh(geo, m); water.position.y = y; scene.add(water); return water;
  }

  // ---------- building blocks ----------
  function box(w, h, d, material, x, y, z, cast = true, collide = false) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true; add(m);
    if (collide && !tgt) colliders.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2 });
    return m;
  }
  function wallMat(st, col) {
    const t = st.tex === 'brick' ? brickTex(col) : st.tex === 'stone' ? stoneTex(col) : st.tex === 'wood' ? woodTex(col) : plasterTex(col);
    return mat('wall' + st.tex + col, () => M({ map: t, color: 0xffffff }));
  }
  // ---------- glow materials (lit at night) and static batching ----------
  const glowMats = new Set();
  // pass 20: night-only additive materials (lamp pools on the ground, halos round lamp heads)
  const nightMats = new Set();
  const radialTex = (key, inner) => canvasTex(key, 128, 128, (g, w, h) => { const gr = g.createRadialGradient(64, 64, 1, 64, 64, 63); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(inner, 'rgba(255,255,255,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  const nightMat = (key, col, on, sprite) => mat(key, () => { const o = { map: radialTex('rad' + (sprite ? 's' : 'p'), sprite ? 0.18 : 0.4), color: col, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: true }; const m = sprite ? new THREE.SpriteMaterial(o) : new THREE.MeshBasicMaterial(o); m.userData.on = on; nightMats.add(m); return m; });
  const glow = (key, col, em, inten = 1.6) => mat(key, () => { const m = M({ color: col, emissive: em, emissiveIntensity: 0.05, roughness: 0.4 }); m.userData.on = inten; glowMats.add(m); return m; });
  const glassM = () => mat('glass', () => M({ color: 0x2a3640, roughness: 0.12, metalness: 0.55 }));
  const glassLit = () => glow('glasslit', 0x3a3428, 0xffb860, 1.5);
  // pass 51: rooms behind the glass: lit windows show a papered wall, drawn curtains, a lamp and sometimes a figure; dark windows show lace or blinds
  const roomTex = (k) => canvasTex('room' + k, 64, 96, (g, w, h) => { const walls = ['#c89860', '#a87850', '#d8b078', '#b88868']; g.fillStyle = walls[k % 4]; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(80,40,10,0.18)'; for (let x = 4; x < w; x += 10) g.fillRect(x, 0, 3, h); const gr = g.createRadialGradient(w * (0.3 + 0.4 * (k % 2)), h * 0.35, 2, w * 0.5, h * 0.4, w * 0.9); gr.addColorStop(0, 'rgba(255,240,200,0.9)'); gr.addColorStop(1, 'rgba(60,30,10,0.5)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    const cc = ['#7a1e1a', '#2a4a3a', '#5a3a5a', '#8a6a2a'][(k + 1) % 4]; g.fillStyle = cc; g.fillRect(0, 0, 12, h); g.fillRect(w - 12, 0, 12, h); g.fillRect(0, 0, w, 8); g.fillStyle = 'rgba(0,0,0,0.25)'; for (let x = 2; x < 12; x += 4) { g.fillRect(x, 0, 1, h); g.fillRect(w - 12 + x, 0, 1, h); }
    g.fillStyle = 'rgba(60,30,10,0.85)'; g.fillRect(14, h * 0.78, w - 28, h * 0.22); if (k === 0) { g.fillStyle = 'rgba(30,18,10,0.85)'; g.beginPath(); g.arc(w * 0.62, h * 0.42, 6, 0, 7); g.fill(); g.fillRect(w * 0.62 - 8, h * 0.48, 16, h * 0.3); } g.fillStyle = '#fff4d0'; g.beginPath(); g.arc(w * 0.3, h * 0.62, 4, 0, 7); g.fill(); });
  const roomLit = (k) => mat('roomlit' + k, () => { const t = roomTex(k); const m = M({ map: t, emissiveMap: t, color: 0x6a5a48, emissive: 0xffffff, emissiveIntensity: 0.05, roughness: 0.3 }); m.userData.on = 1.0; glowMats.add(m); return m; });
  const laceM = () => mat('lace', () => M({ color: 0xffffff, roughness: 0.2, metalness: 0.3, map: canvasTex('lacet', 64, 96, (g, w, h) => { g.fillStyle = '#28323a'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(240,236,226,0.75)'; g.fillRect(0, 0, w * 0.42, h); g.fillRect(w * 0.58, 0, w * 0.42, h); g.fillStyle = 'rgba(40,50,58,0.6)'; for (let y = 3; y < h; y += 6) for (let x = (y / 6) % 2 ? 3 : 0; x < w; x += 6) { g.beginPath(); g.arc(x, y, 1.6, 0, 7); g.fill(); } g.fillStyle = 'rgba(240,236,226,0.85)'; g.beginPath(); g.moveTo(0, h); g.quadraticCurveTo(w * 0.15, h * 0.6, w * 0.42, h * 0.55); g.lineTo(w * 0.42, 0); g.lineTo(0, 0); g.fill(); }) }));
  const blindM = () => mat('blind', () => M({ color: 0xffffff, roughness: 0.6, map: canvasTex('blindt', 32, 64, (g, w, h) => { g.fillStyle = '#28323a'; g.fillRect(0, 0, w, h); g.fillStyle = '#d8c8a0'; g.fillRect(0, 0, w, h * 0.55); g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, h * 0.55 - 3, w, 3); g.fillStyle = '#5a3a1a'; g.fillRect(w / 2 - 1, h * 0.55, 2, 6); }) }));
  const winMat = glassM;
  const trimMat = (c) => mat('trim' + c, () => M({ color: c }));
  let cityRoot = null;
  // pass 29: fold a figure's rigid parts into one mesh per material (fewer draw calls per person)
  function mergeChildren(par) {
    const kids = par.children.filter(o => o.isMesh && !o.children.length && o.material && !o.material.transparent && !o.isInstancedMesh); if (kids.length < 2) return;
    const buckets = new Map(); kids.forEach(o => { o.updateMatrix(); const k = o.material.uuid + (o.castShadow ? 's' : ''); let b = buckets.get(k); if (!b) { b = { mat: o.material, cast: o.castShadow, list: [] }; buckets.set(k, b); } b.list.push(o); });
    buckets.forEach(b => { if (b.list.length < 2) return; let n = 0; const geos = b.list.map(o => { let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); if (!g.attributes.normal) g.computeVertexNormals(); g.applyMatrix4(o.matrix); n += g.attributes.position.count; par.remove(o); return g; });
      const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2); let o3 = 0, o2 = 0; geos.forEach(g => { pos.set(g.attributes.position.array, o3); nor.set(g.attributes.normal.array, o3); uv.set(g.attributes.uv.array.subarray(0, g.attributes.position.count * 2), o2); o3 += g.attributes.position.count * 3; o2 += g.attributes.position.count * 2; g.dispose(); });
      const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); mg.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); mg.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); mg.computeBoundingSphere();
      const m = new THREE.Mesh(mg, b.mat); m.castShadow = b.cast; m.receiveShadow = true; par.add(m); });
  }
  function mergeStatic(root) {
    root.updateMatrixWorld(true); const buckets = new Map();
    const wpv = new THREE.Vector3(); root.traverse(o => { if (!o.isMesh) return; wpv.setFromMatrixPosition(o.matrixWorld); const ck = Math.floor((wpv.x + 200) / 60) + ":" + Math.floor((wpv.z + 200) / 60); /* pass 69: merge in 60 m tiles so tiles out of view are skipped */ const k = o.material.uuid + (o.castShadow ? 's' : '') + '@' + ck; let b = buckets.get(k); if (!b) { b = { mat: o.material, cast: o.castShadow, geos: [], n: 0 }; buckets.set(k, b); } let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); g.applyMatrix4(o.matrixWorld); b.geos.push(g); b.n += g.attributes.position.count; });
    scene.remove(root); const out = new THREE.Group();
    buckets.forEach(b => {
      const pos = new Float32Array(b.n * 3), nor = new Float32Array(b.n * 3), uv = new Float32Array(b.n * 2); let o3 = 0, o2 = 0;
      b.geos.forEach(g => { pos.set(g.attributes.position.array, o3); nor.set(g.attributes.normal.array, o3); uv.set(g.attributes.uv.array.subarray(0, g.attributes.position.count * 2), o2); o3 += g.attributes.position.count * 3; o2 += g.attributes.position.count * 2; g.dispose(); });
      const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); mg.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); mg.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); mg.computeBoundingSphere();
      const m = new THREE.Mesh(mg, b.mat); m.castShadow = b.cast; m.receiveShadow = true; out.add(m);
    });
    scene.add(out); return out;
  }

  // ---------- buildings (pass 2: facades) ----------
  const TRADES = {
    english: ['DRAPER', 'CHEMIST', 'TOBACCONIST', 'SHIP CHANDLER', 'BOOKSELLER', 'TEA ROOMS', 'IRONMONGER'],
    western: ['DRY GOODS', 'HARDWARE', 'OYSTERS', 'HATTER', 'SALOON', 'BOOTS & SHOES', 'TELEGRAPH FORMS'],
    french: ['TABAC', 'PHARMACIE', 'CAFÉ', 'BOULANGERIE', 'LIBRAIRIE', 'CHAPELLERIE'],
    italian: ['TABACCHI', 'CAFFÈ', 'FARMACIA', 'VINI', 'ALBERGO'],
    egypt: ['TOBACCO', 'CURIOS', 'PHOTOGRAPHS', 'COFFEE HOUSE', 'SHIP STORES'],
    aden: ['SHIP STORES', 'OSTRICH FEATHERS', 'COFFEE'],
    colonial: ['JEWELLER', 'TAILOR', 'PROVISIONS', 'TEA MERCHANT', 'PHOTOGRAPHER'],
    straits: ['TEA MERCHANT', 'GOLDSMITH', 'PROVISIONS', 'SHIP CHANDLER', 'RATTAN GOODS'],
    hongkong: ['TAILOR', 'CURIOS', 'SILK MERCER', 'COMPRADORE', 'BANK'],
    japan: [], levant: ['OLIVE WOOD', 'BAZAAR', 'COFFEE'],
  };
  function windowUnit(st, wx, wy, faceZ, ww, wh, f, frameCol) {
    const lit = R() < 0.3;
    if (st.lattice) { // Japanese: wooden lattice over paper
      box(ww, wh, 0.04, lit ? glow('shoji', 0xe8dcc0, 0xffc880, 1.2) : mat('shojiday', () => M({ color: 0xe8e0cc })), wx, wy, faceZ - 0.02, false);
      for (let i = 0; i <= 5; i++) box(0.035, wh, 0.05, trimMat('#2a1d14'), wx - ww / 2 + i * ww / 5, wy, faceZ - 0.05, false);
      box(ww + 0.1, 0.06, 0.06, trimMat('#2a1d14'), wx, wy, faceZ - 0.06, false);
      return;
    }
    { const rr3 = R(); box(ww, wh, 0.04, lit ? roomLit(Math.floor(R() * 4)) : rr3 < 0.3 ? laceM() : rr3 < 0.45 ? blindM() : glassM(), wx, wy, faceZ - 0.01, false); }
    const fm = trimMat(frameCol), t = 0.07;
    box(ww + t * 2, t, 0.1, fm, wx, wy + wh / 2, faceZ - 0.05, false); box(ww + t * 2, t, 0.1, fm, wx, wy - wh / 2, faceZ - 0.05, false);
    box(t, wh, 0.1, fm, wx - ww / 2, wy, faceZ - 0.05, false); box(t, wh, 0.1, fm, wx + ww / 2, wy, faceZ - 0.05, false);
    box(0.035, wh, 0.06, fm, wx, wy, faceZ - 0.04, false); box(ww, 0.035, 0.06, fm, wx, wy + (st.sash ? 0 : wh * 0.18), faceZ - 0.04, false);
    box(ww + 0.3, 0.09, 0.22, trimMat(st.sill || '#ddd5c4'), wx, wy - wh / 2 - 0.06, faceZ - 0.11, false); if (SNOWY) box(ww + 0.26, 0.06, 0.2, mat('snowcap', () => M({ color: 0xf4f6fa, roughness: 0.85 })), wx, wy - wh / 2 + 0.01, faceZ - 0.11, false);
    if (st.arched) { const a = new THREE.Mesh(geo('archtop' + ww, () => new THREE.CylinderGeometry(ww / 2 + 0.1, ww / 2 + 0.1, 0.12, 14, 1, false, -Math.PI / 2, Math.PI).rotateX(Math.PI / 2).rotateZ(0)), trimMat(st.sill || '#ddd5c4')); a.position.set(wx, wy + wh / 2, faceZ - 0.06); add(a); }
    else box(ww + 0.35, 0.18, 0.12, trimMat(st.sill || '#ddd5c4'), wx, wy + wh / 2 + 0.12, faceZ - 0.06, false);
    if (st.shutters && f > 0) { const sm = mat('shut' + st.shutters, () => M({ map: canvasTex('slat' + st.shutters, 32, 64, (g, w, h) => { g.fillStyle = st.shutters; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(0,0,0,0.25)'; for (let y = 2; y < h; y += 5) g.fillRect(2, y, w - 4, 1.5); }) })); box(ww * 0.52, wh, 0.05, sm, wx - ww * 0.78, wy, faceZ - 0.05, false); box(ww * 0.52, wh, 0.05, sm, wx + ww * 0.78, wy, faceZ - 0.05, false); }
    if (st.balconette && f > 0 && R() < 0.45) { const iron = mat('iron', () => M({ color: 0x1e1e1e, metalness: 0.5, roughness: 0.5 })); box(ww + 0.5, 0.08, 0.5, trimMat(st.sill || '#ddd5c4'), wx, wy - wh / 2 - 0.02, faceZ - 0.25, false); box(ww + 0.5, 0.05, 0.04, iron, wx, wy - wh / 2 + 0.75, faceZ - 0.48, false); for (let i = 0; i <= 6; i++) box(0.025, 0.75, 0.025, iron, wx - (ww + 0.5) / 2 + i * (ww + 0.5) / 6, wy - wh / 2 + 0.38, faceZ - 0.48, false); }
  }
  function building(st, x, zFront, w, d, floors, opts = {}) {
    if (opts.rot != null && !tgt) { const g = new THREE.Group(); tgt = g; const r = building(st, 0, -d / 2, w, d, floors, Object.assign({}, opts, { rot: null })); tgt = null; g.rotation.y = opts.rot; g.position.set(x, 0, zFront); (cityRoot || scene).add(g); colliders.push({ x0: x - d / 2, x1: x + d / 2, z0: zFront - w / 2, z1: zFront + w / 2 }); return r; }
    const fh = st.roof === 'curved' ? 3.2 : 3.6, gf = fh + 0.5, h = gf + (floors - 1) * fh, col = opts.col || pick(st.walls);
    const z = zFront + d / 2, faceZ = zFront; const wm = wallMat(st, col);
    const trim = st.trim || '#e4dccb', frameCol = st.frame || (st.tex === 'brick' ? '#efe9dc' : '#3b2a1c');
    box(w, h, d, wm, x, h / 2, z, true, true);
    // pass 26: weathering: splash grime at the foot of the wall and rain streaks down the face
    { const dusty = ['egypt', 'aden', 'levant', 'colonial'].includes(st.fam), gc = dusty ? '120,90,55' : '30,26,22', v = Math.floor(R() * 3);
      const gm = mat('grime' + gc, () => M({ map: canvasTex('grimet' + gc, 64, 64, (g, W, Hh) => { const gr = g.createLinearGradient(0, Hh, 0, 0); gr.addColorStop(0, `rgba(${gc},0.75)`); gr.addColorStop(0.35, `rgba(${gc},0.35)`); gr.addColorStop(1, `rgba(${gc},0)`); g.fillStyle = gr; g.fillRect(0, 0, W, Hh); for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(${gc},${0.1 + Math.random() * 0.25})`; const yy = Hh - Math.random() * Hh * 0.6; g.beginPath(); g.arc(Math.random() * W, yy, 1 + Math.random() * 4, 0, 7); g.fill(); } }, [Math.max(1, Math.round(w / 3)), 1]), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, roughness: 1 }));
      const gp = new THREE.Mesh(new THREE.PlaneGeometry(w, 1.5), gm); gp.rotation.y = Math.PI; gp.position.set(x, 0.75, faceZ - 0.02); gp.receiveShadow = true; add(gp);
      const sm = mat('streak' + gc + v, () => M({ map: canvasTex('streakt' + gc + v, 128, 128, (g, W, Hh) => { g.clearRect(0, 0, W, Hh); for (let i = 0; i < 26; i++) { const sx = Math.random() * W, len = 20 + Math.random() * 90, y0 = Math.random() * 40; const gr = g.createLinearGradient(0, y0, 0, y0 + len); gr.addColorStop(0, `rgba(${gc},${0.16 + Math.random() * 0.2})`); gr.addColorStop(1, `rgba(${gc},0)`); g.fillStyle = gr; g.fillRect(sx, y0, 1 + Math.random() * 3, len); } }, [Math.max(1, Math.round(w / 4)), 1]), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, roughness: 1 }));
      if (!LOW()) { const sp = new THREE.Mesh(new THREE.PlaneGeometry(w, h - 1.2), sm); sp.rotation.y = Math.PI; sp.position.set(x, 1.2 + (h - 1.2) / 2, faceZ - 0.02); sp.receiveShadow = true; add(sp); } }
    // plinth, string courses, quoins
    if (!st.lattice) box(w + 0.08, 0.7, 0.1, trimMat(st.plinth || '#6a6058'), x, 0.35, faceZ - 0.04, false);
    if (!st.lattice && st.tex !== 'wood') for (let f = 1; f < floors; f++) box(w + 0.12, 0.16, 0.2, trimMat(trim), x, gf + (f - 1) * fh, faceZ - 0.08, false);
    if (st.quoins) for (const sx of [-1, 1]) for (let y = 0.9, k = 0; y < h - 0.3; y += 0.46, k++) box(k % 2 ? 0.34 : 0.5, 0.4, 0.08, trimMat(trim), x + sx * (w / 2 - (k % 2 ? 0.17 : 0.25)), y, faceZ - 0.04, false);
    if (st.tex === 'wood' && !st.lattice) for (let y = 0.8; y < h; y += 0.22) box(w + 0.02, 0.03, 0.06, trimMat('#5a4a3a'), x, y, faceZ - 0.02, false);
    // ground floor: door, shopfront or windows
    const nW = Math.max(1, Math.floor(w / 2.5)), ww = st.lattice ? 1.3 : 0.95;
    const shop = !opts.door && !st.lattice && st.shops && R() < 0.55;
    if (opts.door) {
      box(1.9, 2.95, 0.16, trimMat(trim), x, 1.48, faceZ - 0.08, false);
      box(1.4, 2.5, 0.08, mat('door', () => M({ map: canvasTex('doorp', 64, 128, (g, w2, h2) => { g.fillStyle = '#3b2616'; g.fillRect(0, 0, w2, h2); g.strokeStyle = '#2a1a0e'; g.lineWidth = 3; g.strokeRect(6, 8, w2 / 2 - 9, h2 / 2 - 12); g.strokeRect(w2 / 2 + 3, 8, w2 / 2 - 9, h2 / 2 - 12); g.strokeRect(6, h2 / 2 + 4, w2 / 2 - 9, h2 / 2 - 12); g.strokeRect(w2 / 2 + 3, h2 / 2 + 4, w2 / 2 - 9, h2 / 2 - 12); g.fillStyle = '#c8a050'; g.fillRect(w2 / 2 - 2, h2 / 2, 4, 4); }) })), x, 1.25, faceZ - 0.21, false);
      box(1.4, 0.4, 0.05, glassLit(), x, 2.68, faceZ - 0.2, false);
      box(2.3, 0.16, 0.7, trimMat('#8a8478'), x, 0.08, faceZ - 0.35, false);
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(w - 0.6, 6.5), 1.0), new THREE.MeshStandardMaterial({ map: signTex(opts.sign || ''), roughness: 0.8 }));
      sign.position.set(x, Math.min(gf - 0.35, 3.4), faceZ - (st.arcade ? 2.65 : st.verandah ? 1.62 : 0.16)); sign.rotation.y = Math.PI; add(sign);
    } else if (shop) {
      const sw = Math.min(w - 1.2, 5.5);
      box(sw, 2.1, 0.06, glow('shopwin', 0x4a3e2c, 0xffc070, 1.3), x, 1.65, faceZ - 0.02, false);
      // pass 68: after dark the shop window throws a warm trapezoid of light across the pavement
      { const spill = new THREE.Mesh(geo('spill' + sw.toFixed(1), () => { const g3 = new THREE.BufferGeometry(); const hw = sw / 2; g3.setAttribute('position', new THREE.Float32BufferAttribute([-hw, 0, 0, hw, 0, 0, hw * 1.4, 0, -3.2, -hw, 0, 0, hw * 1.4, 0, -3.2, -hw * 1.4, 0, -3.2], 3)); g3.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 1, 1, 1, 0, 0, 1, 1, 0, 0, 0], 2)); g3.computeVertexNormals(); return g3; }), (() => { const m = nightMat('spillm', 0xffb050, 0.42); if (!m.userData.lin) { m.map = canvasTex('spillfade', 16, 64, (c, W, Hh) => { const gr = c.createLinearGradient(0, Hh, 0, 0); gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = gr; c.fillRect(0, 0, W, Hh); }); m.userData.lin = true; m.needsUpdate = true; } return m; })()); spill.position.set(x, (st.ground === 'cobble' || st.fam === 'western' || st.fam === 'english' || st.fam === 'hongkong' ? 0.175 : 0.025), faceZ - 0.1); spill.renderOrder = 2; spill.material.side = THREE.DoubleSide; add(spill); }
      box(sw + 0.3, 0.12, 0.14, trimMat(frameCol), x, 2.75, faceZ - 0.08, false); box(sw + 0.3, 0.5, 0.14, trimMat(frameCol), x, 0.4, faceZ - 0.08, false);
      for (let i = 0; i <= 3; i++) box(0.08, 2.1, 0.12, trimMat(frameCol), x - sw / 2 + i * sw / 3, 1.65, faceZ - 0.07, false);
      // pass 34: goods on shelves in the window, glass in front, and a hanging bracket sign
      { const shelfM = trimMat('#6a5038'); for (const sy of [1.02, 1.72]) { box(sw - 0.1, 0.03, 0.09, shelfM, x, sy, faceZ - 0.06, false); const n = Math.floor(sw / 0.32); for (let k = 0; k < n; k++) { if (R() < 0.25) continue; const gx = x - sw / 2 + 0.2 + k * (sw - 0.4) / Math.max(1, n - 1); const t = R(), c = pick(['#8a2a1e', '#2a4a6a', '#c8a040', '#3a5a3a', '#e8e0d0', '#5a3a6a', '#a86a2a']); const gm = mat('goods' + c, () => M({ color: c, roughness: 0.5 })); let o; if (t < 0.4) o = new THREE.Mesh(geo('gbox', () => new THREE.BoxGeometry(0.16, 0.2, 0.07)), gm); else if (t < 0.75) o = new THREE.Mesh(geo('gbottle', () => new THREE.CylinderGeometry(0.035, 0.04, 0.24, 8)), gm); else o = new THREE.Mesh(geo('gjar', () => new THREE.SphereGeometry(0.075, 8, 6)), gm); o.position.set(gx, sy + 0.12, faceZ - 0.065); add(o); } }
        const gl = new THREE.Mesh(geo('shopglass' + sw.toFixed(1), () => new THREE.PlaneGeometry(sw, 2.1)), mat('shopglassm', () => M({ color: 0xc8d8e0, transparent: true, opacity: 0.18, roughness: 0.05, metalness: 0.6, depthWrite: false }))); gl.rotation.y = Math.PI; gl.position.set(x, 1.65, faceZ - 0.135); add(gl);
        if (R() < 0.55) { const bx2 = x + (R() < 0.5 ? -1 : 1) * (sw / 2 + 0.35), iron = mat('lamppost', () => M({ color: 0x22201c, metalness: 0.4, roughness: 0.5 })); box(0.04, 0.04, 0.95, iron, bx2, 3.55, faceZ - 0.47, false); box(0.03, 0.4, 0.03, iron, bx2, 3.38, faceZ - 0.12, false); const ec = pick(['#c8a040', '#a02a2a', '#2a4a6a', '#e8e0d0']), bc = pick(['#1d2a1d', '#2b1d10', '#5a1a14', '#1a2238']); const bm = mat('hsign' + ec + bc, () => M({ side: THREE.DoubleSide, map: canvasTex('hsign' + ec + bc, 48, 48, (g, W, Hh) => { g.fillStyle = bc; g.fillRect(0, 0, W, Hh); g.strokeStyle = '#d8c890'; g.lineWidth = 3; g.strokeRect(3, 3, W - 6, Hh - 6); g.fillStyle = ec; const k2 = (ec.charCodeAt(2) + bc.charCodeAt(3)) % 3; g.beginPath(); if (k2 === 0) g.arc(24, 24, 11, 0, 7); else if (k2 === 1) { g.moveTo(24, 10); g.lineTo(37, 34); g.lineTo(11, 34); } else { g.fillRect(14, 12, 20, 24); } g.fill(); }) })); const hb = new THREE.Mesh(geo('hboard', () => new THREE.PlaneGeometry(0.7, 0.7)), bm); hb.rotation.y = Math.PI / 2; hb.position.set(bx2, 3.1, faceZ - 0.62); add(hb); } }
      const tr = TRADES[st.fam] || TRADES.western; if (tr.length) { const sg = new THREE.Mesh(new THREE.PlaneGeometry(sw, 0.6), new THREE.MeshStandardMaterial({ map: signTex(pick(tr), pick(['#1d2a1d', '#2b1d10', '#5a1a14', '#1a2238']), '#e8d8a8'), roughness: 0.8 })); sg.position.set(x, 3.15, faceZ - 0.1); sg.rotation.y = Math.PI; add(sg); }
      if (st.awnings !== false && !st.arcade && !st.verandah && R() < 0.7) { const stripe = pick(['#7a2a22', '#2a4a3a', '#2a3550', '#8a6a2a']); const am = mat('awn' + stripe, () => M({ side: THREE.DoubleSide, map: canvasTex('awn' + stripe, 64, 16, (g, w2, h2) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#efe6d2' : stripe; g.fillRect(i * 8, 0, 8, h2); } }) })); const aw = new THREE.Mesh(new THREE.PlaneGeometry(sw + 0.6, 1.6), am); aw.position.set(x, 2.95, faceZ - 0.68); aw.rotation.x = -Math.PI / 2 + 0.55; aw.castShadow = true; add(aw); }
    } else {
      // pass 53: a street door on every house: panelled door, fanlight, brass knocker and a stone step
      const di = st.lattice ? -1 : Math.floor(nW / 2);
      for (let i = 0; i < nW; i++) { const wx = x - w / 2 + (i + 0.5) * w / nW; if (i !== di) { windowUnit(st, wx, 1.75, faceZ, ww, 1.7, 0, frameCol); continue; }
        const dc = pick(st.fam === 'english' ? ['#1e2a22', '#3a1a16', '#1a1e2a', '#2a2a2a'] : st.fam === 'italian' ? ['#4a3a20', '#2a3a2a', '#5a2a1a'] : ['#3b2616', '#2a1e14', '#1e2a22']);
        box(1.25, 2.55, 0.14, trimMat(trim), wx, 1.28, faceZ - 0.07, false);
        box(1.0, 2.2, 0.06, mat('hdoor' + dc, () => M({ color: 0xffffff, roughness: 0.5, map: canvasTex('hdoort' + dc, 32, 64, (g, w2, h2) => { g.fillStyle = dc; g.fillRect(0, 0, w2, h2); g.strokeStyle = 'rgba(0,0,0,0.45)'; g.lineWidth = 2; for (const [px, py, pw, ph] of [[4, 4, 10, 18], [18, 4, 10, 18], [4, 26, 10, 34], [18, 26, 10, 34]]) g.strokeRect(px, py, pw, ph); g.strokeStyle = 'rgba(255,255,255,0.12)'; g.lineWidth = 1; for (const [px, py, pw, ph] of [[5, 5, 8, 16], [19, 5, 8, 16]]) g.strokeRect(px, py, pw, ph); }) })), wx, 1.12, faceZ - 0.11, false);
        const fan = new THREE.Mesh(geo('fanlight', () => new THREE.CircleGeometry(0.5, 14, 0, Math.PI)), R() < 0.4 ? glassLit() : glassM()); fan.rotation.y = Math.PI; fan.position.set(wx, 2.25, faceZ - 0.12); add(fan);
        const kn = new THREE.Mesh(geo('knocker', () => new THREE.TorusGeometry(0.06, 0.015, 5, 12)), mat('brass', () => M({ color: 0xc8a050, metalness: 0.8, roughness: 0.35 }))); kn.position.set(wx, 1.35, faceZ - 0.15); add(kn); const hd = new THREE.Mesh(geo('doorknob', () => new THREE.SphereGeometry(0.035, 6, 5)), kn.material); hd.position.set(wx + 0.38, 1.05, faceZ - 0.15); add(hd);
        box(1.5, 0.16, 0.5, trimMat('#8a8478'), wx, 0.08, faceZ - 0.25, false); box(1.6, 0.08, 0.7, trimMat('#8a8478'), wx, 0.04, faceZ - 0.4, false); }
    }
    if (opts.door && nW > 2) for (let i = 0; i < nW; i++) { const wx = x - w / 2 + (i + 0.5) * w / nW; if (Math.abs(wx - x) < 1.5) continue; windowUnit(st, wx, 1.75, faceZ, ww, 1.7, 0, frameCol); }
    // upper floors
    for (let f = 1; f < floors; f++) for (let i = 0; i < nW; i++) { const wx = x - w / 2 + (i + 0.5) * w / nW, wy = gf + (f - 1) * fh + fh * 0.52, wh2 = st.tallWin ? 2.1 : 1.65; windowUnit(st, wx, wy, faceZ, ww, wh2, f, frameCol);
      // pass 101: mashrabiya, the projecting latticed wooden bays of Cairo houses
      if (st.mashrabiya && R() < 0.45) { const lm = mat('mashr', () => M({ roughness: 0.9, map: canvasTex('mashrt', 64, 64, (g, W, Hh) => { g.fillStyle = '#4a2e1a'; g.fillRect(0, 0, W, Hh); for (let yy = 2; yy < Hh; yy += 6) for (let xx = (yy / 6) % 2 ? 2 : 5; xx < W; xx += 6) { g.fillStyle = '#120c08'; g.fillRect(xx, yy, 3, 3); g.fillStyle = '#6a4428'; g.fillRect(xx - 1, yy - 1, 1, 1); } g.strokeStyle = '#2a1a0e'; g.lineWidth = 3; g.strokeRect(1, 1, W - 2, Hh - 2); }, [1, 2]) })), wd = trimMat('#3e2614');
        box(ww + 0.6, wh2 + 0.5, 0.62, lm, wx, wy, faceZ - 0.31, false); box(ww + 0.85, 0.14, 0.8, wd, wx, wy + wh2 / 2 + 0.32, faceZ - 0.4, false); box(ww + 0.5, 0.28, 0.5, wd, wx, wy - wh2 / 2 - 0.36, faceZ - 0.25, false); }
      // pass 52: window boxes of geraniums and trailing ivy on the sills in Europe, the Levant and America
      if (!st.lattice && !st.verandah && !tgt && ['english', 'italian', 'western', 'levant'].includes(st.fam) && R() < (LOW() ? 0.1 : 0.22)) { const by = wy - wh2 / 2 - 0.02, bz = faceZ - 0.32; box(ww + 0.1, 0.22, 0.26, mat('wbox', () => M({ map: woodTex('#4a3a2a', 'wbox') })), wx, by + 0.09, bz, false); const fc = pick([0xc8202a, 0xe85a6a, 0xf0e8e0, 0xd84a1a]); for (let k = 0; k < 7; k++) { const b = new THREE.Mesh(geo('geran', () => new THREE.IcosahedronGeometry(0.075, 0)), k % 2 ? mat('geranleaf', () => M({ color: 0x3a6a2a, flatShading: true })) : mat('geran' + fc, () => M({ color: fc, flatShading: true }))); b.position.set(wx - ww / 2 + 0.05 + k * ww / 6, by + 0.24 + (k % 3) * 0.03, bz); add(b); } for (const ix of [-ww / 3, ww / 4]) { const iv = new THREE.Mesh(geo('ivy', () => new THREE.BoxGeometry(0.1, 0.45, 0.04).translate(0, -0.22, 0)), mat('geranleaf', () => M({ color: 0x3a6a2a, flatShading: true }))); iv.position.set(wx + ix, by + 0.02, bz - 0.12); add(iv); } } }
    // pass 52: cornice with modillion brackets under the eaves of brick and stone buildings
    if (['brick', 'stone', 'plaster'].includes(st.tex) && !st.lattice && !st.verandah && st.roof !== 'curved') { const cm2 = trimMat(trim); box(w + 0.5, 0.3, 0.55, cm2, x, h - 0.05, faceZ - 0.25, true); box(w + 0.3, 0.14, 0.35, cm2, x, h - 0.32, faceZ - 0.15, false); for (let bx = x - w / 2 + 0.3; bx <= x + w / 2 - 0.2; bx += 0.6) box(0.12, 0.2, 0.3, cm2, bx, h - 0.27, faceZ - 0.32, false); }
    // arcade (five-foot way, colonial colonnade)
    if (st.arcade) {
      const n = Math.max(2, Math.floor(w / 3)); const cm = trimMat(trim);
      for (let i = 0; i <= n; i++) { const cx = x - w / 2 + i * w / n; const c = new THREE.Mesh(geo('col', () => new THREE.CylinderGeometry(0.2, 0.24, gf - 0.5, 10)), cm); c.position.set(cx, (gf - 0.5) / 2, faceZ - 2.3); c.castShadow = true; add(c); box(0.55, 0.25, 0.55, cm, cx, gf - 0.55, faceZ - 2.3, false); box(0.6, 0.2, 0.6, cm, cx, 0.1, faceZ - 2.3, false); }
      box(w, 0.55, 2.7, wm, x, gf - 0.2, faceZ - 1.35, true); box(w + 0.1, 0.12, 0.2, cm, x, gf - 0.5, faceZ - 2.6, false);
      box(w, 0.04, 2.5, trimMat('#a89a84'), x, 0.02, faceZ - 1.25, false);
    }
    // verandahs with balusters
    if (st.verandah) {
      const rail = trimMat('#f0ece2'), floorM = trimMat('#7a6a58');
      for (let f = 1; f < floors; f++) { const y = gf + (f - 1) * fh; box(w, 0.18, 1.7, floorM, x, y, faceZ - 0.85, true); const n = Math.max(2, Math.floor(w / 2.2)); for (let i = 0; i <= n; i++) box(0.14, fh, 0.14, rail, x - w / 2 + i * w / n, y + fh / 2, faceZ - 1.62, false); box(w, 0.07, 0.08, rail, x, y + 1.0, faceZ - 1.64, false); box(w, 0.05, 0.06, rail, x, y + 0.2, faceZ - 1.64, false); for (let b = 0; b < w / 0.18; b++) box(0.035, 0.8, 0.035, rail, x - w / 2 + b * 0.18 + 0.09, y + 0.6, faceZ - 1.64, false); }
      const n = Math.max(2, Math.floor(w / 2.2)); for (let i = 0; i <= n; i++) box(0.18, gf, 0.18, rail, x - w / 2 + i * w / n, gf / 2, faceZ - 1.62, true);
      box(w + 0.3, 0.2, 1.9, floorM, x, h + 0.1, faceZ - 0.9, true);
    }
    // cornice and roofs
    const rc = st.roofCol || '#555';
    if (st.roof === 'flat' || st.cornice) { box(w + 0.45, 0.4, d + 0.45, trimMat(trim), x, h + 0.2, z, true); box(w + 0.6, 0.12, 0.6, trimMat(trim), x, h - 0.05, faceZ - 0.15, false); }
    if (st.roof === 'flat' && SNOWY) box(w - 0.1, 0.18, d - 0.1, mat('snowcap', () => M({ color: 0xf4f6fa, roughness: 0.85 })), x, h + 0.49, z, false);
    if (st.roof === 'flat') { box(w, 0.8, 0.22, wm, x, h + 0.8, faceZ + 0.1, true); if (st.balustrade && R() < 0.6) { box(w, 0.1, 0.25, trimMat(trim), x, h + 1.25, faceZ + 0.05, false); for (let b = 0; b < w / 0.4; b++) { const c = new THREE.Mesh(geo('bal', () => new THREE.CylinderGeometry(0.06, 0.08, 0.5, 6)), trimMat(trim)); c.position.set(x - w / 2 + 0.2 + b * 0.4, h + 0.95, faceZ + 0.05); add(c); } } }
    if (st.roof === 'gable' || st.roof === 'hip' || st.roof === 'curved') {
      const rh = st.roof === 'gable' ? Math.min(3.2, d * 0.35) : st.roof === 'curved' ? Math.min(2.8, d * 0.32) : Math.min(2.4, d * 0.28);
      const ov = st.roof === 'curved' ? 1.1 : 0.45;
      const shape = new THREE.Shape(); shape.moveTo(-d / 2 - ov, 0); if (st.roof === 'curved') { shape.quadraticCurveTo(-d / 4, rh * 0.25, 0, rh); shape.quadraticCurveTo(d / 4, rh * 0.25, d / 2 + ov, 0); } else { shape.lineTo(0, rh); shape.lineTo(d / 2 + ov, 0); } shape.lineTo(d / 2 + ov - 0.25, -0.12); shape.lineTo(0, rh - 0.3); shape.lineTo(-d / 2 - ov + 0.25, -0.12); shape.closePath();
      const tile = mat('rooft' + rc, () => M({ color: 0xffffff, map: canvasTex('tile' + rc, 64, 64, (g, w2, h2) => { g.fillStyle = rc; g.fillRect(0, 0, w2, h2); for (let y = 0; y < h2; y += 8) { g.fillStyle = 'rgba(0,0,0,0.28)'; g.fillRect(0, y, w2, 2); for (let xx = (y / 8 % 2) * 4; xx < w2; xx += 8) { g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(xx, y, 1, 8); } } }, [w / 4, 2]), roughness: 0.85 }));
      const g2 = new THREE.ExtrudeGeometry(shape, { depth: w + (st.roof === 'curved' ? 1.4 : 0.7), bevelEnabled: false }); g2.rotateY(Math.PI / 2); g2.translate(-(w + (st.roof === 'curved' ? 1.4 : 0.7)) / 2, 0, 0);
      const rm = new THREE.Mesh(g2, tile); rm.position.set(x, h, z); rm.castShadow = true; add(rm);
      if (SNOWY && st.roof !== 'curved') { const sm2 = new THREE.Mesh(g2, mat('snowcap', () => M({ color: 0xf4f6fa, roughness: 0.85 }))); sm2.position.set(x, h + 0.12, z); sm2.scale.set(1.0, 0.98, 0.99); add(sm2); } /* pass 67: snow lying on the roofs */
      box(w + 0.8, 0.22, 0.3, trimMat(new THREE.Color(rc).multiplyScalar(0.7).getStyle()), x, h + rh + 0.05, z, false);
      if (st.roof === 'curved') box(w + 1.4, 0.18, 0.18, trimMat('#2a2a2e'), x, h - 0.05, faceZ - ov + 0.1, false);
    } else if (st.roof === 'mansard') {
      const g2 = new THREE.CylinderGeometry(0.1, 1, 1, 4, 1); g2.rotateY(Math.PI / 4); const rm = new THREE.Mesh(g2, mat('roof' + rc, () => M({ color: rc, roughness: 0.7 }))); rm.scale.set(w * 0.72, 2.8, d * 0.72); rm.position.set(x, h + 1.4, z); rm.castShadow = true; add(rm); if (SNOWY) { const sm3 = new THREE.Mesh(g2, mat('snowcap', () => M({ color: 0xf4f6fa, roughness: 0.85 }))); sm3.scale.set(w * 0.725, 2.82, d * 0.725); sm3.position.set(x, h + 1.48, z); add(sm3); }
      for (let i = 0; i < Math.floor(w / 3); i++) { const dx = x - w / 2 + 1.5 + i * 3; box(1.0, 1.2, 0.7, trimMat(trim), dx, h + 1.0, faceZ + 0.75, false); box(0.6, 0.75, 0.05, glassM(), dx, h + 1.0, faceZ + 0.39, false); const cap = new THREE.Mesh(geo('dormercap', () => new THREE.ConeGeometry(0.75, 0.5, 4).rotateY(Math.PI / 4)), mat('roof' + rc, () => M({ color: rc }))); cap.position.set(dx, h + 1.85, faceZ + 0.75); add(cap); }
    }
    if (st.chimneys || st.fam === 'western') for (let i = 0; i < 2; i++) { const cx = x + (i ? 1 : -1) * w * 0.3; if (!tgt) chimneyPots.push(new THREE.Vector3(cx, h + 3.9, z)); box(0.8, 1.9, 0.8, wm, cx, h + 2.4, z, true); box(0.95, 0.15, 0.95, trimMat(trim), cx, h + 3.35, z, false); for (let k = 0; k < 2; k++) { const pot = new THREE.Mesh(geo('pot', () => new THREE.CylinderGeometry(0.11, 0.14, 0.45, 8)), trimMat('#a0583a')); pot.position.set(cx + (k ? 0.18 : -0.18), h + 3.65, z); add(pot); } }
    // pass 35: wooden water tanks on American flat roofs
    if (st.roof === 'flat' && st.fam === 'western' && R() < 0.35 && !tgt) { const tx = x + rr(-w * 0.25, w * 0.25), tw = mat('tankwood', () => M({ map: woodTex('#6a5038', 'tank') })); const tank = new THREE.Mesh(geo('wtank', () => new THREE.CylinderGeometry(1.1, 1.1, 2.2, 14)), tw); tank.position.set(tx, h + 2.6, z + 1); tank.castShadow = true; add(tank); const cap = new THREE.Mesh(geo('wtankcap', () => new THREE.ConeGeometry(1.2, 0.8, 14)), mat('roof#3a3a3a', () => M({ color: 0x3a3a3a }))); cap.position.set(tx, h + 4.1, z + 1); add(cap); for (const [lx, lz] of [[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]]) box(0.12, 1.5, 0.12, mat('lamppost', () => M({ color: 0x22201c, metalness: 0.4, roughness: 0.5 })), tx + lx, h + 0.75, z + 1 + lz, false); for (let k = 0; k < 3; k++) { const hp = new THREE.Mesh(geo('hoop', () => new THREE.TorusGeometry(1.11, 0.025, 4, 20).rotateX(Math.PI / 2)), mat('lamppost', () => M({ color: 0x22201c }))); hp.position.set(tx, h + 1.8 + k * 0.75, z + 1); add(hp); } }
    if (st.domes && R() < 0.45) { const dm = new THREE.Mesh(geo('dome' + Math.round(Math.min(w, d)), () => new THREE.SphereGeometry(Math.min(w, d) * 0.3, 18, 9, 0, Math.PI * 2, 0, Math.PI / 2)), wm); dm.position.set(x, h + 0.6, z); dm.castShadow = true; add(dm); box(Math.min(w, d) * 0.62, 0.6, Math.min(w, d) * 0.62, wm, x, h + 0.3, z, true); }
    if (st.lanterns && floors >= 1) for (let i = 0; i < 2; i++) { const l = new THREE.Mesh(geo('lantern', () => new THREE.SphereGeometry(0.25, 10, 8).scale(1, 1.3, 1)), glow('lantern', 0xc0281a, 0xff4a20, 1.8)); l.position.set(x + (i ? 1 : -1) * w * 0.3, gf - 0.55, faceZ - (st.arcade ? 2.4 : 0.5)); add(l); }
    if (st.lattice && !opts.door && R() < 0.6) { const nc = pick(['#2a3550', '#6a2a2a', '#e8e0cc', '#3a4a3a']); box(Math.min(w - 1, 3), 1.0, 0.03, mat('noren' + nc, () => M({ color: nc, side: THREE.DoubleSide })), x, 2.3, faceZ - 0.4, false); }
    return { h };
  }
  function lamp(x, z) {
    const pm = mat('lamppost', () => M({ color: 0x22201c, metalness: 0.4, roughness: 0.5 }));
    box(0.14, 3.6, 0.14, pm, x, 1.8, z, true); box(0.4, 0.5, 0.4, glow('lampglass', 0xfff0c0, 0xffc070, 2.0), x, 3.75, z, false); box(0.55, 0.08, 0.55, pm, x, 4.04, z, false); box(0.24, 0.1, 0.24, pm, x, 0.05, z, false);
    const pool = new THREE.Mesh(geo('lamppool', () => new THREE.CircleGeometry(4.2, 24).rotateX(-Math.PI / 2)), nightMat('lamppoolm', 0xffb060, 0.42)); pool.position.set(x, 0.21, z); pool.renderOrder = 2; scene.add(pool);
    const halo = new THREE.Sprite(nightMat('lamphalo', 0xffc880, 0.8, true)); halo.position.set(x, 3.75, z); halo.scale.setScalar(2.6); halo.renderOrder = 3; scene.add(halo);
    if (lampLights.length < (LOW() ? 4 : 8)) { const l = new THREE.PointLight(0xffb870, 0, 18, 1.6); l.position.set(x, 3.6, z); l.userData.base = 9; scene.add(l); lampLights.push(l); }
  }
  const frondTex = () => canvasTex('frond', 64, 256, (g, w, h) => { g.clearRect(0, 0, w, h); g.strokeStyle = '#3a5a22'; g.lineWidth = 3; g.beginPath(); g.moveTo(w / 2, h); g.lineTo(w / 2, 0); g.stroke(); for (let y = 6; y < h - 4; y += 5) { const len = (w / 2 - 2) * Math.sin(y / h * Math.PI) ; const c = 60 + Math.floor(R() * 40); g.strokeStyle = `rgb(${c - 10},${c + 50},${c - 20})`; g.lineWidth = 2; g.beginPath(); g.moveTo(w / 2, y); g.lineTo(w / 2 - len, y + 10); g.moveTo(w / 2, y); g.lineTo(w / 2 + len, y + 10); g.stroke(); } });
  // pass 46: bougainvillea on the walls, banana plants, bamboo clumps
  function bougainvillea(x, z) { const lf = mat('bougleaf', () => M({ color: 0x3a5a2a, roughness: 0.9, flatShading: true })), fl = mat('bougflower', () => M({ color: 0xc8287a, roughness: 0.8, flatShading: true })); for (let i = 0; i < 14; i++) { const b = new THREE.Mesh(geo('bougblob', () => new THREE.IcosahedronGeometry(0.35, 0)), R() < 0.55 ? fl : lf); b.position.set(x + rr(-1.2, 1.2), rr(0.4, 4.2) * (0.6 + R() * 0.4), z + rr(-0.15, 0.1)); b.scale.set(rr(0.7, 1.4), rr(0.6, 1.1), rr(0.4, 0.7)); add(b); } const st2 = new THREE.Mesh(geo('bougstem', () => new THREE.CylinderGeometry(0.04, 0.06, 3, 5)), mat('ttrunkm', () => M({ color: 0x4a3a2a }))); st2.position.set(x, 1.5, z - 0.05); add(st2); }
  function banana(x, z) { const g = new THREE.Group(); g.position.set(x, 0, z); const tr = new THREE.Mesh(geo('bantrunk', () => new THREE.CylinderGeometry(0.12, 0.18, 2.2, 7)), mat('bantr', () => M({ color: 0x6a7a3a }))); tr.position.y = 1.1; g.add(tr); const lm = mat('banleaf', () => M({ color: 0x5a8a2a, side: THREE.DoubleSide, roughness: 0.7 })); for (let i = 0; i < 6; i++) { const lf = new THREE.Mesh(geo('banlf', () => { const q = new THREE.PlaneGeometry(0.55, 1.8, 1, 4); const pa = q.attributes.position; for (let k = 0; k < pa.count; k++) { const yy = pa.getY(k) + 0.9; pa.setZ(k, -Math.pow(Math.max(0, yy) / 1.8, 2) * 0.7); } q.computeVertexNormals(); q.translate(0, 0.9, 0); return q; }), lm); lf.position.y = 2.1; lf.rotation.set(-0.6 - R() * 0.5, i / 6 * Math.PI * 2, 0, 'YXZ'); g.add(lf); } g.traverse(o => { if (o.isMesh) o.castShadow = true; }); add(g); }
  function bamboo(x, z) { const bm = mat('bamboost', () => M({ color: 0x7a9a4a, roughness: 0.6 })), lm = mat('bambooleaf', () => M({ color: 0x4a7a2a, roughness: 0.9, flatShading: true })); for (let i = 0; i < 9; i++) { const h = rr(3.5, 6), c = new THREE.Mesh(geo('bamboocane', () => new THREE.CylinderGeometry(0.035, 0.045, 1, 6).translate(0, 0.5, 0)), bm); c.scale.y = h; c.position.set(x + rr(-0.5, 0.5), 0, z + rr(-0.5, 0.5)); c.rotation.z = rr(-0.12, 0.12); add(c); const tuft = new THREE.Mesh(geo('bambootuft', () => new THREE.IcosahedronGeometry(0.6, 0)), lm); tuft.scale.set(1, 1.4, 1); tuft.position.set(c.position.x + Math.sin(c.rotation.z) * -h, h, c.position.z); add(tuft); } }
  function palm(x, z, s = 1) {
    const tm = mat('palmtrunk2', () => M({ map: canvasTex('palmbark', 32, 64, (g, w, h) => { g.fillStyle = '#7a6248'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 6) { g.fillStyle = 'rgba(40,28,16,0.45)'; g.fillRect(0, y, w, 2); } noise(g, w, h, 0.15); }, [1, 6]) }));
    const lm = mat('palmfrond', () => new THREE.MeshStandardMaterial({ map: frondTex(), alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.8, emissive: 0x0c1806 }));
    const hgt = (6 + R() * 4) * s, lean = (R() - 0.5) * 0.5, dir = R() * 6.28;
    const pts = []; for (let i = 0; i <= 8; i++) { const t = i / 8; pts.push(new THREE.Vector3(Math.cos(dir) * lean * hgt * t * t, hgt * t, Math.sin(dir) * lean * hgt * t * t)); }
    const curve = new THREE.CatmullRomCurve3(pts); const tr = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.2 * s, 7, false), tm); tr.position.set(x, 0, z); tr.castShadow = true; add(tr);
    const top = pts[8].clone().add(new THREE.Vector3(x, 0, z));
    const crown = new THREE.Mesh(geo('crown', () => new THREE.SphereGeometry(0.45, 8, 6)), mat('crownm', () => M({ color: 0x5a4a30 }))); crown.position.copy(top); add(crown);
    for (let i = 0; i < 12; i++) { const L2 = (3.2 + R()) * s; const lf = new THREE.Mesh(new THREE.PlaneGeometry(1.1 * s, L2, 1, 6), lm); const pa = lf.geometry.attributes.position; for (let k = 0; k < pa.count; k++) { const yy = pa.getY(k) + L2 / 2; pa.setZ(k, -Math.pow(Math.max(0, yy / L2), 1.8) * 1.6 * s); } lf.geometry.computeVertexNormals(); lf.geometry.translate(0, L2 / 2, 0); lf.position.copy(top); lf.rotation.set(-0.5 - R() * 0.9, i / 12 * Math.PI * 2 + R() * 0.3, 0, 'YXZ'); lf.castShadow = true; add(lf); }
  }
  function pine(x, z, s = 1) {
    const tm = mat('pinet', () => M({ color: 0x5a4632 })), lm = mat('pinel2', () => M({ color: 0x2f4a32, flatShading: true }));
    const tr = new THREE.Mesh(geo('pinetrunk', () => new THREE.CylinderGeometry(0.12, 0.3, 5, 7)), tm); tr.scale.setScalar(s); tr.position.set(x, 2.5 * s, z); tr.castShadow = true; add(tr);
    for (let i = 0; i < 4; i++) { const c = new THREE.Mesh(geo('pinecone' + i, () => { const q = new THREE.ConeGeometry(2.3 - i * 0.45, 2.2, 9, 2); const pa = q.attributes.position; for (let k = 0; k < pa.count; k++) { if (pa.getY(k) < 0) { pa.setX(k, pa.getX(k) * (0.85 + Math.sin(k * 7.3) * 0.15)); pa.setZ(k, pa.getZ(k) * (0.85 + Math.cos(k * 5.1) * 0.15)); } } q.computeVertexNormals(); return q; }), lm); c.scale.setScalar(s); c.position.set(x, (2.6 + i * 1.15) * s, z); c.rotation.y = R() * 6; c.castShadow = true; add(c); }
  }
  function olive(x, z) {
    const tm = mat('olt', () => M({ color: 0x6a5a48 })), lm = mat('oll2', () => M({ color: 0x7a8a5a, flatShading: true, roughness: 1 }));
    for (let i = 0; i < 2; i++) { const t = new THREE.Mesh(geo('olivetrunk', () => new THREE.CylinderGeometry(0.12, 0.25, 2.4, 6)), tm); t.position.set(x + (i - 0.5) * 0.3, 1.1, z); t.rotation.z = (i - 0.5) * 0.4; t.castShadow = true; add(t); }
    for (let i = 0; i < 5; i++) { const c = new THREE.Mesh(geo('oliveclump', () => new THREE.IcosahedronGeometry(1.1, 1)), lm); c.scale.set(1.2, 0.75, 1.1); c.position.set(x + rr(-1.2, 1.2), 2.6 + rr(-0.2, 0.6), z + rr(-1.1, 1.1)); c.castShadow = true; add(c); }
  }
  function bareTree(x, z) {
    const bm = mat('bark', () => M({ color: 0x4a3e34 }));
    const branch = (px, py, pz, len, rad, ang, tilt, depth) => { const q = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.65, rad, len, 5), bm); q.geometry.translate(0, len / 2, 0); q.position.set(px, py, pz); q.rotation.set(tilt * Math.cos(ang), 0, tilt * Math.sin(ang)); q.castShadow = true; add(q); if (depth > 0) { const end = new THREE.Vector3(0, len, 0).applyEuler(q.rotation).add(q.position); for (let k = 0; k < 3; k++) branch(end.x, end.y, end.z, len * 0.68, rad * 0.62, ang + (k - 1) * 1.6 + R(), tilt + 0.35 + R() * 0.2, depth - 1); } };
    branch(x, 0, z, 3.2, 0.24, R() * 6, 0.05, 3);
  }
  function planter(x, z, st) { const pc = st.fam === 'japan' ? '#5a4a3a' : '#a0583a'; const p = new THREE.Mesh(geo('pot2', () => lathe([[0.001, 0], [0.32, 0], [0.42, 0.7], [0.46, 0.75], [0.001, 0.75]])), mat('pot' + pc, () => M({ color: pc }))); p.position.set(x, 0, z); p.castShadow = true; add(p); const sh = new THREE.Mesh(geo('shrub', () => new THREE.IcosahedronGeometry(0.55, 1)), mat('shrubm', () => M({ color: 0x3e6a2e, flatShading: true }))); sh.position.set(x, 1.15, z); sh.castShadow = true; add(sh); colliders.push({ x0: x - 0.45, x1: x + 0.45, z0: z - 0.45, z1: z + 0.45 }); }
  function crate(x, z, s = 1) { box(1.1 * s, 1.0 * s, 1.1 * s, mat('crate', () => M({ map: woodTex('#9a7a52', 'cr') })), x, 0.5 * s, z, true, true); }
  function barrel(x, z) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 1.0, 12), mat('barrel', () => M({ color: 0x6a4a2a }))); m.position.set(x, 0.5, z); m.castShadow = true; scene.add(m); colliders.push({ x0: x - 0.4, x1: x + 0.4, z0: z - 0.4, z1: z + 0.4 }); }

  // ---------- ships ----------
  // line colors: hull, funnel, funnelTop
  const LINE = { hapag: ['#1a1a1a', '#e0b060', '#1a1a1a'], po: ['#1a1a1a', '#1a1a1a', '#1a1a1a'], whitestar: ['#1a1a1a', '#d8a050', '#1a1a1a'], cunard: ['#1a1a1a', '#c8502a', '#1a1a1a'], cgt: ['#1a1a1a', '#c8402a', '#1a1a1a'], cpr: ['#1a1a1a', '#d8b070', '#1a1a1a'], ndl: ['#1a1a1a', '#d8b070', '#d8b070'], lloyd: ['#1a1a1a', '#1a1a1a', '#1a1a1a'], generic: ['#2a2a2a', '#3a3a3a', '#1a1a1a'] };
  function shipName(c) { c = (c || '').split(',')[0].replace(/^(P&O|Canadian Pacific steamer|Norddeutscher Lloyd|Cunard|La|French Line|Austrian Lloyd|Straits coasting|P&O China|P&O Bombay|P&O mail)\s*/i, '').replace(/\(.*\)/, '').trim(); return c.length > 2 && c.length < 22 ? c : 'STEAMER'; }
  function lineFor(carrier) { const c = (carrier || '').toLowerCase(); if (c.includes('oceanic') || c.includes('o&o') || c.includes('occidental')) return 'whitestar'; if (c.includes('hamburg') || c.includes('augusta')) return 'hapag'; if (c.includes('p&o') || c.includes('oriental') && !c.includes('o&o') || c.includes('thames') || c.includes('britannia') || c.includes('victoria')) return 'po'; if (c.includes('o&o') || c.includes('oceanic')) return 'whitestar'; if (c.includes('cunard') || c.includes('bothnia')) return 'cunard'; if (c.includes('french')) return 'cgt'; if (c.includes('canadian')) return 'cpr'; if (c.includes('norddeutscher') || c.includes('ems')) return 'ndl'; if (c.includes('lloyd')) return 'lloyd'; return 'generic'; }
  function deckTex() { return canvasTex('deckplank', 256, 256, (g, w, h) => { g.fillStyle = '#b89a6c'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 16) { for (let x0 = ((y / 16) % 4) * 48; x0 < w + 192; x0 += 192) { g.fillStyle = `rgba(${120 + R() * 30},${90 + R() * 20},${50 + R() * 15},0.25)`; g.fillRect(x0 % w, y + 1, 190, 14); g.fillStyle = 'rgba(30,20,10,0.6)'; g.fillRect(x0 % w, y, 2, 16); } g.fillStyle = 'rgba(25,18,10,0.85)'; g.fillRect(0, y, w, 1.5); } noise(g, w, h, 0.06); }); }
  function cowl(g, x, y, z, rot) {
    const wm = mat('cowlw', () => M({ color: 0xece6da })), rm = mat('cowlr', () => M({ color: 0xa02a20, side: THREE.DoubleSide }));
    const pipe = new THREE.Mesh(geo('cowlpipe', () => new THREE.CylinderGeometry(0.28, 0.3, 2.2, 12)), wm); pipe.position.set(x, y + 1.1, z); g.add(pipe);
    const head = new THREE.Mesh(geo('cowlhead', () => new THREE.SphereGeometry(0.55, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62)), wm); head.position.set(x, y + 2.4, z); head.rotation.set(Math.PI / 2 - 0.3, rot, 0, 'YXZ'); g.add(head);
    const mouth = new THREE.Mesh(geo('cowlmouth', () => new THREE.CircleGeometry(0.47, 14)), rm); mouth.position.set(x + Math.sin(rot) * 0.3, y + 2.5, z + Math.cos(rot) * 0.3); mouth.rotation.y = rot; g.add(mouth);
  }
  // Separate hulls: one profile per ship class. len/beam are port-scale metres (about 0.8 of the real length so each ship fits the quay).
  // fn funnels, fr funnel girth, fh funnel height, yards = square yards per mast (0 = pole mast), bow 'clipper' (with bowsprit) or 'straight'. Sources in RESEARCH.md.
  const PROFILES = {
    augusta:   { len: 112, beam: 15, fn: 3, fr: 0.95, fh: 1.0, yards: [2, 0, 0], bow: 'straight' },
    jubilee:   { len: 113, beam: 14, fn: 2, fr: 1.0, fh: 1.0, yards: [3, 3, 0, 0], bow: 'clipper' },
    oriental:  { len: 100, beam: 13, fn: 1, fr: 1.1, fh: 1.05, yards: [2, 0, 0], bow: 'straight' },
    oceanic:   { len: 102, beam: 11, fn: 1, fr: 0.95, fh: 0.8, yards: [3, 3, 0, 0], bow: 'clipper', mastH: 28 },
    abyssinia: { len: 88, beam: 11.5, fn: 1, fr: 0.95, fh: 0.9, yards: [3, 3, 0], bow: 'clipper' },
    bothnia:   { len: 102, beam: 11.5, fn: 1, fr: 1.0, fh: 0.9, yards: [3, 3, 0], bow: 'clipper', mastH: 27 },
    ems:       { len: 104, beam: 13, fn: 2, fr: 1.0, fh: 1.0, yards: [2, 0, 0, 0], bow: 'straight' },
    preussen:  { len: 94, beam: 12.5, fn: 1, fr: 1.0, fh: 1.0, yards: [3, 3], bow: 'straight' },
    bourgogne: { len: 118, beam: 14, fn: 2, fr: 0.75, fh: 0.85, yards: [0, 0, 0, 0], bow: 'straight' },
    etruria:   { len: 118, beam: 14, fn: 2, fr: 1.15, fh: 1.05, yards: [2, 2, 0], bow: 'straight' },
    thames:    { len: 98, beam: 12.5, fn: 1, fr: 1.0, fh: 1.0, yards: [2, 0], bow: 'straight' },
    pomedium:  { len: 100, beam: 13, fn: 1, fr: 1.0, fh: 1.0, yards: [2, 0, 0], bow: 'straight' },
    medium:    { len: 90, beam: 12, fn: 1, fr: 0.95, fh: 1.0, yards: [1, 0], bow: 'straight' },
    coaster:   { len: 64, beam: 9.5, fn: 1, fr: 0.7, fh: 0.8, yards: [0, 0], bow: 'straight', hullH: 5.5 },
  };
  function profileFor(carrier) { const c = (carrier || '').toLowerCase();
    if (c.includes('augusta')) return 'augusta'; if (c.includes('coast')) return 'coaster'; if (c.includes('victoria') || c.includes('britannia')) return 'jubilee';
    if (c.includes('oceanic') || c.includes('o&o') || c.includes('occidental')) return 'oceanic'; if (c.includes('oriental')) return 'oriental';
    if (c.includes('abyssinia') || c.includes('canadian pacific')) return 'abyssinia'; if (c.includes('bothnia')) return 'bothnia'; if (c.includes('ems')) return 'ems';
    if (c.includes('preussen')) return 'preussen'; if (c.includes('bourgogne') || c.includes('french line')) return 'bourgogne'; if (c.includes('cunard')) return 'etruria';
    if (c.includes('thames')) return 'thames'; if (c.includes('p&o')) return 'pomedium'; return 'medium'; }
  function ship(x0, z0, len, beam, line, opts = {}) {
    const PF = opts.profile ? PROFILES[opts.profile] || PROFILES.medium : null; if (PF) { opts = Object.assign({ funnels: PF.fn, yards: PF.yards, masts: PF.yards.length, bow: PF.bow, fr: PF.fr, fh: PF.fh, mastH: PF.mastH, hullH: opts.keepSize ? opts.hullH : PF.hullH }, opts); if (!opts.keepSize) { len = PF.len; beam = PF.beam; } }
    const L = LINE[line] || LINE.generic; const g = new THREE.Group();
    const hullH = opts.hullH || 7; const deckY = hullH;
    const sh = new THREE.Shape(); sh.moveTo(-len / 2, -beam / 2); sh.lineTo(len / 2 - len * 0.16, -beam / 2); sh.quadraticCurveTo(len / 2, -beam * 0.15, len / 2, 0); sh.quadraticCurveTo(len / 2, beam * 0.15, len / 2 - len * 0.16, beam / 2); sh.lineTo(-len / 2, beam / 2); sh.quadraticCurveTo(-len / 2 - 3, 0, -len / 2, -beam / 2);
    const addB0 = (w, h, d, m, x, y, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = true; b.receiveShadow = true; g.add(b); return b; };
    const ext = (d, y0, m) => { const q = new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: false }); q.rotateX(-Math.PI / 2); q.translate(0, y0, 0); const me = new THREE.Mesh(q, m); me.castShadow = true; me.receiveShadow = true; g.add(me); return me; };
    // pass 38: riveted hull plating with strakes, butts, rivet rows and rust weeping from the scuppers
    const hullTex = (col) => canvasTex('hullplate' + col, 256, 256, (c, W, Hh) => { c.fillStyle = col; c.fillRect(0, 0, W, Hh); for (let y = 0; y < Hh; y += 32) { c.fillStyle = 'rgba(255,255,255,0.16)'; c.fillRect(0, y, W, 2); c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(0, y + 2, W, 1); const off = (y / 32) % 2 ? 0 : 96; for (let x = off; x < W; x += 192) { c.fillStyle = 'rgba(0,0,0,0.22)'; c.fillRect(x, y, 1, 32); c.fillStyle = 'rgba(255,255,255,0.05)'; c.fillRect(x + 1, y, 1, 32); } c.fillStyle = 'rgba(255,255,255,0.15)'; for (let x = 2; x < W; x += 6) c.fillRect(x, y + 5, 1, 1); }
      for (let i = 0; i < 9; i++) { const x = Math.random() * W, len = 40 + Math.random() * 120; const gr = c.createLinearGradient(0, 0, 0, len); gr.addColorStop(0, 'rgba(130,64,30,0.35)'); gr.addColorStop(1, 'rgba(130,64,30,0)'); c.fillStyle = gr; c.fillRect(x, 0, 2 + Math.random() * 3, len); } }, [0.125, 0.125]);
    { const ht = hullTex(new THREE.Color(L[0]).getStyle()); ext(hullH + 3, -3, M({ map: ht, bumpMap: ht, bumpScale: 0.6, roughness: 0.55 })); }
    ext(1.6, -3.2, M({ color: 0x8a2a20, roughness: 0.8 })).scale.set(1.002, 1, 1.004); // boot topping
    ext(0.5, deckY - 0.85, M({ color: 0xe8e0d0 })).scale.set(1.003, 1, 1.006); // sheer strake
    for (const sz of [-1, 1]) { addB0(len - len * 0.16, 1.1, 0.1, M({ color: L[0], roughness: 0.55 }), -len * 0.08, deckY + 0.55, sz * (beam / 2 - 0.05)).castShadow = false; addB0(len - len * 0.16, 1.1, 0.12, mat('bulwarkin', () => M({ color: 0xe8e2d4 })), -len * 0.08, deckY + 0.55, sz * (beam / 2 - 0.16)).castShadow = false; } // bulwarks, cream inside
    const deckG = new THREE.ShapeGeometry(sh); deckG.rotateX(-Math.PI / 2); const dt = deckTex(); dt.repeat.set(len / 16, beam / 16); const deck = new THREE.Mesh(deckG, weatherRain ? M({ map: dt, color: 0x9a9088, roughness: 0.34, metalness: 0.12 }) : M({ map: dt })); deck.position.y = deckY + 0.02; deck.receiveShadow = true; g.add(deck);
    // portholes along both sides, two rows
    const ph = new THREE.InstancedMesh(geo('porthole', () => new THREE.CircleGeometry(0.22, 12)), glow('porthole', 0x1a2026, 0xffc070, 1.4), 400); let pc = 0; const dm = new THREE.Object3D();
    for (const row of [deckY - 2.0, deckY - 3.6]) for (let x = -len / 2 + 6; x < len / 2 - len * 0.18; x += 2.2) for (const sz of [-1, 1]) { if (pc >= 400) break; dm.position.set(x, row, sz * (beam / 2 + 0.03)); dm.rotation.set(0, sz < 0 ? Math.PI : 0, 0); dm.updateMatrix(); ph.setMatrixAt(pc++, dm.matrix); }
    ph.count = pc; g.add(ph);
    // anchors at the bow
    for (const sz of [-1, 1]) { const a = new THREE.Mesh(geo('anchor', () => new THREE.BoxGeometry(1.8, 2.2, 0.25)), mat('iron', () => M({ color: 0x1e1e1e, metalness: 0.5, roughness: 0.5 }))); a.position.set(len / 2 - len * 0.1, deckY - 1.6, sz * (beam / 2 - 0.4)); a.rotation.y = sz * 0.35; g.add(a); const hp = new THREE.Mesh(geo('hawse', () => new THREE.CircleGeometry(0.45, 14)), mat('hawsem', () => M({ color: 0x0e0e0e }))); hp.position.set(len / 2 - len * 0.1 + 0.6, deckY - 0.6, sz * (beam / 2 - 0.25)); hp.rotation.y = sz < 0 ? Math.PI + 0.35 : -0.35; g.add(hp); const rs = new THREE.Mesh(geo('hawserust', () => new THREE.PlaneGeometry(0.5, 2.6)), mat('hawserustm', () => M({ transparent: true, depthWrite: false, map: canvasTex('rustst', 16, 64, (c, W, Hh) => { const gr = c.createLinearGradient(0, 0, 0, Hh); gr.addColorStop(0, 'rgba(140,64,28,0.7)'); gr.addColorStop(1, 'rgba(140,64,28,0)'); c.fillStyle = gr; c.fillRect(3, 0, W - 6, Hh); }) }))); rs.position.set(len / 2 - len * 0.1 + 0.6, deckY - 2.1, sz * (beam / 2 - 0.22)); rs.rotation.y = hp.rotation.y; g.add(rs); }
    const wh = M({ color: 0xf0ece0 }); const teak = M({ map: woodTex('#8a6238', 'teak') });
    const addB = (w, h, d, m, x, y, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = true; b.receiveShadow = true; g.add(b); return b; };
    const houses = opts.houses || [[-len * 0.05, len * 0.36, beam * 0.55], [-len * 0.38, len * 0.12, beam * 0.45], [len * 0.3, len * 0.08, beam * 0.4]];
    const winM = glow('shipwin', 0x1a2028, 0xffc070, 1.5);
    houses.forEach(([hx, hl, hw], hi) => {
      addB(hl, 2.6, hw, teak, hx, deckY + 1.3, 0);
      for (let i = 0; i < Math.floor(hl / 2.2); i++) addB(0.9, 0.75, hw + 0.04, winM, hx - hl / 2 + 1.2 + i * 2.2, deckY + 1.65, 0);
      for (let i = 0; i < Math.floor(hl / 2.2); i++) for (const sz of [-1, 1]) addB(0.08, 2.4, 0.06, wh, hx - hl / 2 + 0.1 + i * 2.2, deckY + 1.3, sz * (hw / 2 + 0.04));
      addB(hl + 0.6, 0.15, hw + 0.6, wh, hx, deckY + 2.65, 0);
      if (hi === 0) { for (let k = 0; k < 2; k++) { addB(3, 0.7, 2, M({ color: 0x9ab0b8, roughness: 0.1, metalness: 0.4 }), hx - hl * 0.25 + k * hl * 0.5, deckY + 3.05, 0); addB(3.2, 0.12, 2.2, teak, hx - hl * 0.25 + k * hl * 0.5, deckY + 3.45, 0); } } // saloon skylights
    });
    // navigation bridge with wheelhouse and wings
    const bx = -len * 0.05 + len * 0.18 + 2;
    addB(3, 0.25, beam + 2.4, teak, bx, deckY + 5.2, 0); addB(2.6, 2.1, 3.2, teak, bx, deckY + 6.4, 0); addB(2.65, 0.6, 3.25, winM, bx, deckY + 6.9, 0); addB(3, 0.15, 3.6, wh, bx, deckY + 7.5, 0);
    for (const sz of [-1, 1]) { addB(0.18, 2.5, 0.18, wh, bx, deckY + 3.9, sz * (beam / 2 - 0.5)); addB(3, 0.9, 0.06, M({ color: 0xe8e2d8 }), bx, deckY + 5.75, sz * (beam / 2 + 1.15)); }
    // funnels
    const funnelTops = []; const nf = opts.funnels || 2, fr = opts.fr || 1, fhs = opts.fh || 1; for (let i = 0; i < nf; i++) { const c0 = g.children.length; const fx = -len * 0.05 + (i - (nf - 1) / 2) * len * (nf >= 3 ? 0.13 : 0.16); funnelTops.push(new THREE.Vector3(fx + 0.35, deckY + 12.3, 0)); const f = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.5, 9, 20), M({ color: L[1] })); f.position.set(fx, deckY + 2.8 + 4.5, 0); f.rotation.z = 0.06; f.castShadow = true; g.add(f); const ft = new THREE.Mesh(new THREE.CylinderGeometry(1.42, 1.42, 2, 20), M({ color: L[2] })); ft.position.set(fx + 0.27, deckY + 2.8 + 8.2, 0); ft.rotation.z = 0.06; g.add(ft); const rim = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.08, 6, 20).rotateX(Math.PI / 2), M({ color: 0x1a1a1a })); rim.position.set(fx + 0.3, deckY + 2.8 + 9.2, 0); g.add(rim);
      // pass 58: funnel hoops, soot at the top, guy wires to the deck, a steam pipe with its brass whistle on the fore funnel
      for (const hy of [4.2, 6.4]) { const hp = new THREE.Mesh(geo('fhoop', () => new THREE.TorusGeometry(1.47, 0.05, 5, 22).rotateX(Math.PI / 2)), mat('fhoopm', () => M({ color: 0x1a1a1a, metalness: 0.4 }))); hp.position.set(fx + 0.06 + hy * 0.03, deckY + 2.8 + hy, 0); g.add(hp); }
      { const soot = new THREE.Mesh(geo('fsoot', () => new THREE.CylinderGeometry(1.425, 1.425, 0.8, 20, 1, true)), mat('fsootm', () => M({ transparent: true, depthWrite: false, map: canvasTex('soot', 8, 32, (c, W, Hh) => { const gr = c.createLinearGradient(0, 0, 0, Hh); gr.addColorStop(0, 'rgba(10,10,10,0.9)'); gr.addColorStop(1, 'rgba(10,10,10,0)'); c.fillStyle = gr; c.fillRect(0, 0, W, Hh); }) }))); soot.position.set(fx + 0.32, deckY + 2.8 + 8.85, 0); soot.rotation.z = 0.06; g.add(soot); }
      { const gl = []; for (const [gx, gz] of [[-4, -beam / 2 + 1], [-4, beam / 2 - 1], [4, -beam / 2 + 1], [4, beam / 2 - 1]]) gl.push(fx + 0.25, deckY + 10, 0, fx + gx, deckY + 0.2, gz); const lgg = new THREE.BufferGeometry(); lgg.setAttribute('position', new THREE.Float32BufferAttribute(gl, 3)); g.add(new THREE.LineSegments(lgg, new THREE.LineBasicMaterial({ color: 0x2a2018 }))); }
      if (i === 0) { const pipe = new THREE.Mesh(geo('steampipe', () => new THREE.CylinderGeometry(0.12, 0.12, 9.6, 8)), mat('fhoopm', () => M({ color: 0x1a1a1a, metalness: 0.4 }))); pipe.position.set(fx + 1.75, deckY + 2.8 + 4.8, 0); pipe.rotation.z = 0.06; g.add(pipe); const wh = new THREE.Mesh(geo('whistle', () => lathe([[0.001, 0], [0.14, 0], [0.14, 0.5], [0.18, 0.55], [0.001, 0.6]])), mat('brass', () => M({ color: 0xc8a050, metalness: 0.8, roughness: 0.35 }))); wh.position.set(fx + 2.05, deckY + 2.8 + 9.6, 0); g.add(wh); g.userData.whistle = wh; }
      if (fr !== 1 || fhs !== 1) { const by = deckY + 2.8; for (let k = c0; k < g.children.length; k++) { const o = g.children[k]; o.position.x = fx + (o.position.x - fx) * fr; o.position.z *= fr; o.position.y = by + (o.position.y - by) * fhs; o.scale.x *= fr; o.scale.z *= fr; o.scale.y *= fhs; } const ft2 = funnelTops[funnelTops.length - 1]; ft2.x = fx + (ft2.x - fx) * fr; ft2.y = by + (ft2.y - by) * fhs; } }
    // masts, yards and rigging: placed by count so they clear the bridge and funnels; square yards with furled sails where the profile has them
    const nm = opts.masts || 3, mH = opts.mastH || 24, lines = [], rigY = deckY + mH - 2;
    const MP = { 1: [0.38], 2: [0.36, -0.3], 3: [0.38, -0.25, -0.41], 4: [0.4, 0.27, -0.25, -0.41] }[Math.min(4, nm)] || [0.38];
    const yardsArr = opts.yards || MP.map(() => 0), mastM = M({ color: 0x6a5238 }), sailM = mat('furled', () => M({ color: 0xe8e0cc, roughness: 1 }));
    const mxs = MP.map(f => f * len);
    mxs.forEach((mx, i) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.3, mH, 8), mastM); m.position.set(mx, deckY + mH / 2, 0); m.rotation.z = 0.06; m.castShadow = true; g.add(m);
      const ny = yardsArr[i] || 0;
      if (ny === 0) addB(0.16, 0.16, beam * 0.55, M({ color: 0x5a4632 }), mx + 0.7, deckY + mH * 0.68, 0); // gaff boom crosstree
      for (let k = 0; k < ny; k++) { const yy = deckY + mH * (0.42 + k * 0.17), yl = beam * (1.05 - k * 0.2), xx = mx + 0.06 * (yy - deckY); addB(0.18, 0.18, yl, M({ color: 0x4a3a28 }), xx, yy, 0); const sl = new THREE.Mesh(geo('furl' + Math.round(yl), () => new THREE.CylinderGeometry(0.28, 0.28, yl * 0.92, 8).rotateX(Math.PI / 2)), sailM); sl.position.set(xx + 0.05, yy - 0.3, 0); sl.scale.set(1, 0.7, 1); g.add(sl); for (const sz of [-1, 1]) lines.push(xx, yy, sz * yl / 2, mx - 2, deckY + 1.1, sz * (beam / 2 - 0.3)); }
      for (const sz of [-1, 1]) for (let k = -1; k <= 1; k++) lines.push(mx + 0.06 * (mH - 2), rigY - 2, 0, mx + k * 1.4, deckY + 1.1, sz * (beam / 2 - 0.2));
      if (i < mxs.length - 1) lines.push(mx + 0.06 * (mH - 2), rigY - 2, 0, mxs[i + 1] + 0.4, deckY + 4, 0);
    });
    const foreX = mxs[0];
    // clipper bow: a long bowsprit and jib-boom with its stays down to the cutwater
    const bowTip = opts.bow === 'clipper' ? len / 2 + 9 : len / 2;
    if (opts.bow === 'clipper') { const bs = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.26, 11, 8), mastM); bs.rotation.z = -Math.PI / 2 + 0.22; bs.position.set(len / 2 + 3.5, deckY + 1.6, 0); g.add(bs); const fig = new THREE.Mesh(geo('cutwater', () => new THREE.ConeGeometry(0.6, 3.2, 4).rotateZ(-Math.PI / 2 - 0.5)), M({ color: L[0], roughness: 0.55 })); fig.position.set(len / 2 + 0.8, deckY - 1.0, 0); g.add(fig); lines.push(bowTip, deckY + 3.3, 0, len / 2 + 0.5, deckY - 2.2, 0); }
    lines.push(foreX + 0.06 * (mH - 2), rigY - 2, 0, bowTip, deckY + (opts.bow === 'clipper' ? 3.3 : 1), 0);
    // pass 71: gilt scrollwork on the clipper bows, a row of stern windows under the counter of the older ships, and the rudder head above the water
    { const gilt = mat('gilt', () => M({ color: 0xc8a050, metalness: 0.8, roughness: 0.35 }));
      if (opts.bow === 'clipper') for (const sz of [-1, 1]) { const tb = new THREE.Mesh(geo('trailboard', () => new THREE.TorusGeometry(2.2, 0.08, 4, 12, Math.PI * 0.6)), gilt); tb.position.set(len / 2 - 2.2, deckY - 1.4, sz * (beam * 0.16 + 0.05)); tb.rotation.y = sz < 0 ? Math.PI : 0; g.add(tb); const sc = new THREE.Mesh(geo('scroll', () => new THREE.TorusGeometry(0.35, 0.07, 4, 10)), gilt); sc.position.set(len / 2 - 3.8, deckY - 1.2, sz * (beam * 0.22 + 0.05)); sc.rotation.y = sz < 0 ? Math.PI : 0; g.add(sc); }
      if (opts.bow === 'clipper') for (let k = 0; k < 5; k++) { const sw = new THREE.Mesh(geo('sternwin', () => new THREE.PlaneGeometry(0.7, 0.9)), glow('shipwin', 0x1a2028, 0xffc070, 1.5)); const a = (k - 2) / 2 * 0.9; sw.position.set(-len / 2 - 2.4 * Math.cos(a) - 0.05, deckY - 1.3, Math.sin(a) * beam * 0.32); sw.rotation.y = -Math.PI / 2 - a; g.add(sw); const fr2 = new THREE.Mesh(geo('sternwinf', () => new THREE.PlaneGeometry(0.86, 1.06)), gilt); fr2.position.copy(sw.position).add(new THREE.Vector3(0.02, 0, 0)); fr2.rotation.copy(sw.rotation); fr2.position.x += 0.01; g.add(fr2); }
      const rud = new THREE.Mesh(geo('rudder', () => new THREE.BoxGeometry(2.2, 3.2, 0.35)), M({ color: 0x1a1a1a, roughness: 0.6 })); rud.position.set(-len / 2 - (opts.bow === 'clipper' ? 2.6 : 1.4), -2.0, 0); g.add(rud); }
    // pass 20: navigation lamps: white masthead light on the foremast, red to port and green to starboard on the bridge wings
    { const navs = [[foreX + 0.35 + 0.06 * mH * 0.6, deckY + mH * 0.62, 0, 0xfff4e0, 'navw'], [bx, deckY + 6.1, -(beam / 2 + 1.25), 0xff3020, 'navr'], [bx, deckY + 6.1, beam / 2 + 1.25, 0x30ff60, 'navg']];
      navs.forEach(([nx, ny, nz, c, k]) => { const l = new THREE.Mesh(geo('navlamp', () => new THREE.BoxGeometry(0.35, 0.4, 0.3)), glow(k, c, c, 2.4)); l.position.set(nx, ny, nz); g.add(l); const h = new THREE.Sprite(nightMat(k + 'h', c, 0.9, true)); h.position.set(nx, ny, nz); h.scale.setScalar(2.2); g.add(h); }); }
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lines, 3)); g.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0x2a2018 })));
    // rails and stanchions
    const rm = M({ color: 0x7a5a38 }); for (const sgn of [-1, 1]) addB(len * 0.78, 0.09, 0.12, rm, -len * 0.05, deckY + 1.15, sgn * (beam / 2 - 0.15));
    // lifeboats in davits on the house roof
    for (let i = 0; i < 4; i++) for (const sgn of [-1, 1]) { const lb = new THREE.Mesh(geo('lifeboat', () => new THREE.CapsuleGeometry(0.75, 4, 4, 10).rotateZ(Math.PI / 2)), wh); lb.scale.set(0.8, 0.62, 0.8); lb.position.set(-len * 0.2 + i * 6, deckY + 3.4, sgn * (beam * 0.2)); lb.castShadow = true; g.add(lb); const lx = -len * 0.2 + i * 6, lz = sgn * (beam * 0.2);
      // pass 59: grey canvas covers laced over the boats, gunwale strakes, curved davits with blocks and falls
      { const cov = new THREE.Mesh(geo('lbcover', () => new THREE.CylinderGeometry(0.62, 0.62, 3.8, 12, 1, true, -Math.PI / 2, Math.PI).rotateZ(Math.PI / 2)), mat('lbcoverm', () => M({ color: 0x8a8a82, roughness: 1, side: THREE.DoubleSide, map: canvasTex('lace2', 64, 16, (c, W, Hh) => { c.fillStyle = '#ffffff'; c.fillRect(0, 0, W, Hh); c.strokeStyle = 'rgba(40,30,20,0.6)'; c.lineWidth = 1; for (let x = 0; x < W; x += 6) { c.beginPath(); c.moveTo(x, Hh); c.lineTo(x + 3, Hh - 4); c.stroke(); } }) }))); cov.position.set(lx, deckY + 3.62, lz); cov.scale.set(1, 0.55, 1); g.add(cov);
        const strake = new THREE.Mesh(geo('lbstrake', () => new THREE.TorusGeometry(1, 0.03, 4, 24)), mat('lbstrakem', () => M({ color: 0x6a5238 }))); strake.position.set(lx, deckY + 3.5, lz); strake.rotation.x = Math.PI / 2; strake.scale.set(2.35, 0.62, 1); g.add(strake);
        for (const dxx of [-1.8, 1.8]) { const dv = new THREE.Mesh(geo('davit', () => new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, -1.2, 0), new THREE.Vector3(0, 1.6, 0), new THREE.Vector3(0, 1.6, 0.9)), 10, 0.07, 6, false)), mat('davitm', () => M({ color: 0xe8e2d4, metalness: 0.3 }))); dv.position.set(lx + dxx, deckY + 2.8, lz - sgn * 0.6); dv.rotation.y = sgn < 0 ? Math.PI : 0; g.add(dv); const blk = new THREE.Mesh(geo('davblock', () => new THREE.BoxGeometry(0.12, 0.2, 0.1)), mat('lbstrakem', () => M({ color: 0x6a5238 }))); blk.position.set(lx + dxx, deckY + 4.2, lz + sgn * 0.3); g.add(blk); const fall = new THREE.Mesh(geo('davfall', () => new THREE.CylinderGeometry(0.015, 0.015, 0.75, 4)), mat('hawser', () => M({ color: 0x8a7650, roughness: 1 }))); fall.position.set(lx + dxx, deckY + 3.8, lz + sgn * 0.3); g.add(fall); } } }
    // cowl ventilators
    cowl(g, len * 0.15, deckY, -beam * 0.3, 0); cowl(g, len * 0.15 + 2.2, deckY, beam * 0.3, Math.PI); cowl(g, -len * 0.3, deckY, -beam * 0.3, 0.4); cowl(g, -len * 0.3, deckY, beam * 0.3, Math.PI - 0.4);
    // ensign at the stern
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.4, 6, 2), M({ map: canvasTex('ensign' + line, 64, 36, (gg, w, hh) => { gg.fillStyle = line === 'hapag' || line === 'ndl' ? '#f0f0f0' : line === 'cgt' ? '#2a3a8a' : '#b01e1e'; gg.fillRect(0, 0, w, hh); if (line === 'hapag' || line === 'ndl') { gg.fillStyle = '#1a1a1a'; gg.fillRect(0, 0, w, hh / 3); gg.fillStyle = '#c01e1e'; gg.fillRect(0, hh * 2 / 3, w, hh / 3); } else if (line === 'cgt') { gg.fillStyle = '#f0f0f0'; gg.fillRect(w / 3, 0, w / 3, hh); gg.fillStyle = '#c01e1e'; gg.fillRect(w * 2 / 3, 0, w / 3, hh); } else { gg.fillStyle = '#1a2a6a'; gg.fillRect(0, 0, w / 2, hh / 2); gg.strokeStyle = '#f0f0f0'; gg.lineWidth = 3; gg.beginPath(); gg.moveTo(0, 0); gg.lineTo(w / 2, hh / 2); gg.moveTo(w / 2, 0); gg.lineTo(0, hh / 2); gg.stroke(); gg.strokeStyle = '#c01e1e'; gg.lineWidth = 2; gg.stroke(); } }), side: THREE.DoubleSide }));
    flag.position.set(-len / 2 - 1.2, deckY + 4.2, 0); g.add(flag); addB(0.08, 4.5, 0.08, M({ color: 0x5a4632 }), -len / 2 + 0.2, deckY + 2.2, 0);
    tickers.push(t => { flag.rotation.y = Math.sin(t * 2.3) * 0.25; });
    if (opts.name) { const nt = signTex(opts.name.toUpperCase(), '#1a1a1a', '#e8d8a0', 512, 80); for (const sz of [-1, 1]) { const nb = new THREE.Mesh(new THREE.PlaneGeometry(6, 0.95), new THREE.MeshStandardMaterial({ map: nt, roughness: 0.6 })); nb.position.set(len / 2 - len * 0.12, deckY - 1.0, sz * (beam / 2 + 0.06) * 0.92); nb.rotation.y = sz < 0 ? Math.PI : 0; g.add(nb); } const sb = new THREE.Mesh(new THREE.PlaneGeometry(6, 0.95), new THREE.MeshStandardMaterial({ map: nt, roughness: 0.6 })); sb.position.set(-len / 2 - 1.6, deckY - 1.2, 0); sb.rotation.y = -Math.PI / 2; g.add(sb); }
    const buoyM = mat('buoy', () => M({ map: canvasTex('buoyt', 64, 8, (gg, w, h) => { for (let i = 0; i < 8; i++) { gg.fillStyle = i % 2 ? '#f0ece4' : '#c0281a'; gg.fillRect(i * 8, 0, 8, h); } }) }));
    for (let i = 0; i < 6; i++) for (const sz of [-1, 1]) { const b = new THREE.Mesh(geo('lifebuoy', () => new THREE.TorusGeometry(0.36, 0.1, 8, 18)), buoyM); b.position.set(-len * 0.4 + i * len * 0.14, deckY + 0.6, sz * (beam / 2 - 0.24)); g.add(b); }
    g.position.set(x0, 0, z0); if (opts.rotY) g.rotation.y = opts.rotY; scene.add(g);
    return { g, deckY, len, beam, houses, bridgeX: bx, funnelTops, foreX, mastH: mH, bowTip };
  }

  // ---------- pass 14: your cabin ----------
  function buildCabin(spec) {
    reset(); mode = 'cabin'; R = mulberry32(hashStr('cabin'));
    const st = { sky: ['#7a9ec4', '#dfe4e2'], fog: '#2a2018', fogDensity: 0.002 }; addSky(st); scene.fog = null;
    const Lr = 3.4, Wr = 2.6, Hr = 2.4;
    const panel = M({ map: canvasTex('cabinpanel', 128, 128, (g, w, h) => { g.fillStyle = '#efe6d2'; g.fillRect(0, 0, w, h); g.strokeStyle = '#c8b898'; g.lineWidth = 2; g.strokeRect(8, 8, w - 16, h - 16); g.fillStyle = '#6a4a2a'; g.fillRect(0, h - 18, w, 18); }) });
    box(Lr, 0.08, Wr, M({ map: canvasTex('linoleum', 64, 64, (g, w, h) => { for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = (x + y) % 2 ? '#8a3a2a' : '#d8c8a8'; g.fillRect(x * 8, y * 8, 8, 8); } }) }), 0, -0.04, 0, false);
    box(Lr, 0.08, Wr, M({ color: 0xf2ece0 }), 0, Hr, 0, false);
    for (const sz of [-1, 1]) box(Lr, Hr, 0.1, panel, 0, Hr / 2, sz * Wr / 2, false);
    for (const sx of [-1, 1]) box(0.1, Hr, Wr, panel, sx * Lr / 2, Hr / 2, 0, false);
    const mah = mat('mahog', () => M({ map: woodTex('#5a2e14', 'mahog') })), linen = mat('linen', () => M({ color: 0xf6f2ea })), brass = mat('brass', () => M({ color: 0xc8a050, metalness: 0.8, roughness: 0.35 }));
    // two berths, lower made up with a blanket
    box(2.0, 0.5, 0.8, mah, 0.6, 0.25, -0.85, true, true); box(1.9, 0.18, 0.72, linen, 0.6, 0.58, -0.85, false); box(1.3, 0.06, 0.74, M({ color: 0x8a2a2a }), 0.85, 0.7, -0.85, false); box(0.4, 0.15, 0.6, linen, -0.2, 0.72, -0.85, false);
    box(2.0, 0.12, 0.8, mah, 0.6, 1.5, -0.85, true); box(1.9, 0.14, 0.72, linen, 0.6, 1.62, -0.85, false); box(2.0, 0.3, 0.06, mah, 0.6, 1.75, -0.47, false);
    // washstand with basin and jug, mirror, a hook with an ulster, the hand-bag
    box(0.7, 0.85, 0.5, mah, -1.25, 0.43, 0.95, true, true); const basin = new THREE.Mesh(geo('basin', () => new THREE.SphereGeometry(0.2, 14, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2)), M({ color: 0xf6f6f2 })); basin.position.set(-1.25, 0.95, 0.95); scene.add(basin);
    const jug = new THREE.Mesh(geo('jug', () => lathe([[0.001, 0], [0.09, 0], [0.11, 0.12], [0.07, 0.24], [0.08, 0.3], [0.001, 0.3]])), M({ color: 0xf6f6f2 })); jug.position.set(-1.05, 0.86, 1.05); scene.add(jug);
    box(0.5, 0.6, 0.03, mat('saloonmirror2', () => M({ color: 0xa8b4bc, metalness: 0.25, roughness: 0.08, emissive: 0x3a4044 })), -1.25, 1.6, 1.24, false); box(0.56, 0.66, 0.02, brass, -1.25, 1.6, 1.25, false);
    const coat = new THREE.Mesh(geo('ulster', () => lathe([[0.001, 0], [0.22, 0], [0.18, 0.7], [0.12, 1.0], [0.001, 1.0]])), M({ color: 0x4a3a2e })); coat.position.set(1.45, 0.9, 0.9); scene.add(coat);
    const bag = box(0.45, 0.3, 0.22, M({ color: 0x3a2618, roughness: 0.6 }), 0.9, 0.15, 0.9, true); box(0.2, 0.05, 0.03, brass, 0.9, 0.33, 0.9, false);
    // porthole with the sea beyond, a lamp
    const ph = new THREE.Mesh(geo('cabinport', () => new THREE.CircleGeometry(0.22, 16)), M({ color: 0x9ac0d0, emissive: 0x7aa8c0, emissiveIntensity: 0.9 })); ph.position.set(Lr / 2 - 0.06, 1.55, -0.2); ph.rotation.y = -Math.PI / 2; scene.add(ph);
    const ring = new THREE.Mesh(geo('pring', () => new THREE.TorusGeometry(0.24, 0.04, 6, 14)), brass); ring.position.copy(ph.position); ring.rotation.y = -Math.PI / 2; scene.add(ring);
    const lampM = new THREE.Mesh(geo('slamp', () => new THREE.SphereGeometry(0.2, 12, 8)), M({ color: 0xfff0c8, emissive: 0xffd090, emissiveIntensity: 1.6 })); lampM.scale.setScalar(0.6); { /* pass 90: the cabin lamp hangs in brass gimbals and swings with the roll, throwing its light across the cabin */ const gim = new THREE.Group(); gim.position.set(-0.3, Hr - 0.05, 0.3); scene.add(gim); const ring = new THREE.Mesh(geo('gimring', () => new THREE.TorusGeometry(0.16, 0.012, 5, 16)), brass); ring.position.y = -0.3; ring.rotation.x = Math.PI / 2; gim.add(ring); const rod = new THREE.Mesh(geo('gimrod', () => new THREE.CylinderGeometry(0.008, 0.008, 0.3, 4)), brass); rod.position.y = -0.15; gim.add(rod); lampM.position.set(0, -0.32, 0); gim.add(lampM); const chim = new THREE.Mesh(geo('gimchim', () => new THREE.CylinderGeometry(0.05, 0.07, 0.18, 10)), mat('wineglass', () => M({ color: 0xe8f0f4, transparent: true, opacity: 0.45, roughness: 0.05, metalness: 0.3 }))); chim.position.y = -0.18; gim.add(chim); tickers.push(t => { gim.rotation.z = Math.sin(t * 0.7) * 0.12 * (0.3 + seaState * 2); gim.rotation.x = Math.sin(t * 0.43) * 0.05 * (0.3 + seaState * 2); }); }
    const pl = new THREE.PointLight(0xffd8a0, 6, 6, 1.6); pl.position.set(-0.3, Hr - 0.5, 0.3); scene.add(pl); const pl2 = new THREE.PointLight(0xa8c8e0, 2.5, 4, 1.6); pl2.position.set(Lr / 2 - 0.4, 1.5, -0.2); scene.add(pl2);
    box(0.08, 2.0, 0.8, mat('door', () => M({ color: 0x3b2616 })), -Lr / 2 + 0.06, 1.0, -0.3, false);
    // pass 41: berth curtains on a brass rail that sway with the sea, a fiddle-railed shelf of books and the inkstand, a rug, a sun patch from the porthole that moves with the roll, a framed print
    { const rail = new THREE.Mesh(geo('crail', () => new THREE.CylinderGeometry(0.012, 0.012, 2.0, 6).rotateZ(Math.PI / 2)), brass); rail.position.set(0.6, 2.0, -0.42); scene.add(rail);
      const cm2 = mat('curtain', () => M({ color: 0x2a4a3a, roughness: 1, side: THREE.DoubleSide, map: canvasTex('pleat', 64, 8, (c, W, Hh) => { for (let x = 0; x < W; x++) { const v = 0.75 + 0.25 * Math.sin(x * 0.8); c.fillStyle = `rgb(${Math.round(255 * v)},${Math.round(255 * v)},${Math.round(255 * v)})`; c.fillRect(x, 0, 1, Hh); } }, [3, 1]) })), curt = [];
      for (const cx of [-0.15, 1.35]) { const cu = new THREE.Mesh(geo('curtainp', () => new THREE.PlaneGeometry(0.5, 1.4).translate(0, -0.7, 0)), cm2); cu.position.set(cx, 1.98, -0.42); scene.add(cu); curt.push(cu); }
      tickers.push(t => curt.forEach((c, i) => { c.rotation.x = Math.sin(t * 0.7 + i) * 0.06 * (0.3 + seaState * 2); }));
      box(0.9, 0.03, 0.22, mah, -0.9, 1.9, -1.15, false); box(0.9, 0.06, 0.015, brass, -0.9, 1.95, -1.03, false);
      for (let k = 0; k < 7; k++) { const bc = pick(['#5a1a14', '#1a2a4a', '#2a3a1a', '#4a3a1a', '#1a1a1a']); box(0.04 + R() * 0.03, 0.2 + R() * 0.06, 0.15, mat('book' + bc, () => M({ color: bc, roughness: 0.7 })), -1.25 + k * 0.08, 2.03, -1.15, false); }
      const ink = new THREE.Mesh(geo('inkst', () => new THREE.CylinderGeometry(0.035, 0.04, 0.06, 10)), mat('inkglass', () => M({ color: 0x1a1a2a, roughness: 0.1 }))); ink.position.set(-0.6, 1.95, -1.15); scene.add(ink);
      const rugM = mat('cabinrug', () => M({ map: canvasTex('crug', 64, 32, (c, W, Hh) => { c.fillStyle = '#6a1e1a'; c.fillRect(0, 0, W, Hh); c.strokeStyle = '#d8b878'; c.lineWidth = 2; c.strokeRect(3, 3, W - 6, Hh - 6); c.fillStyle = '#1e2a4a'; c.fillRect(14, 10, W - 28, Hh - 20); }) })); const rg = new THREE.Mesh(geo('crugg', () => new THREE.PlaneGeometry(1.4, 0.7)), rugM); rg.rotation.x = -Math.PI / 2; rg.position.set(0.1, 0.005, 0.25); scene.add(rg);
      const sunM = mat('sunpatch', () => new THREE.MeshBasicMaterial({ map: radialTex('radp', 0.4), color: 0xfff0c8, transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending })); const sp = new THREE.Mesh(geo('sunp', () => new THREE.CircleGeometry(0.35, 20)), sunM); sp.rotation.x = -Math.PI / 2; sp.position.set(0.9, 0.01, -0.1); scene.add(sp); tickers.push(t => { sp.position.x = 0.9 + Math.sin(t * 0.6) * 0.25 * (0.3 + seaState * 2); sp.position.z = -0.1 + Math.sin(t * 0.43) * 0.12; sp.material.opacity = timeHour > 7 && timeHour < 17 ? 0.35 : 0; });
      box(0.5, 0.36, 0.03, mat('shipprint', () => M({ map: canvasTex('shipprint', 64, 48, (c, W, Hh) => { c.fillStyle = '#e8dcc0'; c.fillRect(0, 0, W, Hh); c.fillStyle = '#5a7a8a'; c.fillRect(4, 30, W - 8, 14); c.fillStyle = '#1a1a1a'; c.fillRect(14, 24, 36, 7); c.fillStyle = '#e8e0d0'; c.fillRect(22, 19, 18, 5); c.fillStyle = '#8a3a1e'; c.fillRect(30, 10, 5, 9); c.strokeStyle = '#3a2a1a'; c.lineWidth = 3; c.strokeRect(0, 0, W, Hh); }) })), 0.3, 1.55, 1.24, false).rotation.y = Math.PI; }
    venues.push({ key: 'deckdoor', label: 'Door: back out on deck', x: -Lr / 2 + 0.5, z: -0.3, r: 1.0 }); venueMarker(-Lr / 2 + 0.25, 2.1, -0.3);
    venues.push({ key: 'rest', label: 'Your berth: lie down and rest', x: 0.6, z: -0.2, r: 0.9 });
    bounds = { x0: -Lr / 2 + 0.35, x1: Lr / 2 - 0.35, z0: -Wr / 2 + 0.35, z1: Wr / 2 - 0.35 };
    P.x = -0.9; P.z = 0.5; P.y = 1.55; yaw = -Math.PI / 2 - 0.45; pitch = -0.12;
    hemi.intensity = 0.45; sun.intensity = 0; scene.userData.st = st; seaState = spec.sea || 0.25; running = true;
  }
  // ---------- SALOON (below decks) ----------
  // pass 25: interiors of the telegraph office and the steamship booking hall
  function buildOffice(spec) {
    reset(); mode = 'office'; officeKind = spec.kind; R = mulberry32(hashStr('office' + spec.kind + spec.node));
    const st = Object.assign({}, STY[spec.style] || STY.english); addSky({ sky: ['#7a9ec4', '#dfe4e2'], fog: '#2a2018', fogDensity: 0.002 }); scene.fog = null;
    const L = 16, W = 10, H = 4.6, tele = spec.kind === 'telegraph';
    const warm = ['egypt', 'aden', 'colonial', 'straits', 'hongkong', 'levant'].includes(st.fam);
    const wallM = M({ map: canvasTex('offwall' + (warm ? 'w' : 'c'), 128, 128, (g, w, h) => { g.fillStyle = warm ? '#e8dcc0' : '#9a8a6a'; g.fillRect(0, 0, w, h); g.fillStyle = warm ? '#c8b896' : '#5a4630'; g.fillRect(0, h * 0.62, w, h * 0.38); g.fillStyle = warm ? '#a89070' : '#2a2016'; g.fillRect(0, h * 0.6, w, 4); noise(g, w, h, 0.08); }, [4, 1]) });
    const floorM = M({ map: canvasTex('offfloor', 128, 128, (g, w, h) => { for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = (x + y) % 2 ? '#d8d0c0' : '#3a3430'; g.fillRect(x * 16, y * 16, 16, 16); } noise(g, w, h, 0.1); }, [6, 4]), roughness: 0.5 });
    box(L, 0.1, W, floorM, 0, -0.05, 0, false); box(L, 0.1, W, M({ color: 0xf0eadc }), 0, H, 0, false);
    for (const sz of [-1, 1]) box(L, H, 0.2, wallM, 0, H / 2, sz * W / 2, false); for (const sx of [-1, 1]) box(0.2, H, W, wallM, sx * L / 2, H / 2, 0, false);
    const wood = mat('offwood', () => M({ map: woodTex('#5a3a20', 'offwood'), roughness: 0.55 })), brass = mat('brass', () => M({ color: 0xc8a050, metalness: 0.8, roughness: 0.35 }));
    // tall street windows letting in the day, and the door
    for (const x of [-5, 0, 5]) { box(1.6, 2.6, 0.06, M({ color: 0xe8f0f0, emissive: warm ? 0xf0e0b0 : 0xc8d4dc, emissiveIntensity: 0.9 }), x, 2.2, -W / 2 + 0.12, false); box(1.8, 0.12, 0.2, wood, x, 3.55, -W / 2 + 0.15, false); box(0.08, 2.6, 0.1, wood, x, 2.2, -W / 2 + 0.15, false); box(1.6, 0.08, 0.1, wood, x, 2.2, -W / 2 + 0.15, false); }
    box(1.3, 2.5, 0.1, mat('door', () => M({ color: 0x3b2616 })), -L / 2 + 2.2, 1.25, -W / 2 + 0.12, false);
    // the counter with a brass grille
    const cz = 1.2; box(L - 3, 1.05, 0.7, wood, 0.8, 0.52, cz, true, true); box(L - 2.9, 0.06, 0.8, mat('offtop', () => M({ color: 0x2a1a10, roughness: 0.3 })), 0.8, 1.08, cz, false);
    const wins = [-3.5, 1.5, 5.5]; for (let x = -5.5; x <= 7; x += 0.18) if (!wins.some(wx => Math.abs(x - wx) < 0.5)) box(0.025, 0.9, 0.025, brass, x, 1.55, cz - 0.2, false); box(L - 3, 0.05, 0.05, brass, 0.8, 2.0, cz - 0.2, false);
    for (const wx of wins) { box(1.04, 0.05, 0.05, brass, wx, 1.75, cz - 0.2, false); for (const sx of [-0.52, 0.52]) box(0.05, 0.9, 0.05, brass, wx + sx, 1.55, cz - 0.2, false); box(0.9, 0.16, 0.03, M({ map: canvasTex('wsign' + spec.kind + wx, 64, 12, (g, w, h) => { g.fillStyle = '#1e1a14'; g.fillRect(0, 0, w, h); g.fillStyle = '#e8d8a8'; g.font = 'bold 9px serif'; g.fillText(tele ? ['RECEIVING', 'CABLES', 'PAYMENTS'][wins.indexOf(wx)] : ['TICKETS', 'SAILINGS', 'BAGGAGE'][wins.indexOf(wx)], 6, 9); }) }), wx, 2.12, cz - 0.21, false); }
    const pst = { cloth: ['#2b2b30', '#3a3226', '#1e2230', '#4a4038'], fam: st.fam };
    const clerk = person(1.5, cz + 0.9, { cloth: ['#1e1e22'], fam: 'western' }, { kind: 'man', hat: 'none' }); clerk.g.rotation.y = Math.PI; idlers.push(clerk);
    venues.push({ key: 'officecounter', label: tele ? 'The clerk: write and send a cable' : 'The booking clerk: sailings and tickets', x: 1.5, z: cz - 1.1, r: 1.8, person: true }); venueMarker(1.5, 2.45, cz - 0.6);
    // big wall clock with a swinging pendulum
    { const cg = new THREE.Group(); cg.position.set(-1.5, 3.2, W / 2 - 0.15); const face = new THREE.Mesh(new THREE.CircleGeometry(0.55, 28), mat('clockm', () => M({ color: 0xf2ecd8 }))); face.rotation.y = Math.PI; cg.add(face); const rim = new THREE.Mesh(new THREE.TorusGeometry(0.57, 0.05, 6, 28), brass); rim.rotation.y = Math.PI; cg.add(rim); const cs = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.3, 0.15), wood); cs.position.set(0, -1.05, 0.05); cg.add(cs); const pend = new THREE.Group(); pend.position.set(0, -0.5, -0.05); const rod = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.9, 0.02), brass); rod.position.y = -0.45; pend.add(rod); const bob = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.03, 16).rotateX(Math.PI / 2), brass); bob.position.y = -0.9; pend.add(bob); cg.add(pend);
      for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; const tk = new THREE.Mesh(geo('ctick', () => new THREE.BoxGeometry(0.03, 0.08, 0.01)), mat('lamppost', () => M({ color: 0x22201c }))); tk.position.set(Math.sin(a) * 0.46, Math.cos(a) * 0.46, -0.01); tk.rotation.z = -a; cg.add(tk); }
      const hh = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.28, 0.01).translate(0, 0.14, 0), mat('lamppost', () => M({ color: 0x22201c }))); hh.position.z = -0.02; cg.add(hh); const mh = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.42, 0.01).translate(0, 0.21, 0), hh.material); mh.position.z = -0.025; cg.add(mh);
      scene.add(cg); tickers.push(t => { pend.rotation.z = Math.sin(t * 3.1) * 0.18; const hr = timeHour; hh.rotation.z = (hr % 12) / 12 * Math.PI * 2; mh.rotation.z = (hr % 1) * Math.PI * 2; }); }
    if (tele) {
      // operators' table with sounders and keys along the back wall, wires running up to the insulators
      box(9, 0.08, 1.0, wood, 2.5, 0.8, W / 2 - 1.0, true); for (const lx of [-1.8, 6.8]) box(0.08, 0.8, 0.9, wood, lx, 0.4, W / 2 - 1.0, false);
      for (let i = 0; i < 4; i++) { const x = -1 + i * 2.1; box(0.32, 0.06, 0.2, wood, x, 0.87, W / 2 - 1.1, false); box(0.05, 0.12, 0.05, brass, x, 0.96, W / 2 - 1.1, false); box(0.28, 0.04, 0.03, brass, x, 1.03, W / 2 - 1.1, false); const snd = new THREE.Mesh(geo('sounder', () => new THREE.CylinderGeometry(0.06, 0.06, 0.14, 10)), brass); snd.position.set(x + 0.35, 0.92, W / 2 - 0.9); scene.add(snd); const key = box(0.04, 0.03, 0.18, brass, x - 0.3, 0.88, W / 2 - 1.2, false); tickers.push(t => { key.position.y = 0.88 - (Math.sin(t * 17 + i * 3) > 0.55 ? 0.012 : 0); });
        const op = person(x, W / 2 - 1.9, { cloth: ['#e8e4dc', '#2b2b30'], fam: 'western' }, { kind: 'man', hat: 'none' }); op.g.rotation.y = 0; op.body.position.y = -0.42; if (op.legL) { op.legL.rotation.x = -1.4; op.legR.rotation.x = -1.4; } op.armR.rotation.x = -1.1; op.armL.rotation.x = -0.9; idlers.push(op); box(0.45, 0.45, 0.45, wood, x, 0.25, W / 2 - 2.0, false); }
      for (let i = 0; i < 14; i++) { const x = -2 + i * 0.7; box(0.015, H - 1.2, 0.015, mat('wire', () => M({ color: 0x2a2a2a })), x, 1.0 + (H - 1.2) / 2, W / 2 - 0.12, false); const ins = new THREE.Mesh(geo('insul', () => new THREE.CylinderGeometry(0.04, 0.05, 0.1, 8)), mat('insulm', () => M({ color: 0x5a8a7a, roughness: 0.2 }))); ins.position.set(x, H - 0.2, W / 2 - 0.15); scene.add(ins); }
      // message forms on a standing desk and a chalked tariff by the door
      box(1.6, 0.06, 0.7, wood, -3.2, 1.15, -1.4, true, true); box(0.08, 1.15, 0.08, wood, -3.2, 0.57, -1.4, false); for (let i = 0; i < 6; i++) box(0.21, 0.005, 0.3, M({ color: 0xf6f0e0 }), -3.7 + i * 0.22, 1.19, -1.4 + (i % 2) * 0.05, false);
      box(1.4, 1.1, 0.04, M({ map: canvasTex('tariff', 128, 100, (g, w, h) => { g.fillStyle = '#1e2a22'; g.fillRect(0, 0, w, h); g.fillStyle = '#e8e8e0'; g.font = 'bold 13px serif'; g.fillText('TARIFF', 38, 18); g.font = '10px serif'; ['per word', 'to London', 'to New York', 'urgent: x3'].forEach((t, i) => { g.fillText(t, 10, 38 + i * 15); g.fillRect(84, 34 + i * 15, 30, 1); }); }) }), -L / 2 + 0.12, 2.2, -1.5, false).rotation.y = Math.PI / 2;
    } else {
      // the chalked sailing board, ship posters, piled luggage and a ship model in a glass case
      box(5.2, 2.2, 0.06, M({ map: canvasTex('sailboard', 256, 110, (g, w, h) => { g.fillStyle = '#1a1e1a'; g.fillRect(0, 0, w, h); g.strokeStyle = '#8a6a48'; g.lineWidth = 6; g.strokeRect(0, 0, w, h); g.fillStyle = '#ecece4'; g.font = 'bold 16px serif'; g.fillText('SAILINGS', 90, 22); g.font = '11px serif'; for (let i = 0; i < 6; i++) { g.fillRect(14, 34 + i * 12 + 4, 60 + (i * 37) % 70, 1); g.fillRect(150, 34 + i * 12 + 4, 26 + (i * 13) % 30, 1); g.fillRect(200, 34 + i * 12 + 4, 34, 1); } }) }), 2.5, 2.9, W / 2 - 0.13, false).rotation.y = Math.PI;
      for (const [x, c1, c2] of [[-5, '#1e3a5a', '#c8301e'], [-3.2, '#2a2a2a', '#e8a83a']]) box(1.1, 1.5, 0.03, M({ map: canvasTex('poster' + c1, 64, 90, (g, w, h) => { g.fillStyle = '#efe6cc'; g.fillRect(0, 0, w, h); g.fillStyle = c1; g.fillRect(0, 50, w, 40); g.fillStyle = '#1a1a1a'; g.fillRect(10, 38, 44, 12); g.fillStyle = c2; g.fillRect(24, 22, 8, 16); g.fillRect(36, 24, 7, 14); g.fillStyle = '#ffffff'; g.fillRect(0, 50, w, 2); g.fillStyle = c1; g.font = 'bold 9px serif'; g.fillText('STEAMERS', 8, 12); }) }), x, 2.6, W / 2 - 0.13, false).rotation.y = Math.PI;
      // pass 92: a great wall map of the world with the steamship routes ruled in red
      { const mapT = canvasTex('worldmap', 512, 256, (c, W, Hh) => { c.fillStyle = '#c8d8d0'; c.fillRect(0, 0, W, Hh); c.strokeStyle = 'rgba(80,100,110,0.35)'; c.lineWidth = 1; for (let x = 0; x <= W; x += 32) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, Hh); c.stroke(); } for (let y = 0; y <= Hh; y += 32) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
          const P2 = (lon, lat) => [(lon + 180) / 360 * W, (90 - lat) / 180 * Hh]; const land = [[[-168, 66], [-60, 70], [-55, 50], [-80, 25], [-97, 17], [-80, 8], [-118, 32], [-125, 50], [-168, 60]], [[-80, 10], [-35, -5], [-40, -22], [-68, -55], [-75, -15]], [[-10, 36], [-10, 58], [10, 64], [30, 70], [60, 70], [100, 76], [140, 72], [180, 66], [160, 58], [140, 50], [122, 40], [120, 22], [105, 10], [100, 2], [80, 8], [72, 20], [57, 25], [50, 30], [35, 32], [27, 37], [0, 38]], [[-17, 21], [-15, 10], [10, 4], [12, -18], [20, -35], [35, -25], [40, -15], [51, 11], [43, 12], [32, 31], [10, 37]], [[114, -22], [130, -12], [145, -15], [153, -28], [146, -39], [130, -32], [115, -34]], [[-5, 50], [2, 51], [-3, 58], [-6, 56]], [[130, 33], [140, 35], [142, 43], [136, 37]]];
          c.fillStyle = '#d8c8a0'; c.strokeStyle = '#8a7a5a'; c.lineWidth = 1.5; land.forEach(poly => { c.beginPath(); poly.forEach(([lo, la], i) => { const [x, y] = P2(lo, la); i ? c.lineTo(x, y) : c.moveTo(x, y); }); c.closePath(); c.fill(); c.stroke(); });
          const route = [[-74, 40.7], [-1.4, 50.9], [3, 50], [18, 40.6], [32.3, 31.3], [32.5, 30], [45, 12.8], [79.9, 6.9], [100.3, 5.4], [103.8, 1.3], [114.2, 22.3], [139.6, 35.4], [180, 38]]; c.strokeStyle = '#b01e16'; c.lineWidth = 2.5; c.setLineDash([6, 3]); c.beginPath(); route.forEach(([lo, la], i) => { const [x, y] = P2(lo, la); i ? c.lineTo(x, y) : c.moveTo(x, y); }); c.stroke(); c.beginPath(); [[-180, 38], [-122.4, 37.8], [-87.6, 41.9], [-74, 40.7]].forEach(([lo, la], i) => { const [x, y] = P2(lo, la); i ? c.lineTo(x, y) : c.moveTo(x, y); }); c.stroke(); c.setLineDash([]);
          c.fillStyle = '#1a1a1a'; c.font = 'bold 14px serif'; c.textAlign = 'center'; c.fillText('STEAMSHIP ROUTES OF THE WORLD', W / 2, 18); c.strokeStyle = '#5a3a1a'; c.lineWidth = 8; c.strokeRect(0, 0, W, Hh); });
        const wm2 = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 2.8), M({ map: mapT, roughness: 0.8 })); wm2.position.set(-L / 2 + 0.13, 2.6, 1.0); wm2.rotation.y = Math.PI / 2; scene.add(wm2); }
      for (let i = 0; i < 6; i++) { const tr = box(rr(0.7, 1.0), rr(0.35, 0.55), rr(0.45, 0.6), mat('trunkm', () => M({ map: woodTex('#5a3a22', 'trunk') })), -6.2 + (i % 3) * 0.95, 0.25 + Math.floor(i / 3) * 0.5, 3.6, true); tr.rotation.y = rr(-0.2, 0.2); }
      box(1.6, 0.9, 0.7, wood, -1.5, 0.45, -3.2, true, true); const glass = box(1.5, 0.7, 0.6, M({ color: 0xd8e8f0, transparent: true, opacity: 0.25, roughness: 0.05 }), -1.5, 1.27, -3.2, false); glass.castShadow = false;
      const mdl = new THREE.Group(); const hull = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.14, 0.2), M({ color: 0x1a1a1a })); mdl.add(hull); const sup = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.08, 0.14), M({ color: 0xf0ece0 })); sup.position.y = 0.11; mdl.add(sup); const fn = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.18, 10), M({ color: 0xc8701e })); fn.position.set(0.05, 0.24, 0); mdl.add(fn); for (const mx of [-0.4, 0.4]) { const ms = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.4, 5), wood); ms.position.set(mx, 0.3, 0); mdl.add(ms); } mdl.position.set(-1.5, 1.05, -3.2); scene.add(mdl);
    }
    // benches with waiting passengers, ceiling fans or gasoliers
    for (const bx of [-0.5, 4.5]) { box(2.6, 0.08, 0.5, wood, bx, 0.48, -3.6, true, true); box(2.6, 0.5, 0.06, wood, bx, 0.78, -3.85, false); for (let k = 0; k < 2; k++) if (R() < 0.75) { const p = person(bx - 0.7 + k * 1.4, -3.55, pst); p.g.rotation.y = Math.PI; p.body.position.y = -0.42; if (p.legL) { p.legL.rotation.x = -1.4; p.legR.rotation.x = -1.4; } idlers.push(p); } }
    for (const x of [-4, 3]) { if (warm) { const fan = new THREE.Group(); fan.position.set(x, H - 0.4, 0); for (let k = 0; k < 4; k++) { const bl = new THREE.Mesh(geo('fanbl', () => new THREE.BoxGeometry(1.1, 0.02, 0.18).translate(0.6, 0, 0)), wood); bl.rotation.y = k * Math.PI / 2; fan.add(bl); } scene.add(fan); tickers.push(t => { fan.rotation.y = t * 2.2; }); }
      const gas = new THREE.Mesh(geo('gasol', () => new THREE.SphereGeometry(0.18, 12, 8)), M({ color: 0xfff0c8, emissive: 0xffd090, emissiveIntensity: 1.6 })); gas.position.set(x, H - 1.0, 0); scene.add(gas); box(0.03, 0.6, 0.03, brass, x, H - 0.6, 0, false); const pl = new THREE.PointLight(0xffd8a0, 10, 14, 1.6); pl.position.set(x, H - 1.1, 0); scene.add(pl); }
    // pass 44: office life: pigeonholes of forms behind the counter, a notice board, the clerk writing, a queue at the windows, a messenger boy on his rounds
    { const wood2 = mat('offwood', () => M({ map: woodTex('#5a3a20', 'offwood'), roughness: 0.55 })), paperM = mat('slip', () => M({ color: 0xf2ece0 }));
      const phx = tele ? -4.6 : 5.6; box(2.4, 1.6, 0.35, wood2, phx, 2.1, W / 2 - 0.3, true); for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++) { box(0.34, 0.03, 0.3, wood2, phx - 1.0 + c * 0.4, 1.45 + r * 0.38, W / 2 - 0.45, false); if (R() < 0.7) box(0.26, 0.12 + R() * 0.12, 0.02, paperM, phx - 1.0 + c * 0.4, 1.55 + r * 0.38, W / 2 - 0.5, false); }
      const nb = box(1.6, 1.1, 0.04, mat('cork', () => M({ color: 0x8a6a42, roughness: 1 })), L / 2 - 0.13, 2.0, -2.4, false); nb.rotation.y = -Math.PI / 2; for (let k = 0; k < 7; k++) { const pp = box(0.24 + R() * 0.1, 0.3 + R() * 0.1, 0.01, paperM, L / 2 - 0.16, 1.7 + R() * 0.6, -3.0 + k * 0.2, false); pp.rotation.y = -Math.PI / 2; pp.rotation.x = (R() - 0.5) * 0.2; }
      clerk.armR.rotation.x = -0.9; tickers.push(t => { clerk.armR.rotation.x = -0.9 + Math.sin(t * 7) * 0.08; clerk.armR.rotation.z = Math.sin(t * 2.3) * 0.12; clerk.head.rotation.x = 0.35; });
      const pq = { cloth: ['#2b2b30', '#3a3226', '#1e2230', '#4a4038', '#5a3040'], fam: st.fam };
      for (const [qx, n] of [[-3.5, 2], [5.5, 1]]) for (let k = 0; k < n; k++) { const cu = person(qx + (R() - 0.5) * 0.3, cz - 0.9 - k * 0.85, pq); cu.g.rotation.y = Math.PI; idlers.push(cu); }
      const boy = person(-6, -2, { cloth: ['#1e2a44'], fam: 'western' }, { kind: 'man', hat: 'navycap' }); boy.g.scale.setScalar(0.66); npcs.push(Object.assign(boy, { path: [[-6, -2], [6, -2], [6, -0.2], [-6, -0.2]], seg: 0, t: 0, speed: 1.2, phase: 0 })); }
    hemi.intensity = 0.55; sun.intensity = 0.0;
    venues.push({ key: 'officedoor', label: 'Back to the street', x: -L / 2 + 2.2, z: -W / 2 + 1, r: 1.6 }); venueMarker(-L / 2 + 2.2, 2.7, -W / 2 + 0.7);
    P.x = -L / 2 + 2.2; P.z = -W / 2 + 1.6; P.y = 1.65; yaw = -Math.PI / 2 - 0.45; pitch = -0.05;
    bounds = { x0: -L / 2 + 0.5, x1: L / 2 - 0.5, z0: -W / 2 + 0.5, z1: W / 2 - 0.5 };
    setTime(spec.hour, st); scene.userData.st = st; running = true;
  }
  function buildSaloon(spec) {
    reset(); mode = 'saloon'; R = mulberry32(hashStr('saloon' + (spec.carrier || '')));
    const st = { sky: ['#7a9ec4', '#dfe4e2'], fog: '#2a2018', fogDensity: 0.002 }; addSky(st); scene.fog = null;
    const Lr = 26, Wr = 11, Hr = 3.2;
    const panel = M({ map: canvasTex('saloonpanel', 128, 128, (g, w, h) => { g.fillStyle = '#5a3418'; g.fillRect(0, 0, w, h); g.strokeStyle = '#c8a050'; g.lineWidth = 2; g.strokeRect(10, 14, w - 20, h - 40); g.fillStyle = '#3a200e'; g.fillRect(0, h - 22, w, 22); g.fillStyle = 'rgba(255,220,160,0.08)'; g.fillRect(14, 18, w - 28, h - 48); }) }); panel.map.repeat.set(Lr / 2.4, 1);
    const carpet = M({ map: canvasTex('carpet', 64, 64, (g, w, h) => { g.fillStyle = '#6a1a1e'; g.fillRect(0, 0, w, h); g.strokeStyle = '#c8a050'; g.lineWidth = 1.5; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(16 + (i % 2) * 32, 16 + Math.floor(i / 2) * 32, 9, 0, 7); g.stroke(); } }) }); carpet.map.repeat.set(Lr / 2, Wr / 2);
    box(Lr, 0.1, Wr, carpet, 0, -0.05, 0, false);
    box(Lr, 0.1, Wr, M({ color: 0xf0e8d8 }), 0, Hr, 0, false);
    for (const sz of [-1, 1]) box(Lr, Hr, 0.2, panel, 0, Hr / 2, sz * Wr / 2, false);
    for (const sx of [-1, 1]) box(0.2, Hr, Wr, panel, sx * Lr / 2, Hr / 2, 0, false);
    // beams, skylight well with glowing glass
    for (let x = -Lr / 2 + 2; x < Lr / 2; x += 2.6) box(0.25, 0.25, Wr, trimMat('#e8e0cc'), x, Hr - 0.15, 0, false);
    box(8, 0.12, 3.6, M({ color: 0xd8e8f0, emissive: 0xc8dce8, emissiveIntensity: 0.9 }), 0, Hr - 0.05, 0, false);
    // portholes letting in sea light
    for (let x = -Lr / 2 + 2; x < Lr / 2 - 1; x += 2.6) for (const sz of [-1, 1]) { const p = new THREE.Mesh(geo('porthole', () => new THREE.CircleGeometry(0.22, 12)), M({ color: 0x9ac0d0, emissive: 0x7aa8c0, emissiveIntensity: 0.8 })); p.position.set(x + 1.3, 1.9, sz * (Wr / 2 - 0.11)); p.rotation.y = sz < 0 ? 0 : Math.PI; scene.add(p); const ring = new THREE.Mesh(geo('pring', () => new THREE.TorusGeometry(0.24, 0.04, 6, 14)), mat('brass', () => M({ color: 0xc8a050, metalness: 0.8, roughness: 0.35 }))); ring.position.copy(p.position); ring.rotation.copy(p.rotation); scene.add(ring); }
    // long tables with chairs and diners
    const cloth = mat('cloth', () => M({ color: 0xf6f2ea })), chairM = mat('swivel', () => M({ color: 0x6a1a1e })), brass = mat('brass', () => M({ color: 0xc8a050, metalness: 0.8, roughness: 0.35 }));
    const pst = { cloth: ['#2b2b30', '#3a3226', '#5a3040', '#304060', '#4a2a2a', '#2a4a3a'], hat: 'none', fam: 'deck' };
    for (const tz of [-2.6, 2.6]) {
      box(18, 0.08, 1.4, cloth, 0, 0.78, tz, true, true); box(18, 0.4, 1.42, cloth, 0, 0.58, tz, false);
      for (let x = -8; x <= 8; x += 1.6) for (const side of [-1, 1]) {
        const cz = tz + side * 1.05; box(0.45, 0.45, 0.45, chairM, x, 0.3, cz, true); box(0.45, 0.6, 0.08, chairM, x, 0.75, cz + side * 0.22, true);
        box(0.22, 0.02, 0.22, M({ color: 0xffffff }), x, 0.83, tz + side * 0.42, false);
        if (R() < 0.55) { const p = person(x, cz, pst, { kind: R() < 0.5 ? 'man' : 'woman', hat: 'none' }); p.g.rotation.y = side < 0 ? 0 : Math.PI; p.body.position.y = -0.45; if (p.legL) { p.legL.rotation.x = -1.4; p.legR.rotation.x = -1.4; } p.armL.rotation.x = -0.9; p.armR.rotation.x = -0.9; idlers.push(p); }
      }
      for (let x = -6; x <= 6; x += 4) { const c = new THREE.Mesh(geo('candel', () => new THREE.CylinderGeometry(0.05, 0.12, 0.45, 8)), brass); c.position.set(x, 1.05, tz); scene.add(c); }
    }
    // swinging lamps
    for (let x = -9; x <= 9; x += 6) for (const tz of [-2.6, 2.6]) { const l = new THREE.Mesh(geo('slamp', () => new THREE.SphereGeometry(0.2, 12, 8)), M({ color: 0xfff0c8, emissive: 0xffd090, emissiveIntensity: 1.8 })); l.position.set(x, Hr - 0.7, tz); scene.add(l); const rod = box(0.03, 0.5, 0.03, brass, x, Hr - 0.35, tz, false); tickers.push(t => { const a = Math.sin(t * 0.7) * 0.06; l.position.z = tz + Math.sin(a) * 0.5; }); }
    for (const [x, z] of [[-6, 0], [6, 0]]) { const pl = new THREE.PointLight(0xffd8a0, 14, 18, 1.6); pl.position.set(x, Hr - 0.6, z); scene.add(pl); }
    hemi.intensity = 0.5; sun.intensity = 0.0;
    // pass 40: saloon dressing: mirrors between the portholes, flowers and glassware on the tables, a sideboard with silver, an upright piano, stewards waiting at table
    { const gilt = mat('gilt', () => M({ color: 0xc8a050, metalness: 0.8, roughness: 0.35 })), mirror = mat('saloonmirror2', () => M({ color: 0xa8b4bc, metalness: 0.25, roughness: 0.08, emissive: 0x3a4044 })), glassM = mat('wineglass', () => M({ color: 0xe8f0f4, transparent: true, opacity: 0.45, roughness: 0.05, metalness: 0.3 })), mahog = mat('mahog', () => M({ map: woodTex('#4a2410', 'mahog'), roughness: 0.45 }));
      for (let x = -Lr / 2 + 3.3; x < Lr / 2 - 1; x += 5.2) for (const sz of [-1, 1]) { box(1.0, 1.3, 0.03, mirror, x, 1.7, sz * (Wr / 2 - 0.12), false); box(1.12, 0.06, 0.05, gilt, x, 2.38, sz * (Wr / 2 - 0.12), false); box(1.12, 0.06, 0.05, gilt, x, 1.02, sz * (Wr / 2 - 0.12), false); }
      for (const tz of [-2.6, 2.6]) { for (let x = -7; x <= 7; x += 3.5) { const vase = new THREE.Mesh(geo('vase', () => new THREE.CylinderGeometry(0.05, 0.08, 0.22, 10)), glassM); vase.position.set(x, 0.93, tz); scene.add(vase); for (let k = 0; k < 5; k++) { const fl = new THREE.Mesh(geo('flower', () => new THREE.SphereGeometry(0.045, 6, 5)), mat('flower' + k % 3, () => M({ color: [0xc82a3a, 0xf0e8e0, 0xe8b830][k % 3] }))); fl.position.set(x + Math.cos(k * 1.3) * 0.06, 1.1 + (k % 2) * 0.04, tz + Math.sin(k * 1.3) * 0.06); scene.add(fl); } }
        for (let x = -8; x <= 8; x += 1.6) for (const side of [-1, 1]) { const gl = new THREE.Mesh(geo('glass', () => new THREE.CylinderGeometry(0.03, 0.012, 0.09, 8).translate(0, 0.08, 0)), glassM); gl.position.set(x + 0.15, 0.82, tz + side * 0.42); scene.add(gl); for (const kx of [-0.15, 0.15]) box(0.015, 0.005, 0.16, mat('silver', () => M({ color: 0xd8d8dc, metalness: 0.9, roughness: 0.2 })), x + kx, 0.825, tz + side * 0.42, false); } }
      box(3.2, 1.0, 0.6, mahog, 0, 0.5, Wr / 2 - 0.45, true, true); for (let k = 0; k < 4; k++) { const urn = new THREE.Mesh(geo('urn', () => new THREE.SphereGeometry(0.12, 10, 8)), mat('silver', () => M({ color: 0xd8d8dc, metalness: 0.9, roughness: 0.2 }))); urn.position.set(-1.1 + k * 0.75, 1.12, Wr / 2 - 0.45); urn.scale.y = 1.2; scene.add(urn); }
      const px = Lr / 2 - 1.0; box(0.7, 1.35, 1.6, mahog, px, 0.68, -3.4, true, true); box(0.4, 0.05, 1.5, mat('keys', () => M({ map: canvasTex('pianokeys', 64, 8, (c, W, Hh) => { c.fillStyle = '#f2eee4'; c.fillRect(0, 0, W, Hh); c.fillStyle = '#141414'; for (let k = 0; k < W; k += 4) { c.fillRect(k, 0, 1, Hh); if (k % 28 !== 8 && k % 28 !== 20) c.fillRect(k + 2, 0, 2, Hh * 0.6); } }) })), px - 0.5, 0.8, -3.4, false); box(0.4, 0.08, 1.6, mahog, px - 0.5, 0.74, -3.4, false); const stool = new THREE.Mesh(geo('pstool', () => new THREE.CylinderGeometry(0.2, 0.2, 0.5, 12)), mat('swivel', () => M({ color: 0x6a1a1e }))); stool.position.set(px - 1.1, 0.25, -3.4); scene.add(stool);
      for (let i = 0; i < 2; i++) { const z = i ? 0.2 : -0.2; const st2 = person(-9, z, pst, { kind: 'sailor', color: '#f0ece4', hat: 'none' }); const tray = new THREE.Mesh(geo('tray', () => new THREE.CylinderGeometry(0.22, 0.22, 0.02, 14)), mat('brass', () => M({ color: 0xc8a050, metalness: 0.8, roughness: 0.35 }))); tray.position.set(0, -0.55, 0.25); st2.armR.add(tray); st2.armR.rotation.x = -1.3; st2.carry = 'tray'; npcs.push(Object.assign(st2, { path: [[-9 + i * 2, z], [9 - i * 2, z]], seg: 0, t: R(), speed: 0.55, phase: i * 2 })); } }
    // pass 89: a coffered ceiling with painted panels, stained glass in the skylight, and fluted pillars with gilt capitals down the saloon
    { const gilt = mat('gilt', () => M({ color: 0xc8a050, metalness: 0.8, roughness: 0.35 })); const panelT = canvasTex('ceilpanel', 64, 64, (c, W, Hh) => { c.fillStyle = '#f2ead6'; c.fillRect(0, 0, W, Hh); c.strokeStyle = '#c8a050'; c.lineWidth = 3; c.strokeRect(4, 4, W - 8, Hh - 8); c.strokeStyle = '#8aa0a8'; c.lineWidth = 1.5; c.beginPath(); c.arc(W / 2, Hh / 2, 14, 0, 7); c.stroke(); for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; c.beginPath(); c.moveTo(W / 2 + Math.cos(a) * 14, Hh / 2 + Math.sin(a) * 14); c.lineTo(W / 2 + Math.cos(a) * 24, Hh / 2 + Math.sin(a) * 24); c.stroke(); } c.fillStyle = '#c8a050'; c.beginPath(); c.arc(W / 2, Hh / 2, 4, 0, 7); c.fill(); });
      for (let x = -Lr / 2 + 2 + 1.3; x < Lr / 2 - 1; x += 2.6) for (const z of [-3.6, -1.5, 1.5, 3.6]) { const q = new THREE.Mesh(geo('ceilp', () => new THREE.PlaneGeometry(2.3, 1.9)), mat('ceilpm', () => M({ map: panelT }))); q.rotation.x = Math.PI / 2; q.position.set(x, Hr - 0.07, z); scene.add(q); }
      const sg = new THREE.Mesh(geo('stainedglass', () => new THREE.PlaneGeometry(7.8, 3.4)), mat('stainedm', () => M({ emissive: 0xffffff, emissiveIntensity: 0.9, map: canvasTex('stained', 128, 64, (c, W, Hh) => { const cols = ['#c8a040', '#3a6a9a', '#a02a2a', '#3a7a4a', '#e8dcb8']; for (let y = 0; y < Hh; y += 16) for (let x = 0; x < W; x += 16) { c.fillStyle = cols[((x + y) / 16 + (x * y) % 3) % cols.length]; c.fillRect(x, y, 16, 16); } c.strokeStyle = '#1a1a1a'; c.lineWidth = 2; for (let y = 0; y <= Hh; y += 16) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); } for (let x = 0; x <= W; x += 16) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, Hh); c.stroke(); } c.strokeStyle = '#e8c860'; c.lineWidth = 3; c.beginPath(); c.ellipse(W / 2, Hh / 2, 40, 22, 0, 0, 7); c.stroke(); }), emissiveMap: null }))); sg.material.emissiveMap = sg.material.map; sg.rotation.x = Math.PI / 2; sg.position.set(0, Hr - 0.11, 0); scene.add(sg);
      for (let x = -9; x <= 9; x += 6) for (const z of [-1.5, 1.5]) { const col = new THREE.Mesh(geo('salcol', () => { const q = new THREE.CylinderGeometry(0.14, 0.16, Hr - 0.4, 12); return q; }), mat('salcolm', () => M({ color: 0xf2ead6, roughness: 0.4 }))); col.position.set(x, (Hr - 0.4) / 2 + 0.05, z); scene.add(col); const cap = new THREE.Mesh(geo('salcap', () => new THREE.CylinderGeometry(0.28, 0.16, 0.3, 12)), gilt); cap.position.set(x, Hr - 0.2, z); scene.add(cap); const base = new THREE.Mesh(geo('salbase', () => new THREE.CylinderGeometry(0.22, 0.24, 0.15, 12)), gilt); base.position.set(x, 0.08, z); scene.add(base); } }
    // the door back up to the deck
    box(1.2, 2.2, 0.1, mat('door', () => M({ color: 0x3b2616 })), -Lr / 2 + 0.15, 1.1, 0, false).rotation.y = Math.PI / 2;
    venues.push({ key: 'deckdoor', label: 'Companionway: back up to the deck', x: -Lr / 2 + 1, z: 0, r: 1.8 }); venueMarker(-Lr / 2 + 0.8, 2.4, 0);
    bounds = { x0: -Lr / 2 + 0.5, x1: Lr / 2 - 0.5, z0: -Wr / 2 + 0.5, z1: Wr / 2 - 0.5 };
    colliders.push({ x0: -9.3, x1: 9.3, z0: -3.9, z1: -1.3 }, { x0: -9.3, x1: 9.3, z0: 1.3, z1: 3.9 });
    P.x = -Lr / 2 + 1.6; P.z = 0; P.y = 1.6; yaw = -Math.PI / 2; pitch = -0.05;
    scene.userData.st = st; seaState = spec.sea || 0.2; running = true;
  }
  function junk(x, z, s = 1, rot = 0) {
    const g = new THREE.Group(); const hm = M({ color: 0x5a3e28 });
    const h = new THREE.Mesh(new THREE.BoxGeometry(9 * s, 1.6 * s, 3 * s), hm); h.position.y = 0.4 * s; g.add(h);
    const st = new THREE.Mesh(new THREE.BoxGeometry(2 * s, 1.4 * s, 3 * s), hm); st.position.set(-3.6 * s, 1.6 * s, 0); g.add(st);
    const sail = new THREE.Mesh(new THREE.PlaneGeometry(5 * s, 6 * s), M({ color: 0x9a5a3a, side: THREE.DoubleSide })); sail.position.set(0, 5 * s, 0); sail.rotation.y = Math.PI / 2 + 0.3; g.add(sail);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.1 * s, 0.12 * s, 8 * s, 6), hm); mast.position.set(0, 4.5 * s, 0); g.add(mast);
    g.position.set(x, -0.6, z); g.rotation.y = rot; scene.add(g); movers.push({ o: g, bob: R() * 6 });
  }
  function rowboat(x, z, rot = 0) { const b = new THREE.Mesh(new THREE.CapsuleGeometry(0.7, 3, 3, 8), M({ color: 0x8a6a48 })); b.rotation.set(0, rot, Math.PI / 2); b.scale.set(1, 1, 0.45); b.position.set(x, -0.9, z); scene.add(b); movers.push({ o: b, bob: R() * 6 }); }

  // ---------- people (pass 1: period dress by region) ----------
  const G = {}; const geo = (k, f) => G[k] || (G[k] = f());
  const lathe = (pts, seg = 14) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
  const SKIN_W = ['#f0d2b4', '#e8c4a0', '#e2b892', '#f3dcc4'], SKIN_ALL = ['#e8c4a0', '#c99a6e', '#a8744c', '#8a5a38', '#6e4428', '#d8aa80'];
  const HAIR = ['#2a1d14', '#3d2a1a', '#5a3d24', '#1a1410', '#7a5a3a', '#8a8070'];
  const OUTFITS = {
    western: [['man', 5], ['woman', 4], ['sailor', 1]],
    english: [['man', 5], ['woman', 4], ['sailor', 1]],
    italian: [['man', 5], ['woman', 3], ['sailor', 2]],
    egypt: [['robe', 5], ['man', 3], ['woman', 1], ['sailor', 1]],
    aden: [['robe', 6], ['man', 2], ['sailor', 1]],
    colonial: [['wrap', 5], ['man', 3], ['woman', 2]],
    straits: [['tunic', 5], ['wrap', 2], ['man', 2], ['woman', 1]],
    hongkong: [['tunic', 6], ['man', 3], ['woman', 1]],
    japan: [['kimono', 6], ['man', 2], ['woman', 1]],
    levant: [['robe', 6], ['man', 2], ['woman', 1]],
    deck: [['man', 5], ['woman', 5], ['officer', 1], ['sailor', 1]],
  };
  function wpick(list) { const t = list.reduce((a, x) => a + x[1], 0); let r = R() * t; for (const [k, w] of list) { if ((r -= w) <= 0) return k; } return list[0][0]; }
  // pass 99: figures share materials by colour, so a crowd costs far fewer material switches
  const PMC = {}; const PM = (o) => { if (o.map) return M(o); const c = new THREE.Color(o.color !== undefined ? o.color : 0xffffff); const k = c.getHexString() + '|' + (o.roughness ?? '') + '|' + (o.metalness ?? '') + '|' + (o.side ?? '') + '|' + (o.transparent ? 1 : 0) + '|' + (o.opacity ?? ''); return PMC[k] || (PMC[k] = M(o)); };
  function person(x, z, st, opts = {}) {
    const g = new THREE.Group(); const body = new THREE.Group(); g.add(body);
    const fam = opts.fam || st.fam || 'western';
    const kind = opts.kind || wpick(OUTFITS[fam] || OUTFITS.western);
    const western = ['man', 'woman', 'sailor', 'officer'].includes(kind);
    const skin = opts.skin || (western && ['western', 'english', 'deck', 'italian'].includes(fam) ? pick(SKIN_W) : western ? pick(SKIN_W.concat(SKIN_ALL)) : pick(SKIN_ALL));
    const cl = opts.color || pick(st.cloth || ['#2b2b30']);
    const sm = PM({ color: skin, roughness: 0.75 }), dark = PM({ color: 0x1b1714, roughness: 0.6 }), hairM = PM({ color: western && ['western', 'english', 'deck', 'italian'].includes(fam) ? pick(HAIR) : pick(['#14100c', '#1a1410', '#221a12', R() < 0.15 ? '#8a8070' : '#1a1410']) });
    const coatCol = kind === 'officer' ? '#1a2238' : kind === 'sailor' ? pick(['#1e2a44', '#e8e4dc']) : cl;
    const cm = PM({ color: coatCol, roughness: 0.95 });
    const add2 = (m, px, py, pz) => { m.position.set(px, py, pz); body.add(m); return m; };
    let legL = null, legR = null, skirt = null;
    const hScale = (kind === 'woman' ? 0.94 : 1) * (0.94 + R() * 0.12);
    // legs or long garments
    if (kind === 'man' || kind === 'sailor' || kind === 'officer' || kind === 'tunic') {
      const trouser = PM({ color: kind === 'tunic' ? pick(['#1e2230', '#2a2a2a', '#3a3a4a']) : kind === 'sailor' && coatCol === '#e8e4dc' ? '#e8e4dc' : pick(['#24211e', '#3a3530', '#2a2c34', '#4a4038']) });
      const lg = geo('leg', () => { const q = new THREE.CylinderGeometry(0.065, 0.055, 0.84, 8); q.translate(0, -0.42, 0); return q; });
      legL = new THREE.Group(); legL.position.set(-0.1, 0.88, 0); body.add(legL); legL.add(new THREE.Mesh(lg, trouser));
      const shoe = new THREE.Mesh(geo('shoe', () => new THREE.BoxGeometry(0.1, 0.07, 0.24).translate(0, -0.86, 0.05)), dark); legL.add(shoe);
      legR = legL.clone(); legR.position.x = 0.1; body.add(legR);
    } else if (kind === 'woman') {
      // bodice above a full skirt with a bustle (fashion of 1889)
      skirt = new THREE.Mesh(geo('skirt', () => lathe([[0.001, 0], [0.38, 0], [0.37, 0.08], [0.33, 0.35], [0.26, 0.7], [0.17, 0.92], [0.13, 0.98], [0.001, 0.98]])), cm); add2(skirt, 0, 0, 0);
      const bustle = new THREE.Mesh(geo('bustle', () => new THREE.SphereGeometry(0.2, 12, 8)), cm); bustle.scale.set(1.1, 0.8, 1); add2(bustle, 0, 0.82, -0.13);
      const hem = new THREE.Mesh(geo('hem', () => new THREE.TorusGeometry(0.37, 0.025, 6, 20).rotateX(Math.PI / 2)), PM({ color: new THREE.Color(coatCol).multiplyScalar(0.6) })); add2(hem, 0, 0.06, 0);
    } else {
      // robe, wrap, kimono: ankle-length garment
      const robeCol = kind === 'robe' ? pick(['#f2efe6', '#e8e0cc', '#c8b898', '#5a6a8a', '#7a5a3a', '#efe8da']) : kind === 'wrap' ? pick(['#f4f1e8', '#d8402a', '#2a5a8a', '#e8c040', '#f0ece0']) : pick(['#2a3550', '#5a3a4a', '#3a4a3a', '#6a4a2a', '#2a2a3a']);
      const rm = PM({ color: robeCol, roughness: 1 });
      skirt = new THREE.Mesh(geo('robe', () => lathe([[0.001, 0], [0.27, 0], [0.25, 0.4], [0.22, 0.95], [0.001, 0.95]])), rm); add2(skirt, 0, 0, 0);
      if (kind === 'kimono') { const obi = new THREE.Mesh(geo('obi', () => new THREE.CylinderGeometry(0.205, 0.205, 0.14, 12)), PM({ color: pick(['#c8a040', '#a02a2a', '#e8d8b0']) })); add2(obi, 0, 1.02, 0); }
      const feet = new THREE.Mesh(geo('feet', () => new THREE.BoxGeometry(0.24, 0.05, 0.2)), kind === 'kimono' ? PM({ color: 0xf0ece0 }) : dark); add2(feet, 0, 0.025, 0.06);
      body.userData.robe = rm;
    }
    // torso
    const torsoCol = kind === 'woman' ? coatCol : (['robe', 'wrap', 'kimono'].includes(kind) ? body.userData.robe.color.getStyle() : coatCol);
    const tm = ['robe', 'wrap', 'kimono'].includes(kind) ? body.userData.robe : cm;
    if (kind === 'woman') {
      add2(new THREE.Mesh(geo('bodice', () => lathe([[0.13, 0], [0.12, 0.12], [0.16, 0.38], [0.15, 0.48], [0.07, 0.56], [0.001, 0.56]])), tm), 0, 0.96, 0);
    } else {
      add2(new THREE.Mesh(geo('chest', () => lathe([[0.17, 0], [0.18, 0.22], [0.21, 0.5], [0.18, 0.6], [0.07, 0.66], [0.001, 0.66]])), tm), 0, 0.86, 0);
      if (kind === 'man' && R() < 0.6) { const tail = new THREE.Mesh(geo('frock', () => lathe([[0.19, 0], [0.22, -0.28], [0.25, -0.46], [0.001, -0.46]].reverse())), cm); add2(tail, 0, 0.86, 0); } // frock coat skirt
      if (kind === 'man') { const shirt = new THREE.Mesh(geo('shirt', () => new THREE.BoxGeometry(0.12, 0.22, 0.02)), PM({ color: 0xf2efe6 })); add2(shirt, 0, 1.33, 0.18); }
      if (kind === 'tunic') { const tun = new THREE.Mesh(geo('tunicskirt', () => lathe([[0.2, 0], [0.24, -0.32], [0.001, -0.32]].reverse())), cm); add2(tun, 0, 0.88, 0); }
    }
    // pass 32: clothing detail: lapels, buttons, watch chains, ties and collars; sailors' square collars; officers' gilt; sashes, shoulder drapes, frog fastenings, shawls and aprons
    { const gold = mat('gilt', () => PM({ color: 0xc8a050, metalness: 0.8, roughness: 0.35 })), btnM = mat('btn', () => PM({ color: 0x1a1410, roughness: 0.4 })), white = mat('collarw', () => PM({ color: 0xf4f0e6 }));
      if (kind === 'man' || kind === 'officer') {
        for (const sx of [-1, 1]) { const lp = new THREE.Mesh(geo('lapel', () => new THREE.BoxGeometry(0.05, 0.2, 0.015)), PM({ color: new THREE.Color(coatCol).multiplyScalar(0.7), roughness: 0.8 })); lp.position.set(sx * 0.05, 1.36, 0.185); lp.rotation.z = sx * 0.35; add2(lp, lp.position.x, lp.position.y, lp.position.z); }
        for (let i = 0; i < 3; i++) { const b = new THREE.Mesh(geo('button', () => new THREE.SphereGeometry(0.011, 6, 4)), kind === 'officer' ? gold : btnM); add2(b, 0, 1.24 - i * 0.09, 0.2); }
        const col = new THREE.Mesh(geo('collar', () => new THREE.CylinderGeometry(0.058, 0.06, 0.04, 10, 1, true)), white); add2(col, 0, 1.52, 0);
        const tie = new THREE.Mesh(geo('bowtie', () => new THREE.BoxGeometry(0.06, 0.022, 0.02)), dark); add2(tie, 0, 1.47, 0.19);
        if (kind === 'man' && R() < 0.4) { const ch = new THREE.Mesh(geo('watchch', () => new THREE.TorusGeometry(0.06, 0.005, 4, 10, Math.PI)), gold); ch.rotation.z = Math.PI; add2(ch, 0.06, 1.17, 0.205); }
        if (kind === 'officer') for (const sx of [-0.22, 0.22]) { const ep = new THREE.Mesh(geo('epaul', () => new THREE.BoxGeometry(0.1, 0.02, 0.07)), gold); add2(ep, sx * 0.8, 1.5, 0); }
      } else if (kind === 'sailor') { const sc = new THREE.Mesh(geo('saicollar', () => new THREE.BoxGeometry(0.3, 0.22, 0.015)), mat('saicol', () => PM({ color: 0x1e2a44 }))); add2(sc, 0, 1.38, -0.19); for (let k = 0; k < 2; k++) { const st2 = new THREE.Mesh(geo('saistripe', () => new THREE.BoxGeometry(0.3, 0.008, 0.017)), white); add2(st2, 0, 1.3 + k * 0.025, -0.19); } const nk = new THREE.Mesh(geo('neckerch', () => new THREE.ConeGeometry(0.04, 0.12, 4).rotateX(Math.PI)), dark); add2(nk, 0, 1.38, 0.19); }
      else if (kind === 'woman') { if (R() < 0.35) { const shawl = new THREE.Mesh(geo('shawl', () => new THREE.SphereGeometry(0.2, 12, 6, 0, Math.PI * 2, 0.3, 0.9).scale(1, 0.9, 0.85)), PM({ color: pick(['#5a2a3a', '#2a3a2a', '#8a6a4a', '#3a2a4a', '#c8b898']), roughness: 1 })); add2(shawl, 0, 1.28, 0); } else { for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(geo('button', () => new THREE.SphereGeometry(0.011, 6, 4)), btnM); add2(b, 0, 1.42 - i * 0.08, 0.15); } const lc = new THREE.Mesh(geo('lacecol', () => new THREE.CylinderGeometry(0.06, 0.07, 0.05, 10, 1, true)), white); add2(lc, 0, 1.52, 0); }
        if (st.fam !== 'deck' && R() < 0.15) { const ap = new THREE.Mesh(geo('apron', () => new THREE.PlaneGeometry(0.4, 0.6)), mat('apron', () => PM({ color: 0xf2eee4, side: THREE.DoubleSide }))); add2(ap, 0, 0.62, 0.3); ap.rotation.x = -0.15; } }
      else if (kind === 'robe') { const sash = new THREE.Mesh(geo('sash', () => new THREE.CylinderGeometry(0.235, 0.235, 0.06, 12)), PM({ color: pick(['#a02a2a', '#2a3a6a', '#c8a040', '#3a3a3a']) })); add2(sash, 0, 0.92, 0); }
      else if (kind === 'wrap') { const dr = new THREE.Mesh(geo('drape', () => new THREE.BoxGeometry(0.1, 0.6, 0.36)), PM({ color: pick(['#f4f1e8', '#e8c040', '#d8402a', '#e0d8f0']), roughness: 1 })); dr.rotation.z = 0.5; add2(dr, 0.06, 1.2, 0); }
      else if (kind === 'tunic') { for (let i = 0; i < 4; i++) { const fr = new THREE.Mesh(geo('frog', () => new THREE.BoxGeometry(0.05, 0.01, 0.01)), mat('frogm', () => PM({ color: 0x1a1410 }))); add2(fr, 0.05, 1.42 - i * 0.08, 0.17); } const col2 = new THREE.Mesh(geo('mandar', () => new THREE.CylinderGeometry(0.06, 0.062, 0.035, 10, 1, true)), cm); add2(col2, 0, 1.52, 0); }
    }
    // neck and head with face and hair
    add2(new THREE.Mesh(geo('neck', () => new THREE.CylinderGeometry(0.05, 0.055, 0.1, 8)), sm), 0, 1.55, 0);
    const head = new THREE.Group(); head.position.set(0, 1.68, 0); body.add(head);
    const hm = new THREE.Mesh(geo('head', () => { const q = new THREE.SphereGeometry(0.115, 16, 12); q.scale(0.92, 1.08, 1); return q; }), sm); head.add(hm);
    // pass 31: faces: whites of the eyes, brows, ears, mouth; hair by fashion and region (fringes and chignons, queues, Japanese buns, side whiskers)
    const eyeM = mat('eye', () => PM({ color: 0x14100c, roughness: 0.3 })), whiteM = mat('eyewhite', () => PM({ color: 0xf2eee6, roughness: 0.4 })), lipM = PM({ color: new THREE.Color(skin).multiplyScalar(kind === 'woman' ? 0.72 : 0.8).lerp(new THREE.Color(kind === 'woman' ? '#a04040' : '#8a5040'), 0.25), roughness: 0.6 });
    for (const sx of [-0.04, 0.04]) { const w = new THREE.Mesh(geo('eyew', () => new THREE.SphereGeometry(0.019, 8, 6).scale(1.2, 0.8, 0.5)), whiteM); w.position.set(sx, 0.015, 0.096); head.add(w); const e = new THREE.Mesh(geo('eye', () => new THREE.SphereGeometry(0.011, 6, 6)), eyeM); e.position.set(sx, 0.015, 0.104); head.add(e); const br = new THREE.Mesh(geo('brow', () => new THREE.BoxGeometry(0.036, 0.008, 0.012)), hairM); br.position.set(sx, 0.042, 0.1); br.rotation.z = sx > 0 ? -0.12 : 0.12; head.add(br); }
    for (const sx of [-0.105, 0.105]) { const ear = new THREE.Mesh(geo('ear', () => new THREE.SphereGeometry(0.022, 6, 6).scale(0.5, 1, 0.8)), sm); ear.position.set(sx, 0.0, 0.0); head.add(ear); }
    const nose = new THREE.Mesh(geo('nose', () => new THREE.ConeGeometry(0.018, 0.045, 6).rotateX(Math.PI / 2)), sm); nose.position.set(0, -0.01, 0.115); head.add(nose);
    const mouth = new THREE.Mesh(geo('mouth', () => new THREE.BoxGeometry(0.038, 0.009, 0.01)), lipM); mouth.position.set(0, -0.058, 0.103); head.add(mouth);
    const hairCap = new THREE.Mesh(geo('hair', () => new THREE.SphereGeometry(0.122, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.55)), hairM); hairCap.rotation.x = -0.25; hairCap.rotation.z = (R() - 0.5) * 0.12; head.add(hairCap);
    const chinese = kind === 'tunic' && (fam === 'hongkong' || fam === 'straits');
    if (kind === 'woman') { const bun = new THREE.Mesh(geo('chignon', () => new THREE.SphereGeometry(0.058, 10, 8).scale(1.15, 0.9, 0.85)), hairM); bun.position.set(0, 0.08, -0.095); head.add(bun); if (R() < 0.6) { const fr = new THREE.Mesh(geo('fringe', () => new THREE.SphereGeometry(0.1, 12, 6, -0.9, 1.8, 0.35, 0.5)), hairM); fr.position.set(0, 0.012, 0.012); head.add(fr); } }
    else if (kind === 'kimono' && R() < 0.5) { const bun = new THREE.Mesh(geo('shimada', () => new THREE.SphereGeometry(0.07, 10, 8).scale(1.4, 0.8, 1)), hairM); bun.position.set(0, 0.1, -0.06); head.add(bun); const comb = new THREE.Mesh(geo('kcomb', () => new THREE.BoxGeometry(0.11, 0.018, 0.012)), PM({ color: pick(['#c8a050', '#a02a2a', '#2a1a10']), roughness: 0.3 })); comb.position.set(0, 0.13, -0.02); head.add(comb); }
    if (chinese) { const q = new THREE.Mesh(geo('queue', () => new THREE.CylinderGeometry(0.018, 0.008, 0.55, 6).translate(0, -0.275, 0)), hairM); q.position.set(0, 0.0, -0.11); q.rotation.x = 0.12; head.add(q); }
    if (kind === 'man' && R() < 0.45) { const mo = new THREE.Mesh(geo('moust', () => new THREE.BoxGeometry(0.075, 0.016, 0.022)), hairM); mo.position.set(0, -0.042, 0.108); head.add(mo); const r2 = R(); if (r2 < 0.3) { const beard = new THREE.Mesh(geo('beard', () => new THREE.SphereGeometry(0.075, 10, 8, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5)), hairM); beard.position.set(0, -0.04, 0.04); head.add(beard); } else if (r2 < 0.55) { for (const sx of [-0.098, 0.098]) { const sw = new THREE.Mesh(geo('whisker', () => new THREE.BoxGeometry(0.02, 0.08, 0.05)), hairM); sw.position.set(sx, -0.03, 0.035); head.add(sw); } } }
    else if ((kind === 'robe' || kind === 'wrap') && R() < 0.5) { const beard = new THREE.Mesh(geo('beard', () => new THREE.SphereGeometry(0.075, 10, 8, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5)), hairM); beard.position.set(0, -0.04, 0.04); head.add(beard); }
    // arms with hands
    const armG = geo('arm', () => { const q = new THREE.CylinderGeometry(0.05, 0.042, 0.56, 8); q.translate(0, -0.28, 0); return q; });
    const handG = geo('hand', () => new THREE.SphereGeometry(0.04, 8, 6).translate(0, -0.6, 0));
    const sleeveM = kind === 'kimono' ? tm : (['robe', 'wrap'].includes(kind) ? tm : cm);
    const armL = new THREE.Group(); armL.position.set(-0.22, kind === 'woman' ? 1.46 : 1.47, 0); body.add(armL); armL.add(new THREE.Mesh(armG, sleeveM)); armL.add(new THREE.Mesh(handG, sm));
    if (kind === 'kimono') { const sl = new THREE.Mesh(geo('ksleeve', () => new THREE.BoxGeometry(0.06, 0.3, 0.22).translate(0, -0.35, 0)), tm); armL.add(sl); }
    const sh = new THREE.Mesh(geo('shoulder', () => new THREE.SphereGeometry(0.062, 10, 8)), sleeveM); armL.add(sh);
    const armR = armL.clone(); armR.position.x = 0.22; body.add(armR);
    armL.rotation.z = 0.08; armR.rotation.z = -0.08;
    // hats
    let hat = opts.hat || (kind === 'officer' || kind === 'sailor' ? 'navycap' : kind === 'woman' ? (R() < 0.75 ? 'ladyhat' : 'bonnet') : kind === 'kimono' ? (R() < 0.3 ? 'kasa' : 'none') : kind === 'tunic' ? (R() < 0.6 ? 'conical' : 'skullcap') : kind === 'wrap' ? (R() < 0.4 ? 'turban' : 'none') : kind === 'robe' ? (fam === 'egypt' ? (R() < 0.6 ? 'fez' : 'turban') : fam === 'levant' ? (R() < 0.5 ? 'keffiyeh' : 'fez') : 'turban') : (st.hat === 'topi' ? (R() < 0.6 ? 'topi' : 'boater') : st.hat === 'fez' ? (R() < 0.5 ? 'fez' : 'bowler') : st.hat === 'fur' ? 'fur' : R() < 0.25 ? 'tophat' : R() < 0.2 ? 'boater' : 'bowler'));
    const hatAt = (m, y) => { m.position.y = y; head.add(m); };
    const HM = (c) => PM({ color: c, roughness: 0.7 });
    if (hat === 'bowler') { hatAt(new THREE.Mesh(geo('bowler', () => lathe([[0.001, 0.13], [0.07, 0.125], [0.11, 0.08], [0.12, 0.02], [0.2, 0.0], [0.2, -0.01], [0.001, -0.01]])), dark), 0.07); }
    else if (hat === 'tophat') { hatAt(new THREE.Mesh(geo('tophat', () => lathe([[0.001, 0.22], [0.11, 0.22], [0.1, 0.02], [0.19, 0.0], [0.19, -0.01], [0.001, -0.01]])), dark), 0.07); }
    else if (hat === 'boater') { hatAt(new THREE.Mesh(geo('boater', () => lathe([[0.001, 0.07], [0.12, 0.07], [0.12, 0.01], [0.22, 0.0], [0.22, -0.01], [0.001, -0.01]])), HM('#d8c48a')), 0.08); }
    else if (hat === 'navycap') { hatAt(new THREE.Mesh(geo('navycap', () => lathe([[0.001, 0.06], [0.14, 0.06], [0.12, 0.0], [0.001, 0.0]])), HM(kind === 'officer' ? '#1a2238' : '#f0ece4')), 0.08); }
    else if (hat === 'ladyhat') { const m = new THREE.Mesh(geo('ladyhat', () => lathe([[0.001, 0.09], [0.08, 0.09], [0.09, 0.02], [0.17, 0.0], [0.001, 0.0]])), HM(pick(['#2a1d14', '#5a2a3a', '#2a3a5a', '#3a3a2a']))); hatAt(m, 0.1); m.rotation.x = -0.2; const fe = new THREE.Mesh(geo('feather', () => new THREE.ConeGeometry(0.025, 0.16, 6)), HM(pick(['#f0ece0', '#a02a2a', '#2a2a2a']))); fe.position.set(0.06, 0.2, -0.02); fe.rotation.z = -0.5; head.add(fe); }
    else if (hat === 'bonnet') { const m = new THREE.Mesh(geo('bonnet', () => new THREE.SphereGeometry(0.14, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.6)), HM(pick(['#2a1d14', '#4a3a5a']))); m.rotation.x = -0.5; hatAt(m, 0.02); }
    else if (hat === 'fez') { hatAt(new THREE.Mesh(geo('fez', () => new THREE.CylinderGeometry(0.075, 0.1, 0.13, 12)), HM('#a01c16')), 0.13); }
    else if (hat === 'turban') { const m = new THREE.Mesh(geo('turban', () => new THREE.TorusGeometry(0.1, 0.05, 8, 16).rotateX(Math.PI / 2)), HM(pick(['#f2efe6', '#e8d8b0', '#c84a2a', '#e8e0f0']))); hatAt(m, 0.07); const top = new THREE.Mesh(geo('turbtop', () => new THREE.SphereGeometry(0.1, 10, 6, 0, 6.3, 0, 1.4)), m.material); hatAt(top, 0.06); }
    else if (hat === 'keffiyeh') { const m = new THREE.Mesh(geo('keff', () => new THREE.SphereGeometry(0.14, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.62)), HM('#f0ece2')); m.scale.set(1, 1.1, 1.05); hatAt(m, 0.0); const band = new THREE.Mesh(geo('agal', () => new THREE.TorusGeometry(0.105, 0.015, 6, 16).rotateX(Math.PI / 2)), dark); hatAt(band, 0.08); }
    else if (hat === 'topi') { hatAt(new THREE.Mesh(geo('topi', () => lathe([[0.001, 0.13], [0.09, 0.11], [0.13, 0.04], [0.21, -0.02], [0.2, -0.03], [0.001, -0.03]])), HM('#ece4cc')), 0.07); }
    else if (hat === 'conical') { hatAt(new THREE.Mesh(geo('conical', () => new THREE.ConeGeometry(0.3, 0.16, 14)), HM('#c8b078')), 0.13); }
    else if (hat === 'kasa') { hatAt(new THREE.Mesh(geo('kasa', () => new THREE.ConeGeometry(0.26, 0.1, 14)), HM('#b8a068')), 0.12); }
    else if (hat === 'skullcap') { hatAt(new THREE.Mesh(geo('skull', () => new THREE.SphereGeometry(0.12, 10, 6, 0, 6.3, 0, 1.0)), dark), 0.02); }
    else if (hat === 'custodian') { const m = new THREE.Mesh(geo('custodian', () => lathe([[0.001, 0.26], [0.04, 0.255], [0.1, 0.2], [0.13, 0.08], [0.15, 0.0], [0.17, -0.02], [0.001, -0.02]])), HM('#141a2a')); hatAt(m, 0.06); const boss = new THREE.Mesh(geo('custboss', () => new THREE.SphereGeometry(0.025, 6, 4)), PM({ color: 0xc8c8cc, metalness: 0.8, roughness: 0.3 })); boss.position.y = 0.33; head.add(boss); const badge = new THREE.Mesh(geo('custbadge', () => new THREE.CircleGeometry(0.03, 8)), boss.material); badge.position.set(0, 0.17, 0.13); head.add(badge); }
    else if (hat === 'pturban') { const m = new THREE.Mesh(geo('turban', () => new THREE.TorusGeometry(0.1, 0.05, 8, 16).rotateX(Math.PI / 2)), HM('#b01e16')); hatAt(m, 0.07); const top = new THREE.Mesh(geo('pturbtop', () => new THREE.ConeGeometry(0.12, 0.18, 10)), m.material); hatAt(top, 0.14); }
    else if (hat === 'kepi') { hatAt(new THREE.Mesh(geo('kepi', () => new THREE.CylinderGeometry(0.11, 0.12, 0.12, 12)), HM('#1a2238')), 0.11); const visor = new THREE.Mesh(geo('kepivisor', () => new THREE.BoxGeometry(0.16, 0.012, 0.09)), HM('#0a0a0a')); visor.position.set(0, 0.06, 0.12); head.add(visor); }
    else if (hat === 'flatcap') { const m = new THREE.Mesh(geo('flatcap', () => new THREE.SphereGeometry(0.13, 12, 6, 0, Math.PI * 2, 0, Math.PI * 0.4)), HM(pick(['#4a4038', '#3a3a3a', '#5a4a3a']))); m.scale.set(1.05, 0.6, 1.15); hatAt(m, 0.07); const pk = new THREE.Mesh(geo('flatpeak', () => new THREE.BoxGeometry(0.16, 0.01, 0.08)), m.material); pk.position.set(0, 0.07, 0.13); head.add(pk); }
    else if (hat === 'fur') { hatAt(new THREE.Mesh(geo('fur', () => new THREE.CylinderGeometry(0.13, 0.12, 0.14, 12)), HM('#3a2a1a')), 0.12); }
    // props in hand
    if (kind === 'man' && R() < 0.3) { const cane = new THREE.Mesh(geo('cane', () => new THREE.CylinderGeometry(0.012, 0.012, 0.85, 5).translate(0, -0.55, 0.05)), dark); armR.add(cane); }
    if (kind === 'woman' && R() < 0.35) { const par = new THREE.Mesh(geo('parasol', () => new THREE.ConeGeometry(0.42, 0.18, 12).translate(0, 0.25, 0)), HM(pick(['#f0e8e0', '#e8c8c8', '#d8e0e8']))); par.position.set(0, -0.15, 0); armR.add(par); armR.rotation.x = -1.2; }
    if (!opts.noLoad && (kind === 'robe' || kind === 'tunic') && R() < 0.2) { const load = new THREE.Mesh(geo('load', () => new THREE.BoxGeometry(0.36, 0.26, 0.3)), PM({ color: 0x9a7a52 })); load.position.set(0, 0.32, 0); head.add(load); }
    body.scale.setScalar(hScale);
    g.traverse(o => { if (o.isMesh) { o.castShadow = true; } });
    [body, head, legL, legR, armL, armR, skirt].forEach(q => { if (q && q.isObject3D && !q.isMesh) mergeChildren(q); });
    const blob = new THREE.Mesh(geo('blob', () => new THREE.CircleGeometry(0.42, 16).rotateX(-Math.PI / 2)), mat('blobm', () => new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28, depthWrite: false }))); blob.position.y = 0.02; blob.castShadow = false; g.add(blob);
    g.position.set(x, 0, z); g.rotation.y = R() * Math.PI * 2; scene.add(g);
    return { g, body, head, legL, legR, armL, armR, skirt, kind, idle: R() * 6 };
  }
  // pass 23: porters with loads suited to the port, children, and street vendors
  const basketM = () => mat('basket', () => M({ map: canvasTex('weave', 32, 32, (g, w, h) => { g.fillStyle = '#a8865a'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 4) for (let x = 0; x < w; x += 8) { g.fillStyle = (x / 8 + y / 4) % 2 ? 'rgba(60,40,20,0.35)' : 'rgba(255,240,200,0.15)'; g.fillRect(x, y, 8, 3); } }, [2, 1]) }));
  const fruitCol = (st) => st.fam === 'levant' ? [0xe8801a, 0xf09020] : st.fam === 'straits' || st.fam === 'colonial' ? [0xe8c830, 0x6a8a2a, 0x8a5a2a] : st.fam === 'japan' ? [0xe86a1a, 0xd8b030] : st.fam === 'egypt' || st.fam === 'aden' ? [0x6a3a2a, 0x8a6a3a, 0xe8801a] : [0xc8202a, 0xd8c040, 0x5a8a2a];
  function fillBasket(g, r, y, cols) { for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2 + R(), rad = R() * r * 0.7; const f = new THREE.Mesh(geo('fruit', () => new THREE.SphereGeometry(0.055, 8, 6)), mat('fruit' + i % cols.length + cols[i % cols.length], () => M({ color: cols[i % cols.length], roughness: 0.6 }))); f.position.set(Math.cos(a) * rad, y + R() * 0.04, Math.sin(a) * rad); g.add(f); } }
  function basket(r, h) { const b = new THREE.Mesh(geo('bask' + r + h, () => new THREE.CylinderGeometry(r, r * 0.8, h, 14, 1, true)), basketM()); const bottom = new THREE.Mesh(geo('baskb' + r, () => new THREE.CircleGeometry(r * 0.8, 14).rotateX(-Math.PI / 2)), basketM()); bottom.position.y = -h / 2 + 0.01; b.add(bottom); return b; }
  function porter(st, path) {
    const f = st.fam; const yoke = f === 'straits' || f === 'hongkong' || f === 'japan'; const headload = f === 'egypt' || f === 'aden' || f === 'colonial' || f === 'levant';
    const p = person(path[0][0], path[0][1], st, { kind: yoke ? (f === 'japan' ? 'kimono' : 'tunic') : headload ? (f === 'colonial' ? 'wrap' : 'robe') : 'man', hat: yoke ? (f === 'japan' ? 'kasa' : 'conical') : headload ? undefined : 'navycap' });
    if (yoke) { const pole = new THREE.Mesh(geo('yokepole', () => new THREE.CylinderGeometry(0.025, 0.025, 1.9, 6).rotateX(Math.PI / 2)), mat('bamboo', () => M({ color: 0xb8a060 }))); pole.position.set(0.12, 1.47, 0); p.body.add(pole); for (const sz of [-0.85, 0.85]) { const b = basket(0.24, 0.26); b.position.set(0.12, 0.62, sz); p.body.add(b); fillBasket(b, 0.24, 0.1, fruitCol(st)); const cords = new THREE.Mesh(geo('cord', () => new THREE.CylinderGeometry(0.006, 0.006, 0.72, 4)), mat('lamppost', () => M({ color: 0x22201c }))); cords.position.set(0.12, 1.1, sz); p.body.add(cords); } p.armR.rotation.x = -2.6; p.armR.rotation.z = 0.25; p.carry = 'yoke'; }
    else if (headload) { const b = basket(0.24, 0.2); b.position.set(0, 0.24, 0); p.head.add(b); fillBasket(b, 0.24, 0.07, fruitCol(st)); p.armL.rotation.x = -2.9; p.armL.rotation.z = -0.25; p.carry = 'head'; }
    else { const tr = new THREE.Mesh(geo('ptrunk', () => new THREE.BoxGeometry(0.7, 0.36, 0.42)), mat('trunkm', () => M({ map: woodTex('#5a3a22', 'trunk') }))); tr.position.set(0.18, 1.62, 0); tr.rotation.y = Math.PI / 2; p.body.add(tr); const band = new THREE.Mesh(geo('ptrunkb', () => new THREE.BoxGeometry(0.72, 0.05, 0.44)), mat('brass', () => M({ color: 0xc8a050, metalness: 0.8, roughness: 0.35 }))); band.position.copy(tr.position); band.rotation.y = Math.PI / 2; p.body.add(band); p.armR.rotation.x = -2.9; p.armR.rotation.z = 0.15; p.carry = 'trunk'; }
    npcs.push(Object.assign(p, { path, seg: 0, t: R(), speed: 0.7 + R() * 0.3, phase: R() * 6 }));
  }
  function child(st, path) { const kinds = OUTFITS[st.fam] || OUTFITS.western; const k = wpick(kinds.filter(x => x[0] !== 'sailor' && x[0] !== 'officer')); const p = person(path[0][0], path[0][1], st, { kind: k, hat: R() < 0.5 ? 'none' : undefined }); p.g.scale.setScalar(0.52 + R() * 0.12); npcs.push(Object.assign(p, { path, seg: 0, t: R(), speed: 1.7 + R() * 0.8, phase: R() * 6 })); }
  function vendor(st, x, z, face) {
    const p = person(x, z, st); p.g.rotation.y = face; idlers.push(p);
    const g = new THREE.Group(); g.position.set(x + Math.sin(face) * 0.7, 0, z + Math.cos(face) * 0.7);
    const western = st.fam === 'western' || st.fam === 'english' || st.fam === 'italian';
    if (western) { const tb = new THREE.Mesh(geo('vtrest', () => new THREE.BoxGeometry(1.0, 0.05, 0.6)), mat('trestle', () => M({ map: woodTex('#8a6a48', 'trestle') }))); tb.position.y = 0.78; g.add(tb); for (const [lx, lz] of [[-0.45, -0.25], [0.45, -0.25], [-0.45, 0.25], [0.45, 0.25]]) { const lg = new THREE.Mesh(geo('vleg', () => new THREE.BoxGeometry(0.04, 0.78, 0.04)), tb.material); lg.position.set(lx, 0.39, lz); g.add(lg); } for (const bx of [-0.25, 0.25]) { const b = basket(0.2, 0.14); b.position.set(bx, 0.88, 0); g.add(b); fillBasket(b, 0.2, 0.05, fruitCol(st)); } }
    else { const mt = new THREE.Mesh(geo('vmat', () => new THREE.PlaneGeometry(1.4, 1.0).rotateX(-Math.PI / 2)), mat('vmat' + st.fam, () => M({ color: pick(['#8a3a2a', '#3a4a6a', '#a8884a']), side: THREE.DoubleSide }))); mt.position.y = 0.025; g.add(mt); for (const [bx, bz] of [[-0.35, 0], [0.35, 0.1], [0, -0.3]]) { const b = basket(0.22, 0.18); b.position.set(bx, 0.09, bz); g.add(b); fillBasket(b, 0.22, 0.06, fruitCol(st)); } p.body.position.y = -0.38; if (p.legL) { p.legL.rotation.x = -1.4; p.legR.rotation.x = -1.4; } }
    g.rotation.y = face; add(g); colliders.push({ x0: x - 1, x1: x + 1, z0: z - 1, z1: z + 1 });
  }
  // pass 24: bazaar stalls down the cross street (striped awnings, goods by region); costermongers' barrows in Western ports
  const stripeTex = (a, b) => canvasTex('stripe' + a + b, 64, 64, (g, w, h) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? a : b; g.fillRect(i * 8, 0, 8, h); } noise(g, w, h, 0.12); });
  function stall(st, x, z, face) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = face; const f = st.fam;
    const pal = f === 'japan' ? ['#2a3550', '#e8e0cc'] : f === 'hongkong' || f === 'straits' ? ['#8a2a1e', '#e8d8b0'] : f === 'colonial' ? ['#c8781e', '#f0e4c8'] : ['#3a5a7a', '#efe6d0'];
    const pm = mat('stallpost', () => M({ map: woodTex('#6a5038', 'post') })), aw = mat('awn' + pal[0], () => M({ map: stripeTex(pal[0], pal[1]), side: THREE.DoubleSide, emissive: 0x3a3428 }));
    for (const [px, pz] of [[-1.3, -0.9], [1.3, -0.9], [-1.3, 0.9], [1.3, 0.9]]) { const post = new THREE.Mesh(geo('spost', () => new THREE.BoxGeometry(0.08, 2.4, 0.08)), pm); post.position.set(px, 1.2, pz); g.add(post); }
    const roof = new THREE.Mesh(geo('sroof', () => new THREE.PlaneGeometry(3.0, 2.3)), aw); roof.rotation.x = -Math.PI / 2 - 0.42; roof.position.set(0, 2.3, 0.1); g.add(roof);
    const val = new THREE.Mesh(geo('sval', () => new THREE.PlaneGeometry(3.0, 0.3)), aw); val.position.set(0, 2.15, -1.12); g.add(val);
    const counter = new THREE.Mesh(geo('scount', () => new THREE.BoxGeometry(2.6, 0.85, 0.7)), mat('trestle', () => M({ map: woodTex('#8a6a48', 'trestle') }))); counter.position.set(0, 0.43, -0.55); g.add(counter);
    const goods = (f === 'egypt' || f === 'aden' || f === 'levant') ? 'rugs' : f === 'japan' || f === 'hongkong' ? 'lanterns' : 'cloth';
    if (goods === 'rugs') { for (let i = 0; i < 3; i++) { const rc = pick(['#8a2a1e', '#2a3a6a', '#6a4a2a', '#9a6a2a']); const rug = new THREE.Mesh(geo('rug', () => new THREE.PlaneGeometry(0.8, 1.5)), mat('rug' + rc, () => M({ map: canvasTex('rugt' + rc, 32, 64, (c, w, h) => { c.fillStyle = rc; c.fillRect(0, 0, w, h); c.strokeStyle = '#e8d8a8'; c.lineWidth = 2; c.strokeRect(3, 3, w - 6, h - 6); c.fillStyle = '#e8c870'; for (let k = 0; k < 4; k++) { c.beginPath(); c.moveTo(w / 2, 10 + k * 13); c.lineTo(w / 2 + 7, 16 + k * 13); c.lineTo(w / 2, 22 + k * 13); c.lineTo(w / 2 - 7, 16 + k * 13); c.fill(); } }), side: THREE.DoubleSide }))); rug.position.set(-0.9 + i * 0.9, 1.35, 0.92); g.add(rug); }
        for (let i = 0; i < 4; i++) { const pot = new THREE.Mesh(geo('cpot', () => new THREE.SphereGeometry(0.14, 10, 8)), mat('copper', () => M({ color: 0xb06a3a, metalness: 0.7, roughness: 0.35 }))); pot.position.set(-0.9 + i * 0.6, 0.98, -0.55); pot.scale.y = 0.8; g.add(pot); } }
    else if (goods === 'lanterns') { for (let i = 0; i < 4; i++) { const ln = new THREE.Mesh(geo('slant', () => new THREE.SphereGeometry(0.18, 10, 8).scale(1, 1.3, 1)), glow('slanternm' + (i % 2), i % 2 ? 0xe8d8b8 : 0xc8301e, 0xffa040, 1.5)); ln.position.set(-1.05 + i * 0.7, 1.75, -1.0); g.add(ln); }
        for (let i = 0; i < 5; i++) { const bx = new THREE.Mesh(geo('sbox', () => new THREE.BoxGeometry(0.3, 0.18, 0.3)), mat('lacq' + i % 2, () => M({ color: i % 2 ? 0x6a1a14 : 0x1a1410, roughness: 0.3, metalness: 0.1 }))); bx.position.set(-1.0 + i * 0.5, 0.95, -0.55); g.add(bx); } }
    else { for (let i = 0; i < 6; i++) { const cc = pick(['#c8781e', '#2a5a8a', '#8a2a4a', '#e8c840', '#3a7a4a', '#f0e8d8']); const bolt = new THREE.Mesh(geo('sbolt', () => new THREE.CylinderGeometry(0.08, 0.08, 0.6, 10).rotateZ(Math.PI / 2)), mat('bolt' + cc, () => M({ color: cc }))); bolt.position.set(-0.9 + (i % 3) * 0.9, 0.95 + Math.floor(i / 3) * 0.16, -0.65 + Math.floor(i / 3) * 0.12); g.add(bolt); }
        const hang = new THREE.Mesh(geo('shang', () => new THREE.PlaneGeometry(2.4, 0.9)), mat('hangcloth', () => M({ map: stripeTex('#c8781e', '#8a2a4a'), side: THREE.DoubleSide }))); hang.position.set(0, 1.5, 0.92); g.add(hang); }
    g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); add(g);
    const pv = person(x + Math.sin(face) * 0.4, z + Math.cos(face) * 0.4, st); pv.g.rotation.y = face + Math.PI; idlers.push(pv);
    colliders.push({ x0: x - 1.5, x1: x + 1.5, z0: z - 1.5, z1: z + 1.5 });
  }
  function barrow(st, x, z, rot) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rot; const wm = mat('trestle', () => M({ map: woodTex('#8a6a48', 'trestle') }));
    const bed = new THREE.Mesh(geo('bbed', () => new THREE.BoxGeometry(1.8, 0.12, 0.9)), wm); bed.position.y = 0.75; g.add(bed);
    for (const sz of [-0.5, 0.5]) { const wh = new THREE.Mesh(geo('bwheel', () => new THREE.TorusGeometry(0.42, 0.04, 6, 16)), mat('lamppost', () => M({ color: 0x22201c }))); wh.position.set(0.2, 0.42, sz); g.add(wh); }
    for (const sz of [-0.35, 0.35]) { const h = new THREE.Mesh(geo('bhandle', () => new THREE.BoxGeometry(1.0, 0.05, 0.05)), wm); h.position.set(-1.3, 0.78, sz); g.add(h); }
    for (const bx of [-0.5, 0.1, 0.6]) { const b = basket(0.22, 0.16); b.position.set(bx, 0.89, 0); g.add(b); fillBasket(b, 0.22, 0.06, fruitCol(st)); }
    add(g); const pv = person(x - Math.cos(rot) * 1.9, z + Math.sin(rot) * 1.9, st, { kind: 'man', hat: 'bowler' }); pv.g.rotation.y = rot + Math.PI / 2; idlers.push(pv);
    colliders.push({ x0: x - 1.6, x1: x + 1.6, z0: z - 1.2, z1: z + 1.2 });
  }
  // pass 33: idle business: talkers gesture, readers hold papers, smokers puff on pipes, umbrellas go up in the rain
  const paperTex = () => canvasTex('newspaper', 64, 80, (g, w, h) => { g.fillStyle = '#ece6d4'; g.fillRect(0, 0, w, h); g.fillStyle = '#2a2620'; g.fillRect(6, 5, w - 12, 7); for (let c = 0; c < 3; c++) for (let y = 18; y < h - 4; y += 3) g.fillRect(5 + c * 19, y, 16 - ((y * 7 + c) % 5), 1); });
  function addPaper(p) { const pp = new THREE.Mesh(geo('paper', () => new THREE.PlaneGeometry(0.42, 0.52)), mat('paperm', () => M({ map: paperTex(), side: THREE.DoubleSide }))); pp.position.set(0, 1.28, 0.32); pp.rotation.x = -0.25; p.body.add(pp); p.armL.rotation.x = -1.1; p.armR.rotation.x = -1.1; p.armL.rotation.z = -0.35; p.armR.rotation.z = 0.35; p.busy = 'read'; }
  function addPipe(p) { const pm = new THREE.Mesh(geo('pipe', () => new THREE.CylinderGeometry(0.008, 0.008, 0.1, 5).rotateX(Math.PI / 2 - 0.3)), mat('pipem', () => M({ color: 0x3a2414 }))); pm.position.set(0.02, -0.07, 0.15); p.head.add(pm); const bowl = new THREE.Mesh(geo('pipebowl', () => new THREE.CylinderGeometry(0.016, 0.012, 0.03, 6)), pm.material); bowl.position.set(0.02, -0.08, 0.2); p.head.add(bowl);
    const puffs = []; for (let i = 0; i < 4; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex(), color: 0xe8e8e8, transparent: true, opacity: 0, depthWrite: false })); scene.add(sp); puffs.push({ s: sp, a: i / 4 }); }
    const wp = new THREE.Vector3(); tickers.push((t, dt) => { if (!p.g.visible) return; bowl.getWorldPosition(wp); puffs.forEach(q => { q.a += (dt || 0.016) * 0.25; if (q.a > 1) q.a -= 1; q.s.position.set(wp.x + q.a * 0.3, wp.y + q.a * 0.9, wp.z); const sc = 0.08 + q.a * 0.45; q.s.scale.set(sc, sc, 1); q.s.material.opacity = (1 - q.a) * 0.35; }); }); }
  function addUmbrella(p) { const u = new THREE.Mesh(geo('umbrella', () => new THREE.ConeGeometry(0.55, 0.22, 10, 1, true).rotateX(Math.PI)), mat('umbrellam', () => M({ color: 0x1a1a1e, side: THREE.DoubleSide, roughness: 0.5 }))); u.position.set(0, -1.05, 0.0); p.armR.add(u); const sh = new THREE.Mesh(geo('ushaft', () => new THREE.CylinderGeometry(0.008, 0.008, 0.5, 4)), dark0()); sh.position.set(0, -0.8, 0.0); p.armR.add(sh); p.armR.rotation.x = -2.9; p.carry = 'umbrella'; }
  const dark0 = () => mat('dark0', () => M({ color: 0x1b1714, roughness: 0.6 }));
  // pass 85: police of the place: London bobbies in their helmets, New York patrolmen, Sikh constables in red turbans in Hong Kong and the Straits, Egyptian police in fezzes, Japanese police with sabres; each walks a short beat
  function policeman(st, sk, x, z) { let opt = { kind: 'officer', color: '#141a2a', hat: 'kepi' }; if (sk === 'english') opt.hat = 'custodian'; else if (sk === 'american' || sk === 'sf') opt.hat = 'custodian'; else if (sk === 'hongkong' || sk === 'straits') opt = { kind: 'man', color: '#1e2a44', hat: 'pturban', skin: '#a8744c' }; else if (sk === 'portsaid' || sk === 'aden') opt = { kind: 'man', color: '#e8e4d8', hat: 'fez', skin: '#8a5a38' }; else if (sk === 'colonial') opt = { kind: 'man', color: '#e8e4d8', hat: 'pturban', skin: '#6e4428' }; else if (sk === 'japan') opt = { kind: 'man', color: '#141a2a', hat: 'kepi', skin: '#d8aa80' };
    const p = person(x, z, st, opt); if (sk === 'japan' || sk === 'french') { const sab = new THREE.Mesh(geo('sabre', () => new THREE.CylinderGeometry(0.015, 0.015, 0.8, 5)), mat('silver', () => M({ color: 0xd8d8dc, metalness: 0.9, roughness: 0.2 }))); sab.position.set(-0.22, 0.75, 0.05); sab.rotation.x = 0.4; p.body.add(sab); } else { const baton = new THREE.Mesh(geo('baton', () => new THREE.CylinderGeometry(0.02, 0.02, 0.4, 5)), mat('dark0', () => M({ color: 0x1b1714, roughness: 0.6 }))); baton.position.set(0.22, 0.85, 0.05); p.body.add(baton); }
    npcs.push(Object.assign(p, { path: [[x, z], [x + 10, z]], seg: 0, t: R(), speed: 0.45, phase: R() * 6 })); }
  // pass 86: newsboys crying the papers on the street corners of the Western cities
  function newsboy(st, x, z) { const p = person(x, z, st, { kind: 'man', hat: 'flatcap', color: pick(['#4a4038', '#3a3530']) }); p.g.scale.setScalar(0.66); const bag = new THREE.Mesh(geo('newsbag', () => new THREE.BoxGeometry(0.28, 0.3, 0.12)), mat('canvasroll', () => M({ color: 0x8a7a52, roughness: 1 }))); bag.position.set(0.18, 0.95, 0.12); p.body.add(bag); const strap = new THREE.Mesh(geo('newsstrap', () => new THREE.BoxGeometry(0.04, 0.6, 0.02)), bag.material); strap.position.set(0, 1.3, 0.16); strap.rotation.z = 0.6; p.body.add(strap); const pp = new THREE.Mesh(geo('paper', () => new THREE.PlaneGeometry(0.42, 0.52)), mat('paperm', () => M({ map: paperTex(), side: THREE.DoubleSide }))); pp.position.set(0, -0.65, 0.05); pp.scale.setScalar(0.7); p.armR.add(pp); p.g.rotation.y = R() * 6; idlers.push(p); tickers.push(t => { p.armR.rotation.x = -2.6 + Math.sin(t * 2.4 + x) * 0.3; p.head.rotation.x = -0.15; }); }
  // pass 88: couples walking arm in arm, and a mother with her children following
  function couple(st, path) { const m = person(path[0][0], path[0][1], st, { kind: 'man' }), w = person(path[0][0], path[0][1], st, { kind: 'woman' }); const sp = 0.7 + R() * 0.3, t0 = R(); npcs.push(Object.assign(m, { path: path.map(q => [q[0], q[1] - 0.35]), seg: 0, t: t0, speed: sp, phase: 0 })); npcs.push(Object.assign(w, { path: path.map(q => [q[0], q[1] + 0.35]), seg: 0, t: t0, speed: sp, phase: 0.2, carry: 'arm' })); w.armL.rotation.x = -0.5; w.armL.rotation.z = -0.6; }
  function family(st, path) { const mo = person(path[0][0], path[0][1], st, { kind: 'woman' }); const sp = 0.65, t0 = R(); npcs.push(Object.assign(mo, { path, seg: 0, t: t0, speed: sp, phase: 0 })); for (let k = 0; k < 2; k++) { const c = person(path[0][0], path[0][1], st, { kind: k ? 'woman' : 'man', hat: 'none' }); c.g.scale.setScalar(0.5 + k * 0.08); npcs.push(Object.assign(c, { path: path.map(q => [q[0] - 1.0 - k * 0.8, q[1] + (k ? 0.6 : -0.5)]), seg: 0, t: t0, speed: sp, phase: k * 2 })); } }
  function walker(st, path) { const p = person(path[0][0], path[0][1], st); if (weatherRain && (p.kind === 'man' || p.kind === 'woman') && R() < 0.7) addUmbrella(p); npcs.push(Object.assign(p, { path, seg: 0, t: R(), speed: 0.9 + R() * 0.6, phase: R() * 6 })); }
  function venueMarker(x, y, z) { const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.22), M({ color: 0xc0281a, emissive: 0xc0281a, emissiveIntensity: 0.6 })); m.position.set(x, y, z); scene.add(m); tickers.push(t => { m.rotation.y = t * 2; m.position.y = y + Math.sin(t * 3) * 0.08; }); return m; }

  // ---------- pass 3: quays, cargo, harbor craft, landmarks ----------
  function quay(st) {
    const qm = mat('quaywall', () => M({ map: stoneTex('#7e786c') }));
    box(260, 3.4, 3, qm, 0, -1.7, -2.5, false);
    box(260, 0.35, 1.1, mat('coping', () => M({ map: stoneTex('#a8a094') })), 0, 0.02, -3.6, false);
    box(260, 0.5, 0.08, mat('weed', () => M({ color: 0x2c3a2a, roughness: 1 })), 0, -1.2, -4.05, false);
    // pass 37: rope fenders on the quay face, iron ladders down to the water, buoys in the roads
    { const fm = mat('fender', () => M({ color: 0x5a4a32, roughness: 1 })), iron = mat('iron', () => M({ color: 0x1e1e1e }));
      for (let x = -91.5; x <= 96; x += 9) { const f = new THREE.Mesh(geo('fenderg', () => new THREE.CylinderGeometry(0.22, 0.22, 0.9, 8)), fm); f.position.set(x, -0.55, -4.25); add(f); box(0.02, 0.5, 0.02, fm, x, 0.0, -4.2, false); }
      for (const lx of [-63, 27, 81]) { for (const sx of [-0.25, 0.25]) box(0.05, 2.8, 0.05, iron, lx + sx, -1.2, -4.1, false); for (let k = 0; k < 9; k++) box(0.5, 0.04, 0.04, iron, lx, -2.4 + k * 0.3, -4.1, false); }
      for (let i = 0; i < 4; i++) { const bc = i % 2 ? 0xa02a1e : 0x1a1a1a; const buoy = new THREE.Group(); const can = new THREE.Mesh(geo('buoy', () => new THREE.CylinderGeometry(0.7, 0.9, 1.6, 12)), mat('buoy' + bc, () => M({ color: bc, roughness: 0.6 }))); buoy.add(can); const top = new THREE.Mesh(geo('buoytop', () => new THREE.ConeGeometry(0.5, 0.8, 10)), can.material); top.position.y = 1.2; buoy.add(top); buoy.position.set(-120 + i * 80 + rr(-10, 10), -1.0, rr(-120, -60)); scene.add(buoy); movers.push({ o: buoy, bob: R() * 6, base: -1.0 }); } }
    for (let x = -96; x <= 96; x += 9) { const b = new THREE.Mesh(geo('bollard', () => lathe([[0.001, 0], [0.26, 0], [0.22, 0.45], [0.3, 0.6], [0.28, 0.7], [0.001, 0.72]])), mat('bollardm', () => M({ color: 0x1c1c1c, metalness: 0.5, roughness: 0.5 }))); b.position.set(x, 0.2, -3.3); b.castShadow = true; add(b); }
  }
  function crane(x, z) {
    // pass 77: the quay cranes work: the jib slews between quay and ship and the load rises and falls on its rope; a man at the winch handle
    const wm = mat('cranewood', () => M({ map: woodTex('#5a4630', 'crw') })), iron = mat('iron', () => M({ color: 0x1e1e1e, metalness: 0.5, roughness: 0.5 }));
    box(3, 0.6, 3, mat('cranebase', () => M({ map: stoneTex('#8a8478') })), x, 0.3, z, true, true);
    const top = new THREE.Group(); top.position.set(x, 0.6, z); scene.add(top);
    const post = new THREE.Mesh(geo('cranepost', () => new THREE.BoxGeometry(0.5, 9, 0.5)), wm); post.position.y = 4.5; post.castShadow = true; top.add(post);
    const jib = new THREE.Mesh(geo('cranejib', () => new THREE.BoxGeometry(0.35, 11, 0.35)), wm); jib.position.set(0, 6.4, -3.2); jib.rotation.x = 0.7; jib.castShadow = true; top.add(jib);
    const winch = new THREE.Mesh(geo('cranewinch', () => new THREE.CylinderGeometry(0.35, 0.35, 0.9, 10).rotateZ(Math.PI / 2)), iron); winch.position.set(0, 1.2, 0.6); top.add(winch);
    const rope = new THREE.Mesh(geo('cranerope', () => new THREE.CylinderGeometry(0.03, 0.03, 1, 4).translate(0, -0.5, 0)), iron); rope.position.set(0, 10.3, -7.2); top.add(rope);
    const load = new THREE.Group(); const cr = new THREE.Mesh(geo('craneload', () => new THREE.BoxGeometry(1.2, 0.7, 0.9)), mat('crate', () => M({ map: woodTex('#9a7a52', 'cr') }))); load.add(cr); const net = new THREE.Mesh(geo('cranesling', () => new THREE.ConeGeometry(0.75, 0.9, 4, 1, true)), mat('rope', () => M({ color: 0xb8a070 }))); net.position.y = 0.75; net.rotation.y = Math.PI / 4; load.add(net); top.add(load);
    const man = person(x + 0.9, z + 0.9, { fam: 'western', cloth: ['#3a3226'] }, { kind: 'man', hat: 'navycap' }); man.g.rotation.y = -Math.PI / 2; man.armR.rotation.x = -1.2; idlers.push(man);
    const ph = R() * 30; tickers.push(t => { const c = (t + ph) % 30, f = c < 15 ? c / 15 : 2 - c / 15, ease = f * f * (3 - 2 * f); top.rotation.y = -0.9 + ease * 1.8; const drop = 2.5 + Math.abs(Math.sin(c / 30 * Math.PI * 2)) * 5.5; rope.scale.y = drop; load.position.set(0, 10.3 - drop - 0.8, -7.2); load.rotation.y = Math.sin(t * 0.7) * 0.2; winch.rotation.x = t * 1.5; man.armR.rotation.x = -1.2 + Math.sin(t * 3) * 0.5; });
  }
  function cargo(st, x, z) {
    const k = R();
    if (st.fam === 'egypt' || st.fam === 'aden') { if (k < 0.5) { const c = new THREE.Mesh(geo('coal', () => { const g = new THREE.ConeGeometry(2.4, 1.8, 14, 4); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y > 0.85) continue; const n = Math.sin(i * 12.9898) * 43758.5453; const r = 1 + ((n - Math.floor(n)) - 0.5) * 0.22; p.setX(i, p.getX(i) * r); p.setZ(i, p.getZ(i) * r); p.setY(i, y + ((n * 7 - Math.floor(n * 7)) - 0.5) * 0.12); } g.computeVertexNormals(); return g; }), mat('coalm', () => M({ color: 0x34343a, roughness: 0.62, metalness: 0.25, flatShading: true }))); c.position.set(x, 0.9, z); c.castShadow = true; add(c); colliders.push({ x0: x - 2, x1: x + 2, z0: z - 2, z1: z + 2 }); return; } }
    if (k < 0.4) { // sacks
      const sm = mat('sack', () => M({ color: 0xb8a078, roughness: 1 })); for (let i = 0; i < 9; i++) { const s = new THREE.Mesh(geo('sackg', () => new THREE.CapsuleGeometry(0.28, 0.5, 4, 8).rotateZ(Math.PI / 2)), sm); s.position.set(x + (i % 3) * 0.75 - 0.75, 0.3 + Math.floor(i / 3) * 0.48, z + (Math.floor(i / 3) % 2) * 0.2); s.scale.set(1, 0.75, 1); s.castShadow = true; add(s); } colliders.push({ x0: x - 1.3, x1: x + 1.3, z0: z - 0.6, z1: z + 0.8 });
    } else if (k < 0.75) { // bales or tea chests
      const tea = st.fam === 'straits' || st.fam === 'hongkong' || st.fam === 'colonial'; const bm = tea ? mat('teachest', () => M({ map: canvasTex('teac', 32, 32, (g, w, h) => { g.fillStyle = '#a07a4a'; g.fillRect(0, 0, w, h); g.fillStyle = '#5a3a1a'; g.font = 'bold 10px serif'; g.fillText('茶', 10, 20); g.strokeStyle = '#6a4a2a'; g.strokeRect(1, 1, w - 2, h - 2); }) })) : mat('bale', () => M({ color: 0xd8ccae, roughness: 1 }));
      for (let i = 0; i < 6; i++) box(0.9, 0.75, 0.9, bm, x + (i % 3) * 0.95 - 0.95, 0.38 + Math.floor(i / 3) * 0.76, z, true); if (!tea) for (let i = 0; i < 3; i++) box(0.95, 0.06, 0.94, trimMat('#5a4a3a'), x + i * 0.95 - 0.95, 0.45, z, false);
      colliders.push({ x0: x - 1.5, x1: x + 1.5, z0: z - 0.5, z1: z + 0.5 });
    } else { crate(x, z, 1.1); crate(x + 1.3, z, 0.9); barrel(x - 1.3, z + 0.3); }
  }
  function felucca(x, z, rot) {
    const g = new THREE.Group(); const hm = M({ color: 0x6a4a2e });
    const h = new THREE.Mesh(new THREE.CapsuleGeometry(0.9, 6, 4, 10).rotateZ(Math.PI / 2), hm); h.scale.set(1, 0.5, 0.8); g.add(h);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 6, 6), hm); mast.position.set(1, 3, 0); g.add(mast);
    const sh = new THREE.Shape(); sh.moveTo(-4, 0.5); sh.lineTo(4.5, 7.5); sh.lineTo(2, 0.8); sh.closePath();
    const sail = new THREE.Mesh(new THREE.ShapeGeometry(sh), M({ color: 0xece4d0, side: THREE.DoubleSide })); sail.position.set(0, 0.6, 0.05); g.add(sail);
    g.position.set(x, -1.2, z); g.rotation.y = rot; g.traverse(o => o.castShadow = true); scene.add(g); movers.push({ o: g, bob: R() * 6, base: -1.2 });
  }
  function outrigger(x, z, rot) {
    const g = new THREE.Group(); const hm = M({ color: 0x5a4028 });
    const h = new THREE.Mesh(new THREE.CapsuleGeometry(0.35, 6, 4, 8).rotateZ(Math.PI / 2), hm); g.add(h);
    const fl = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 4, 4, 6).rotateZ(Math.PI / 2), hm); fl.position.z = 2.2; g.add(fl);
    for (const sx of [-1.2, 1.2]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.4, 5).rotateX(Math.PI / 2), hm); b.position.set(sx, 0.35, 1.1); g.add(b); }
    const sail = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 3.6), M({ color: 0xc8a878, side: THREE.DoubleSide })); sail.position.set(0, 2.2, 0); sail.rotation.y = Math.PI / 2 + 0.3; g.add(sail);
    g.position.set(x, -1.2, z); g.rotation.y = rot; scene.add(g); movers.push({ o: g, bob: R() * 6, base: -1.2 });
  }
  function sampan(x, z, rot) {
    const g = new THREE.Group(); const hm = M({ color: 0x6a5038 });
    const h = new THREE.Mesh(new THREE.BoxGeometry(5, 0.6, 1.6), hm); g.add(h);
    const roof = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 2.2, 10, 1, true, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2), M({ color: 0x8a7048, side: THREE.DoubleSide })); roof.rotation.set(0, Math.PI / 2, 0); roof.position.set(0.3, 0.3, 0); g.add(roof);
    const p = person(0, 0, { fam: 'straits', cloth: ['#3a4a6a'] }, { kind: 'tunic' }); scene.remove(p.g); p.g.position.set(-2.1, 0.3, 0); p.g.scale.setScalar(0.95); g.add(p.g);
    g.position.set(x, -1.2, z); g.rotation.y = rot; scene.add(g); movers.push({ o: g, bob: R() * 6, base: -1.2 });
  }
  function harborCraft(st) {
    const f = st.fam;
    for (let i = 0; i < 6; i++) { const x = rr(-110, 110), z = rr(-70, -22), r = R() * 6;
      if (f === 'egypt' || f === 'aden' || f === 'levant') felucca(x, z, r);
      else if (f === 'colonial') outrigger(x, z, r);
      else if (f === 'straits' || f === 'hongkong' || f === 'japan') sampan(x, z, r);
      else rowboat(x, z, r);
      if (f === 'hongkong' || f === 'japan' || f === 'straits' || f === 'egypt') { const lt = new THREE.Sprite(nightMat('boatlantern', 0xffa040, 0.95, true)); lt.position.set(x, 0.6, z); lt.scale.setScalar(1.6); scene.add(lt); movers.push({ o: lt, bob: R() * 6, base: 0.6 }); } }
  }
  function tower(x, z, w, h, m, top, clock) {
    box(w, h, w, m, x, h / 2, z, true, x > -56 && x < 56 && z < 64);
    box(w + 0.6, 0.6, w + 0.6, trimMat('#d8d0c0'), x, h, z, true);
    if (clock) for (const [dx, dz, ry] of [[0, -w / 2 - 0.06, Math.PI], [0, w / 2 + 0.06, 0], [-w / 2 - 0.06, 0, -Math.PI / 2], [w / 2 + 0.06, 0, Math.PI / 2]]) { const c = new THREE.Mesh(geo('clockface', () => new THREE.CircleGeometry(w * 0.32, 24)), mat('clockm', () => M({ map: canvasTex('clock', 128, 128, (g) => { g.fillStyle = '#f2ecd8'; g.beginPath(); g.arc(64, 64, 62, 0, 7); g.fill(); g.strokeStyle = '#1a1a1a'; g.lineWidth = 6; g.stroke(); for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; g.fillStyle = '#1a1a1a'; g.fillRect(64 + Math.sin(a) * 50 - 3, 64 - Math.cos(a) * 50 - 3, 6, 6); } g.lineWidth = 5; g.beginPath(); g.moveTo(64, 64); g.lineTo(64, 26); g.moveTo(64, 64); g.lineTo(92, 70); g.stroke(); }) }))); c.position.set(x + dx, h - w * 0.6, z + dz); c.rotation.y = ry; add(c); }
    if (top === 'spire') { const s = new THREE.Mesh(new THREE.ConeGeometry(w * 0.62, h * 0.7, 8), mat('slate', () => M({ color: 0x4b5058 }))); s.position.set(x, h + h * 0.35 + 0.3, z); s.castShadow = true; add(s); }
    else if (top === 'pyramid') { const s = new THREE.Mesh(new THREE.ConeGeometry(w * 0.75, w * 1.2, 4).rotateY(Math.PI / 4), mat('slate', () => M({ color: 0x4b5058 }))); s.position.set(x, h + w * 0.6 + 0.3, z); add(s); }
    else if (top === 'dome') { const s = new THREE.Mesh(new THREE.SphereGeometry(w * 0.55, 18, 9, 0, Math.PI * 2, 0, Math.PI / 2), m); s.position.set(x, h + 0.3, z); add(s); }
    else if (top === 'crenel') { for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { const a = [[-1, 0], [1, 0], [0, -1], [0, 1]][i]; const off = (j - 1) * w / 3; box(0.9, 1.2, 0.9, m, x + (a[0] ? a[0] * w / 2 : off), h + 0.9, z + (a[1] ? a[1] * w / 2 : off), true); } }
    else if (top === 'lantern') { const l = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.35, w * 0.35, 3, 8), glow('lighthouse', 0xfff4d0, 0xfff0b0, 3.0)); l.position.set(x, h + 1.8, z); add(l); const c = new THREE.Mesh(new THREE.ConeGeometry(w * 0.45, 2, 8), trimMat('#2a2a2a')); c.position.set(x, h + 4.2, z); add(c);
      // pass 22: a turning beam from the lantern after dark
      const bg = new THREE.Group(); bg.position.set(x, h + 1.8, z); const bm = nightMat('lhbeam', 0xfff2c8, 0.16); bm.side = THREE.DoubleSide;
      for (const sgn of [1, -1]) { const cone = new THREE.Mesh(geo('lhcone', () => new THREE.ConeGeometry(9, 300, 16, 1, true).translate(0, -150, 0).rotateZ(Math.PI / 2)), bm); cone.rotation.y = sgn > 0 ? 0 : Math.PI; cone.rotation.z = -0.02; bg.add(cone); }
      scene.add(bg); tickers.push(t => { bg.rotation.y = t * 0.45; }); }
  }
  function mountain(x, z, r, h, col, snow, seed, sq = 1) {
    scene.userData.ridge = true;
    const g = new THREE.ConeGeometry(r, h, 28, 6); const p = g.attributes.position; const rnd = mulberry32(seed || 7);
    for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y > h / 2 - 0.01) continue; const t = (h / 2 - y) / h; const a = Math.atan2(p.getZ(i), p.getX(i)); const n = 1 + 0.12 * Math.sin(a * 3 + seed) + 0.08 * Math.sin(a * 7 + seed * 2) + (rnd() - 0.5) * 0.06; p.setX(i, p.getX(i) * n); p.setZ(i, p.getZ(i) * n); p.setY(i, y + (rnd() - 0.5) * h * 0.04 * t); }
    g.computeVertexNormals(); const m = new THREE.Mesh(g, mat('mtn' + col, () => M({ color: col, roughness: 1, flatShading: true }))); m.position.set(x, h / 2 - 2, z); m.scale.z = sq; m.castShadow = false; m.receiveShadow = false; add(m);
    if (snow) { const c = new THREE.Mesh(new THREE.ConeGeometry(r * snow * 1.02, h * snow, 28, 1, true), mat('mtnsnow', () => M({ color: 0xf2f4f8, roughness: 0.8, side: THREE.DoubleSide }))); c.position.set(x, h - 2 - h * snow / 2 + 0.2, z); c.scale.z = sq; add(c); }
  }
  function ridge(x0, x1, z, hmin, hmax, col, seed) { scene.userData.ridge = true; const rnd = mulberry32(seed); for (let x = x0; x <= x1; x += (x1 - x0) / 7) { const h = hmin + rnd() * (hmax - hmin); mountain(x + (rnd() - 0.5) * 30, z + 120 + (rnd() - 0.5) * 40, h * 1.7, h * 1.15, col, 0, Math.floor(rnd() * 99), Math.min(0.5, (z - 60) / (h * 1.7))); } }
  function landmark(nid, st) { FAR = 0.3; try { landmarkInner(nid, st); } finally { FAR = 0; } }
  function landmarkInner(nid, st) {
    const stone = mat('lmstone', () => M({ map: stoneTex('#c8c0ae') })), white = mat('lmwhite', () => M({ map: plasterTex('#f0ebe0') })), brick = mat('lmbrick', () => M({ map: brickTex('#8a4b38') }));
    switch (nid) {
      case 'portsaid': box(4, 1.2, 160, stone, -84, -0.6, -80, true); tower(-84, -150, 5, 50, mat('concrete', () => M({ map: plasterTex('#d8d2c4') })), 'lantern'); break; // lighthouse of 1869 on the breakwater
      case 'calais': box(4, 1.2, 120, stone, -80, -0.6, -60, true); tower(-80, -110, 4, 26, white, 'lantern'); break;
      case 'colombo': tower(-38, 66, 4, 26, white, 'lantern', true); break; // clock tower lighthouse, 1857
      case 'singapore': tower(34, 96, 5, 22, white, 'spire'); box(12, 12, 26, white, 34, 6, 112, true); break; // St Andrew's Cathedral
      case 'southampton': { box(14, 10, 5, stone, 0, 5, 66, true); box(4, 5, 5.2, mat('archdark', () => M({ color: 0x1a1612 })), 0, 2.5, 66, false); for (let i = 0; i < 7; i++) box(1, 1.2, 5, stone, -6 + i * 2, 10.6, 66, true); break; } // the Bargate
      case 'london': { const dm = new THREE.Mesh(new THREE.SphereGeometry(18, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat('stpauls', () => M({ color: 0x9aa0a0 }))); dm.position.set(60, 40, 260); add(dm); box(40, 40, 40, stone, 60, 20, 260, false); tower(60, 260, 4, 66, stone, 'pyramid'); break; } // St Paul's
      case 'boulogne': tower(30, 120, 10, 30, stone, 'dome'); break;
      case 'amiens': { box(40, 40, 90, stone, 0, 20, 170, true); tower(0, 126, 6, 60, stone, 'spire'); tower(-14, 124, 7, 50, stone, 'crenel'); tower(14, 124, 7, 50, stone, 'crenel'); break; } // cathedral
      case 'paris': { // Eiffel Tower, completed 1889
        const im = mat('eiffel2', () => M({ color: 0x6a4a3a, metalness: 0.3, roughness: 0.7, side: THREE.DoubleSide, alphaTest: 0.4, map: canvasTex('lattice', 64, 64, (g, w, h) => { g.clearRect(0, 0, w, h); g.strokeStyle = '#ffffff'; g.lineWidth = 3; g.strokeRect(1, 1, w - 2, h - 2); g.lineWidth = 2; g.beginPath(); g.moveTo(0, 0); g.lineTo(w, h); g.moveTo(w, 0); g.lineTo(0, h); g.stroke(); }, [2, 8]) })); const ex = -70, ez = 300; // pass 45: open lattice ironwork and the arches under the first platform
        for (const [ax, az, ry] of [[0, -14, 0], [0, 14, 0], [-14, 0, Math.PI / 2], [14, 0, Math.PI / 2]]) { const arch = new THREE.Mesh(new THREE.TorusGeometry(12, 0.8, 6, 20, Math.PI), mat('eiffelsolid', () => M({ color: 0x6a4a3a, metalness: 0.3, roughness: 0.7 }))); arch.position.set(ex + ax, 42, ez + az); arch.rotation.y = ry; arch.scale.y = 0.9; add(arch); }
        for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const leg = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 3, 60, 4), im); leg.position.set(ex + sx * 14, 28, ez + sz * 14); leg.rotation.set(sz * 0.28, 0, -sx * 0.28); add(leg); }
        box(36, 2, 36, im, ex, 56, ez, false); const mid = new THREE.Mesh(new THREE.CylinderGeometry(4, 12, 60, 4).rotateY(Math.PI / 4), im); mid.position.set(ex, 86, ez); add(mid); box(14, 1.6, 14, im, ex, 116, ez, false);
        const top = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 4, 150, 4).rotateY(Math.PI / 4), im); top.position.set(ex, 191, ez); add(top); break; }
      case 'brindisi': { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.85, 18, 16), mat('marble', () => M({ color: 0xe8e2d4 }))); c.position.set(46, 9.4, 12); c.castShadow = true; add(c); box(2.4, 0.8, 2.4, stone, 46, 0.4, 12, true, true); box(2.2, 1, 2.2, mat('marble', () => M({ color: 0xe8e2d4 })), 46, 19, 12, true); break; } // Roman column
      case 'newyork': { const bm = mat('bridge', () => M({ map: stoneTex('#a89a84') })); for (const bx of [-260, -60]) { box(14, 84, 12, bm, bx, 42, -520, false); box(14, 18, 12.5, mat('archdark', () => M({ color: 0x1a1612 })), bx, 60, -520, false); } box(500, 3, 10, mat('iron', () => M({ color: 0x1e1e1e })), -160, 40, -520, false); { const cab = [], susp = []; const sag = (x0, x1, y0, y1, dip, z) => { for (let k = 0; k < 24; k++) { const a = k / 24, b = (k + 1) / 24; const f = (u) => y0 + (y1 - y0) * u - dip * 4 * u * (1 - u); cab.push(x0 + (x1 - x0) * a, f(a), z, x0 + (x1 - x0) * b, f(b), z); if (k % 2 === 0) susp.push(x0 + (x1 - x0) * a, f(a), z, x0 + (x1 - x0) * a, 41.5, z); } }; for (const z of [-524, -516]) { sag(-260, -60, 84, 84, 38, z); sag(-60, 90, 84, 42, 10, z); sag(-410, -260, 42, 84, 10, z); } const lm2 = new THREE.LineBasicMaterial({ color: 0x3a3a3a }); const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.Float32BufferAttribute(cab, 3)); scene.add(new THREE.LineSegments(cg, lm2)); const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(susp, 3)); scene.add(new THREE.LineSegments(sg, lm2)); } /* pass 45: main cables and suspenders */ for (let i = 0; i < 26; i++) box(rr(20, 40), rr(14, 60), 20, mat('mnh' + (i % 3), () => M({ color: ['#6a5a50', '#7a6a5e', '#5a4e48'][i % 3] })), -420 + i * 32, 10, -720, false); break; } // Brooklyn Bridge and Manhattan
      case 'jerusalem': { tower(-46, -14, 9, 24, stone, 'crenel'); const oct = new THREE.Mesh(new THREE.CylinderGeometry(14, 14, 11, 8), mat('domerock2', () => M({ map: canvasTex('domerockt', 256, 64, (g, w, h) => { g.fillStyle = '#3a6a9a'; g.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 8) for (let y = 0; y < h; y += 8) { g.fillStyle = (x + y) % 16 ? 'rgba(255,255,255,0.12)' : 'rgba(20,40,80,0.25)'; g.fillRect(x + 1, y + 1, 6, 6); } g.fillStyle = '#e8e0c8'; g.fillRect(0, h - 12, w, 12); for (let x = 6; x < w; x += 16) { g.fillStyle = '#1a2a3a'; g.beginPath(); g.arc(x + 4, 22, 4, Math.PI, 0); g.fillRect(x, 22, 8, 14); g.fill(); } }, [2, 1]) }))); oct.position.set(90, 22, -170); add(oct); box(110, 16.6, 80, stone, 90, 8.3, -170, false); /* the Temple Mount platform beneath the Dome */ const dm = new THREE.Mesh(new THREE.SphereGeometry(8, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat('gold', () => M({ color: 0xc8a040, metalness: 0.8, roughness: 0.3 }))); dm.position.set(90, 33, -170); add(dm); box(18, 6, 18, stone, 90, 30, -170, false); break; } // Tower of David; Dome of the Rock
      case 'chicago': tower(0, 150, 14, 80, stone, 'pyramid', true); break; // Board of Trade
      case 'montreal': { tower(14, 130, 8, 50, stone, 'pyramid'); tower(36, 130, 8, 50, stone, 'pyramid'); box(14, 30, 30, stone, 25, 15, 140, true); break; } // Notre-Dame
      case 'bombay': tower(0, 130, 8, 70, mat('lmbuff', () => M({ map: stoneTex('#c8b48a') })), 'spire', true); break; // Rajabai Tower, 1878
      case 'calcutta': tower(-30, 140, 7, 40, white, 'dome'); break;
      case 'liverpool': case 'queenstown': case 'havre': tower(20, 130, 6, 34, stone, 'spire'); break;
      case 'aden': ridge(-320, 320, 380, 230, 320, '#4a3a32', 11); break; // the volcanic crater rim behind Steamer Point
      case 'suez': ridge(-480, 160, 460, 200, 300, '#9a7a5a', 23); break; // Jebel Ataqa above Suez
      case 'yokohama': mountain(1250, -160, 700, 300, '#5a6a80', 0.26, 3); ridge(-260, 300, 360, 90, 150, '#3a5a3a', 5); break; // Mount Fuji seen across the bay; the Bluff
      case 'hongkong': tower(0, 66, 3.2, 24, white, 'spire', true); ridge(-340, 340, 360, 280, 380, '#3e5a3a', 31); break; // Pedder Street clock tower, 1862; Victoria Peak
      case 'sanfrancisco': ridge(-260, 260, 320, 110, 170, '#7a7a5a', 41); for (let i = 0; i < 40; i++) { const hz = rr(110, 300), hh = rr(6, 10); box(rr(6, 10), hh, rr(6, 9), mat('sfh' + (i % 3), () => M({ color: ['#d8c9a0', '#c8c4b8', '#e0d0b8'][i % 3] })), rr(-170, 170), hh / 2, hz, false); } break; // the city's hills
      case 'vancouver': mountain(-120, 520, 260, 220, '#4a5a6a', 0.3, 9); mountain(120, 560, 300, 260, '#4a5a6a', 0.32, 13); mountain(320, 520, 240, 200, '#4a5a6a', 0.3, 17); break; // the North Shore mountains
      case 'penang': { ridge(-300, 300, 380, 240, 330, '#3a5a36', 51); const fm = mat('fortbrick', () => M({ map: brickTex('#9a6a4a') })); const fx = 98, fz = -2; for (const [w, d, ox, oz] of [[30, 2, 0, -15], [30, 2, 0, 15], [2, 30, -15, 0], [2, 30, 15, 0]]) box(w, 4.5, d, fm, fx + ox, 2.25, fz + oz, true, true); for (const [ox, oz] of [[-15, -15], [15, -15], [-15, 15], [15, 15]]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(3, 3.4, 5, 5), fm); b.position.set(fx + ox, 2.5, fz + oz); b.castShadow = true; add(b); } const fp = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.2, 16, 6), mat('lamppost', () => M({ color: 0x22201c }))); fp.position.set(fx, 8, fz); add(fp); break; } // Fort Cornwallis and its flagstaff; Penang Hill
      case 'cairo': { // the Citadel and Sultan Hasan behind the street; across the line, fields and palms, and far off the Pyramids
        cairoSkyline(1, 0, 0, 0);
        const fl = new THREE.Mesh(new THREE.PlaneGeometry(2600, 1400), M({ color: 0x8a9a5a, roughness: 1 })); fl.rotation.x = -Math.PI / 2; fl.position.set(0, -0.05, -730); scene.add(fl);
        for (let i = 0; i < 40; i++) palm(rr(-400, 400), rr(-420, -60), rr(0.9, 1.2));
        FAR = 0.12; farPyramids(-260, -1300, 0.22); FAR = 0.3; break; }
      case 'alexandria': { // Pompey's Pillar on its hill; the fort on the point across the harbour
        const hill = new THREE.Mesh(new THREE.SphereGeometry(40, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat('ahill', () => M({ color: 0xc0aa82, roughness: 1 }))); hill.scale.set(1.2, 0.35, 1); hill.position.set(70, 0, 170); add(hill);
        const gr = mat('pgranite', () => M({ color: 0x9a7a6a, roughness: 0.6 })); const col = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.45, 20.5, 16), gr); col.position.set(70, 14 + 10.25, 170); add(col); box(4, 2, 4, gr, 70, 14 + 21.5, 170, false); box(4.4, 3, 4.4, stone, 70, 12.5, 170, false);
        const fm = mat('qaitbay', () => M({ map: stoneTex('#c8b48e') })); box(60, 14, 40, fm, -220, 7, -300, false); for (const [fx, fz] of [[-250, -320], [-190, -320], [-250, -280], [-190, -280]]) { const t2 = new THREE.Mesh(new THREE.CylinderGeometry(5, 5.5, 18, 10), fm); t2.position.set(fx, 9, fz); add(t2); } box(18, 24, 18, fm, -220, 12, -300, false);
        break; }
      case 'jaffa': { const hill = new THREE.Mesh(new THREE.SphereGeometry(90, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat('jhill', () => M({ color: 0xb09870, roughness: 1 }))); hill.scale.set(0.9, 0.45, 1.1); hill.position.set(-230, -2, 40); add(hill); for (let i = 0; i < 40; i++) { const a = R() * Math.PI * 2, rr2 = R() * 70; const hx = -230 + Math.cos(a) * rr2 * 0.8, hz = 40 + Math.sin(a) * rr2 * 1.0; const hy = 40 * Math.sqrt(Math.max(0, 1 - (rr2 / 90) ** 2)) - 2; box(rr(6, 10), rr(5, 9), rr(6, 10), mat('jh' + (i % 3), () => M({ map: stoneTex(['#d8ccb0', '#c8b898', '#e0d4bc'][i % 3]) })), hx, hy + 2, hz, false); } tower(-200, -30, 4, 18, white, 'lantern'); for (let i = 0; i < 9; i++) { const rk = new THREE.Mesh(new THREE.DodecahedronGeometry(rr(2, 5), 0), mat('reef', () => M({ color: 0x3a3430, flatShading: true }))); rk.position.set(rr(-90, 40), -0.5, rr(-110, -80)); rk.scale.y = 0.6; add(rk); } break; } // old Jaffa on its hill, the lighthouse of 1865, the reef that kept steamers offshore
      case 'gibraltar': { // the Rock rises east of the town; the Moorish Castle tower on its lower slope
        scene.userData.ridge = true; // west face of the Rock seen from the bay: sheer at the north end (left), a long crest, a slope down to Europa Point
        const pr = [[-500, 0], [-470, 330], [-430, 405], [-360, 418], [-280, 400], [-190, 420], [-100, 395], [-10, 380], [90, 330], [200, 250], [310, 160], [430, 60], [520, 0]]; // u = metres south of the north face
        const prof = (u) => { for (let k = 1; k < pr.length; k++) if (u <= pr[k][0]) { const [u0, h0] = pr[k - 1], [u1, h1] = pr[k]; return h0 + (h1 - h0) * (u - u0) / (u1 - u0); } return 0; };
        const rg = new THREE.PlaneGeometry(1040, 320, 70, 18).rotateX(-Math.PI / 2); const rp = rg.attributes.position; const rn = mulberry32(17);
        for (let i = 0; i < rp.count; i++) { const px = rp.getX(i), pz = rp.getZ(i); const u = -px - 10; const c = Math.max(0, 1 - Math.pow(Math.abs(pz) / 160, 1.7)); rp.setY(i, Math.max(-2, prof(u) * c * (0.94 + rn() * 0.1))); }
        rg.computeVertexNormals(); const rock = new THREE.Mesh(rg, mat('rockgib', () => M({ color: 0xb4ae9a, roughness: 1, flatShading: true }))); rock.position.set(-40, -2, 520); add(rock);
        tower(-60, 150, 11, 17, stone, 'crenel'); break; }
      case 'malta': { // Valletta's bastions above the Grand Harbour, a spire and a church dome; Fort St Angelo across the water
        const ms = mat('lmmalta', () => M({ map: stoneTex('#d6c08e') }));
        for (const [bx, bw] of [[-80, 100], [50, 120]]) { const w = new THREE.Mesh(new THREE.BoxGeometry(bw, 38, 14), ms); w.position.set(bx, 19, 150); w.rotation.x = -0.14; w.castShadow = true; add(w); box(bw, 1.6, 2.4, ms, bx, 38.6, 145, true); }
        for (let i = 0; i < 18; i++) { const hh = rr(8, 14); box(rr(10, 18), hh, rr(10, 16), ms, rr(-120, 120), 38 + hh / 2, rr(166, 200), false); }
        tower(-30, 196, 15, 62, ms, 'dome'); tower(46, 190, 6, 60, ms, 'spire');
        box(70, 14, 40, ms, -170, 6, -230, false); tower(-160, -240, 12, 22, ms, 'crenel'); break; }
      default: break;
    }
  }
  function sidewalk(st, rowZ) {
    if (st.ground === 'cobble' || st.fam === 'western' || st.fam === 'english' || st.fam === 'hongkong') { box(120, 0.16, 4, (weatherRain ? mat('pavewet', () => M({ map: stoneTex('#9a948a'), color: 0x9a9a9a, roughness: 0.3, metalness: 0.15 })) : mat('pave', () => M({ map: stoneTex('#9a948a') }))), 0, 0.08, rowZ - 2, false); box(120, 0.2, 0.3, mat('kerb', () => M({ color: 0x8a8478 })), 0, 0.1, rowZ - 4, false); }
  }

  // ---------- pass 7: foam along quays and ship wakes ----------
  function foamMat(speed = 0.3) {
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: true,
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { t: { value: 0 }, sp: { value: speed }, night: { value: 0 } }]),
      vertexShader: 'varying vec2 vU; \n#include <fog_pars_vertex>\n void main(){ vU = uv; vec4 mvPosition = modelViewMatrix*vec4(position,1.0); gl_Position = projectionMatrix*mvPosition; \n#include <fog_vertex>\n }',
      fragmentShader: 'uniform float t; uniform float sp; uniform float night; varying vec2 vU; \n#include <fog_pars_fragment>\n float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); } float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); } void main(){ vec2 q = vec2(vU.x*60.0 - t*sp*3.0, vU.y*4.0 + sin(vU.x*30.0+t)*0.3); float f = n(q*1.7)*0.6 + n(q*4.1)*0.4; float edge = smoothstep(0.0,0.25,vU.y)*smoothstep(1.0,0.5,vU.y); float a = smoothstep(0.45,0.8,f)*edge*0.8; gl_FragColor = vec4(vec3(0.95,0.97,1.0)*mix(1.0,0.25,night), a); \n#include <fog_fragment>\n }' });
    tickers.push(tt => { m.uniforms.t.value = tt; if (sky) m.uniforms.night.value = sky.material.uniforms.night.value; });
    return m;
  }
  function quayFoam() { const f = new THREE.Mesh(new THREE.PlaneGeometry(260, 1.6), foamMat(0.15)); f.rotation.x = -Math.PI / 2; f.position.set(0, -1.32, -4.75); scene.add(f); }
  function shipWake(len, beam, wy) {
    const fm = foamMat(1.2);
    for (const sz of [-1, 1]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(len * 1.6, 5, 1, 1), fm); w.rotation.x = -Math.PI / 2; w.position.set(-len * 0.35, wy + 0.08, sz * (beam / 2 + 2.2)); w.rotation.z = sz * 0.03; scene.add(w); }
    const aft = new THREE.Mesh(new THREE.PlaneGeometry(260, beam * 1.4), fm); aft.rotation.x = -Math.PI / 2; aft.position.set(-len / 2 - 130, wy + 0.06, 0); scene.add(aft);
    const bow = new THREE.Mesh(new THREE.PlaneGeometry(10, beam * 1.3), foamMat(2.0)); bow.rotation.x = -Math.PI / 2; bow.position.set(len / 2 - 2, wy + 0.1, 0); scene.add(bow);
    // pass 60: the spreading V of the wake astern, about 19 degrees either side of the track
    const vm = foamMat(0.8); for (const sz of [-1, 1]) { const arm = new THREE.Mesh(new THREE.PlaneGeometry(320, 3.5), vm); arm.rotation.x = -Math.PI / 2; arm.rotation.z = sz * 0.34; arm.position.set(-len / 2 - 150, wy + 0.07, sz * (150 * Math.tan(0.34) + beam / 2)); scene.add(arm); }
  }

  // ---------- pass 8: street wear, gutters, puddles, ground patches ----------
  function decal(w, d, m, x, z, rot = 0, y = 0.012) { const q = new THREE.Mesh(new THREE.PlaneGeometry(w, d), m); q.rotation.x = -Math.PI / 2; q.rotation.z = rot; q.position.set(x, y, z); q.receiveShadow = true; add(q); return q; }
  function streetDetail(st, rowZ, station) {
    const paved = st.ground === 'cobble';
    const wearM = mat('wear' + paved, () => new THREE.MeshStandardMaterial({ transparent: true, depthWrite: false, roughness: 1, map: canvasTex('wear' + paved, 256, 64, (g, w, h) => { g.clearRect(0, 0, w, h); for (let i = 0; i < 400; i++) { const y = h / 2 + (R() - 0.5) * h * 0.8 * Math.abs(R() - 0.5) * 2; g.fillStyle = `rgba(${paved ? '30,26,22' : '60,40,25'},${0.05 + R() * 0.08})`; g.fillRect(R() * w, y, 2 + R() * 10, 1 + R() * 2); } for (const yy of [h * 0.38, h * 0.62]) { g.fillStyle = `rgba(20,16,12,${paved ? 0.18 : 0.25})`; g.fillRect(0, yy, w, 2); } }, [8, 1]) }));
    decal(120, 6, wearM, 0, 9.2); decal(56, 5, wearM, 0, 36, Math.PI / 2);
    if (paved) { const gm = mat('gutter', () => M({ color: 0x2a2a28, roughness: 0.3, metalness: 0.2 })); decal(120, 0.35, gm, 0, rowZ - 4.35, 0, 0.015);
      for (let x = -50; x <= 50; x += 18) { const dc = new THREE.Mesh(geo('drain', () => new THREE.CircleGeometry(0.35, 14)), mat('drainm', () => M({ color: 0x1e1e1e, metalness: 0.6, roughness: 0.5 }))); dc.rotation.x = -Math.PI / 2; dc.position.set(x + 3, 0.018, 10.5); add(dc); } }
    const wet = st === STY.english || st === STY.french || st === STY.stone || st === STY.sf || weatherRain > 0;
    if (wet) { const pm = mat('puddle', () => M({ color: 0x6a7880, roughness: 0.06, metalness: 0.15 })); for (let i = 0; i < 9; i++) { const pd = new THREE.Mesh(geo('puddle' + (i % 3), () => new THREE.CircleGeometry(1, 18)), pm); pd.rotation.x = -Math.PI / 2; pd.scale.set(rr(0.6, 1.8), rr(0.4, 1.0), 1); pd.position.set(rr(-48, 48), 0.016, rr(5, 13)); add(pd); const gl2 = new THREE.Mesh(geo('puddle' + (i % 3), () => new THREE.CircleGeometry(1, 18)), nightMat('puddleglow', 0xffb060, 0.35 + weatherRain * 0.3)); gl2.rotation.x = -Math.PI / 2; gl2.scale.copy(pd.scale).multiplyScalar(0.8); gl2.position.set(pd.position.x, 0.02, pd.position.z); gl2.renderOrder = 2; scene.add(gl2); } } /* pass 66: puddles catch the lamplight after dark */
    if (!paved) { const pm2 = (k, c) => mat('patch' + k, () => new THREE.MeshStandardMaterial({ transparent: true, depthWrite: false, roughness: 1, map: canvasTex('patch' + k, 128, 128, (g, w, h) => { const gr = g.createRadialGradient(64, 64, 4, 64, 64, 62); gr.addColorStop(0, c); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }) }));
      for (let i = 0; i < 22; i++) decal(rr(3, 9), rr(2, 6), pm2(i % 2, i % 2 ? 'rgba(40,28,16,0.22)' : 'rgba(255,240,210,0.18)'), rr(-52, 52), rr(1, 16), R() * 3); }
    // pass 67: snow banked against the walls and shovelled to the kerbs, trodden grey in the roadway
    if (SNOWY) { const sm4 = mat('snowcap', () => M({ color: 0xf4f6fa, roughness: 0.85 })); for (let x = -52; x < 52; x += 2.4) { const dr = new THREE.Mesh(geo('drift', () => new THREE.SphereGeometry(1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2)), sm4); dr.scale.set(rr(1.2, 1.8), rr(0.25, 0.5), rr(0.5, 0.8)); const pv = st.ground === 'cobble' ? 0.16 : 0.02; dr.scale.y *= 1.6; dr.position.set(x, pv, rowZ - (st.arcade ? 2.8 : 0.5)); add(dr); if (R() < 0.6) { const kb = dr.clone(); kb.scale.set(rr(1.0, 1.6), rr(0.45, 0.8), rr(0.5, 0.7)); kb.position.set(x + rr(-0.6, 0.6), 0.02, rowZ - 4.4); add(kb); } }
      const patchy = mat('snowpatch', () => new THREE.MeshStandardMaterial({ transparent: true, depthWrite: false, roughness: 0.9, map: canvasTex('snowp', 256, 128, (g, w, h) => { g.clearRect(0, 0, w, h); for (let i = 0; i < 160; i++) { const x = Math.random() * w, y = Math.random() * h, r = 6 + Math.random() * 22; const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(244,246,250,0.85)'); gr.addColorStop(1, 'rgba(244,246,250,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); } }, [4, 1]) })); decal(120, 10, patchy, 0, 8.5, 0, 0.017); if (!station) decal(10, 40, patchy, 0, 38, 0, 0.017);
      const tr = mat('tread', () => new THREE.MeshStandardMaterial({ transparent: true, depthWrite: false, roughness: 1, map: canvasTex('treadt', 128, 32, (g, w, h) => { g.clearRect(0, 0, w, h); for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(90,86,80,${0.1 + Math.random() * 0.2})`; g.fillRect(Math.random() * w, h / 2 + (Math.random() - 0.5) * h * 0.8, 2 + Math.random() * 5, 1 + Math.random() * 2); } }, [8, 1]) })); decal(120, 4, tr, 0, 9, 0, 0.018); }
    // pass 54: contact shading where the walls meet the ground, along the main row, the side street and the far row
    { const ao = mat('aostrip', () => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, color: 0x000000, map: canvasTex('aot', 8, 64, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }) }));
      const strip = (len, x, z, rot) => { const q = new THREE.Mesh(new THREE.PlaneGeometry(len, 1.4), ao); q.rotation.x = -Math.PI / 2; q.rotation.z = rot; q.position.set(x, 0.022, z); q.material.alphaMap = null; add(q); };
      strip(110, 0, rowZ - (st.arcade ? 2.6 : st.verandah ? 1.8 : 0) - 0.7, Math.PI); if (!station) { strip(28, -6.6, 45, Math.PI / 2); strip(28, 6.6, 45, -Math.PI / 2); } strip(110, 0, 73.3, Math.PI); }
    // pass 36: horse-tram rails in New York and London, cart ruts in the dirt ports, straw and litter, a horse trough and mounting block
    if (!station && (st.fam === 'western' || st.fam === 'english') && paved) { const rm = mat('rail', () => M({ color: 0x5a5a5c, metalness: 0.8, roughness: 0.35 })); for (const rz of [8.3, 9.75]) decal(120, 0.07, rm, 0, rz, 0, 0.02); const slot = mat('railslot', () => M({ color: 0x141414 })); for (const rz of [8.36, 9.81]) decal(120, 0.025, slot, 0, rz, 0, 0.021); }
    if (!paved) { const rut = mat('rut', () => new THREE.MeshStandardMaterial({ transparent: true, depthWrite: false, roughness: 1, map: canvasTex('rutt', 256, 16, (g, w, h) => { g.clearRect(0, 0, w, h); for (let x = 0; x < w; x++) { g.fillStyle = `rgba(40,28,16,${0.18 + Math.random() * 0.2})`; g.fillRect(x, 4 + Math.sin(x * 0.05) * 1.5, 1, 7); } }, [6, 1]) })); for (const rz of [8.0, 9.6]) decal(120, 0.35, rut, 0, rz, 0, 0.013); }
    { const lit = mat('litter', () => new THREE.MeshStandardMaterial({ transparent: true, depthWrite: false, roughness: 1, map: canvasTex('littert', 64, 64, (g, w, h) => { g.clearRect(0, 0, w, h); for (let i = 0; i < 40; i++) { g.strokeStyle = `rgba(${200 + Math.random() * 40},${170 + Math.random() * 40},90,0.8)`; g.lineWidth = 1; const x0 = Math.random() * w, y0 = Math.random() * h, a = Math.random() * 6; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0 + Math.cos(a) * 6, y0 + Math.sin(a) * 6); g.stroke(); } for (let i = 0; i < 4; i++) { g.fillStyle = 'rgba(236,230,212,0.85)'; g.fillRect(Math.random() * w, Math.random() * h, 5, 4); } }) })); for (let i = 0; i < 14; i++) decal(rr(0.8, 1.8), rr(0.8, 1.8), lit, rr(-50, 50), rr(2, 15), R() * 3, 0.016); }
    if (!station && ['western', 'english', 'italian'].includes(st.fam)) { const tm = mat('troughstone', () => M({ map: stoneTex('#8a847a') })); box(2.4, 0.7, 0.8, tm, 22, 0.35, 12.6, true, true); box(2.2, 0.04, 0.6, mat("troughwater", () => M({ color: 0x3a4a50, roughness: 0.05, metalness: 0.3 })), 22, 0.66, 12.6, false); box(0.6, 0.45, 0.6, tm, -9, 0.22, 12.8, true, true); }
  }
  // ---------- pass 10: horses, carriages, rickshaws, carts ----------
  let vehicles = [];
  function quadruped(kind) {
    const g = new THREE.Group(); const col = kind === 'dog' ? pick(['#c8a878', '#2a2420', '#8a6a4a', '#e8e0d0']) : kind === 'donkey' ? pick(['#8a7a6a', '#6a5a4a', '#9a8a7a']) : kind === 'camel' ? '#c8a878' : kind === 'ox' ? pick(['#e8e0d0', '#8a6a4a']) : pick(['#4a2e1a', '#2a1e14', '#6a4a2a', '#8a7a6a', '#1a1a1a']);
    const m = M({ color: col, roughness: 0.85 }); const S2 = kind === 'donkey' ? 0.72 : kind === 'camel' ? 1.15 : kind === 'ox' ? 0.95 : kind === 'dog' ? 0.36 : 1;
    const body = new THREE.Mesh(geo('qbody', () => new THREE.CapsuleGeometry(0.42, 1.3, 6, 10).rotateZ(Math.PI / 2)), m); body.position.y = 1.35; g.add(body);
    if (kind === 'camel') { const hump = new THREE.Mesh(geo('hump', () => new THREE.SphereGeometry(0.42, 10, 8)), m); hump.position.set(0, 1.85, 0); hump.scale.set(1.1, 0.9, 0.9); g.add(hump); }
    const neck = new THREE.Mesh(geo('qneck', () => new THREE.CylinderGeometry(0.18, 0.28, 0.95, 8)), m); neck.position.set(0.85, 1.75, 0); neck.rotation.z = kind === 'camel' ? -0.2 : -0.75; g.add(neck);
    const head = new THREE.Mesh(geo('qhead', () => new THREE.CapsuleGeometry(0.15, 0.45, 4, 8).rotateZ(Math.PI / 2)), m); head.position.set(1.3, kind === 'camel' ? 2.3 : 2.05, 0); head.rotation.z = -0.5; g.add(head);
    for (const sz of [-0.08, 0.08]) { const ear = new THREE.Mesh(geo('qear', () => new THREE.ConeGeometry(0.05, kind === 'donkey' ? 0.3 : 0.15, 5)), m); ear.position.set(1.12, (kind === 'camel' ? 2.3 : 2.05) + 0.22, sz); g.add(ear); }
    const tail = new THREE.Mesh(geo('qtail', () => new THREE.CylinderGeometry(0.04, 0.08, 0.7, 5)), M({ color: 0x1a1410 })); tail.position.set(-1.05, 1.2, 0); tail.rotation.z = 0.4; g.add(tail);
    if (kind === 'ox') for (const sz of [-1, 1]) { const horn = new THREE.Mesh(geo('horn', () => new THREE.ConeGeometry(0.05, 0.35, 5)), M({ color: 0xe8e0c8 })); horn.position.set(1.25, 2.25, sz * 0.15); horn.rotation.x = sz * 0.9; g.add(horn); }
    const legs = []; for (const [lx, lz] of [[0.55, -0.2], [0.55, 0.2], [-0.55, -0.2], [-0.55, 0.2]]) { const lg = new THREE.Group(); lg.position.set(lx, 1.1, lz); const shin = new THREE.Mesh(geo('qleg', () => new THREE.CylinderGeometry(0.07, 0.06, 1.1, 6).translate(0, -0.55, 0)), m); lg.add(shin); const hoof = new THREE.Mesh(geo('hoof', () => new THREE.CylinderGeometry(0.07, 0.08, 0.08, 6).translate(0, -1.08, 0)), M({ color: 0x1a1410 })); lg.add(hoof); g.add(lg); legs.push(lg); }
    // pass 47: manes, hooves, eyes, harness collars and blinkers, saddle cloths on camels and donkeys
    { const hairC = M({ color: kind === 'camel' ? 0xa88a5a : 0x1a1410, roughness: 1 }), leather = mat('harness', () => M({ color: 0x2a1a10, roughness: 0.5 })), brass = mat('brass', () => M({ color: 0xc8a050, metalness: 0.8, roughness: 0.35 })), hy = kind === 'camel' ? 2.3 : 2.05;
      if (kind === 'horse' || kind === 'donkey') { const mane = new THREE.Mesh(geo('mane', () => new THREE.BoxGeometry(0.85, 0.16, 0.06)), hairC); mane.position.set(0.82, 1.98, 0); mane.rotation.z = -0.75; g.add(mane); const fore = new THREE.Mesh(geo('forelock', () => new THREE.BoxGeometry(0.1, 0.12, 0.08)), hairC); fore.position.set(1.18, hy + 0.12, 0); g.add(fore); tail.scale.set(1.4, 1.3, 1.4); }
      if (kind !== 'dog') for (const sz of [-0.13, 0.13]) { const ey = new THREE.Mesh(geo('qeye', () => new THREE.SphereGeometry(0.025, 6, 5)), mat('eye', () => M({ color: 0x14100c, roughness: 0.3 }))); ey.position.set(1.28, hy + 0.06, sz); g.add(ey); }
      legs.forEach(lg => { const hoof = new THREE.Mesh(geo('hoof', () => new THREE.CylinderGeometry(0.07, 0.08, 0.1, 6).translate(0, -1.1, 0)), mat('hoofm', () => M({ color: 0x1a1612 }))); lg.add(hoof); });
      if (kind === 'horse') { const col = new THREE.Mesh(geo('hcollar', () => new THREE.TorusGeometry(0.3, 0.07, 6, 14)), leather); col.position.set(0.72, 1.62, 0); col.rotation.y = Math.PI / 2; col.rotation.x = 0.75; g.add(col); for (const sz of [-0.16, 0.16]) { const bl = new THREE.Mesh(geo('blinker', () => new THREE.BoxGeometry(0.12, 0.1, 0.02)), leather); bl.position.set(1.22, hy + 0.08, sz); g.add(bl); const hs = new THREE.Mesh(geo('hames', () => new THREE.SphereGeometry(0.03, 6, 4)), brass); hs.position.set(0.72, 1.95, sz * 1.5); g.add(hs); } const band = new THREE.Mesh(geo('bellyband', () => new THREE.TorusGeometry(0.44, 0.03, 4, 16)), leather); band.position.set(0.15, 1.35, 0); band.rotation.y = Math.PI / 2; g.add(band); }
      if (kind === 'camel' || kind === 'donkey') { const cc = pick(['#a02a2a', '#2a4a7a', '#c8a040', '#6a2a5a']); const cloth = new THREE.Mesh(geo('saddlecloth' + kind, () => new THREE.CylinderGeometry(0.47, 0.47, 0.7, 12, 1, true, -Math.PI / 2 - 1.1, 2.2).rotateZ(Math.PI / 2)), mat('scloth' + cc, () => M({ color: cc, side: THREE.DoubleSide, roughness: 1, map: canvasTex('scloth' + cc, 32, 16, (c2, W, Hh) => { c2.fillStyle = cc; c2.fillRect(0, 0, W, Hh); c2.fillStyle = 'rgba(240,220,150,0.7)'; c2.fillRect(0, Hh - 3, W, 2); for (let x = 2; x < W; x += 6) c2.fillRect(x, Hh - 1, 2, 1); }) }))); cloth.position.set(kind === 'camel' ? 0.1 : 0, kind === 'camel' ? 1.55 : 1.4, 0); g.add(cloth); } }
    g.scale.setScalar(S2); g.traverse(o => { if (o.isMesh) o.castShadow = true; }); return { g, legs };
  }
  function wheel(r, spokes = 10) { const g = new THREE.Group(); const wm = mat('wheelwood', () => M({ color: 0x5a3a1e })); const rim = new THREE.Mesh(geo('rim' + r, () => new THREE.TorusGeometry(r, 0.04, 6, 24)), mat('iron', () => M({ color: 0x1e1e1e }))); g.add(rim); for (let i = 0; i < spokes; i++) { const sp = new THREE.Mesh(geo('spoke' + r, () => new THREE.CylinderGeometry(0.015, 0.015, r * 2, 4)), wm); sp.rotation.z = i / spokes * Math.PI; g.add(sp); } const hub = new THREE.Mesh(geo('hub', () => new THREE.CylinderGeometry(0.07, 0.07, 0.14, 8).rotateX(Math.PI / 2)), wm); g.add(hub); return g; }
  function vehicle(st, type) {
    const g = new THREE.Group(); const wheels = []; let animal = null, puller = null;
    const pc = pick(['#1a1a1a', '#2a3a2a', '#3a1e1a', '#1e2638']); const bodyM = M({ color: pc, roughness: 0.4, metalness: 0.2 });
    if (type === 'carriage' || type === 'gharry') {
      animal = quadruped('horse'); animal.g.position.x = 2.0; g.add(animal.g);
      const box2 = new THREE.Mesh(geo('cabbody', () => new THREE.BoxGeometry(1.8, 1.2, 1.3)), bodyM); box2.position.set(-0.6, 1.35, 0); g.add(box2);
      if (type === 'gharry') { const roof = new THREE.Mesh(geo('gharryroof', () => new THREE.BoxGeometry(2.0, 0.08, 1.45)), mat('gharryr', () => M({ color: 0x2a2a2a }))); roof.position.set(-0.6, 2.55, 0); g.add(roof); for (const dx of [-1.5, 0.3]) for (const dz of [-0.65, 0.65]) { const p = new THREE.Mesh(geo('gpost', () => new THREE.BoxGeometry(0.05, 0.6, 0.05)), roof.material); p.position.set(dx, 2.2, dz); g.add(p); } }
      else { const hood = new THREE.Mesh(geo('hood', () => new THREE.CylinderGeometry(0.75, 0.75, 1.3, 12, 1, true, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI / 2)), mat('hoodm', () => M({ color: 0x1a1a1a, side: THREE.DoubleSide }))); hood.position.set(-1.2, 1.95, 0); hood.rotation.y = Math.PI; g.add(hood); }
      for (const [dx, r] of [[-1.2, 0.62], [0.35, 0.45]]) for (const dz of [-0.75, 0.75]) { const w = wheel(r); w.position.set(dx, r, dz); g.add(w); wheels.push(w); }
      // pass 56: carriage lamps on brackets either side of the box, lit after dark; brass rails and a door with a crest panel
      for (const dz of [-0.72, 0.72]) { const lb = new THREE.Mesh(geo('carrlamp', () => new THREE.CylinderGeometry(0.08, 0.06, 0.24, 6)), glow('carrlampm', 0xfff0c8, 0xffc070, 2.2)); lb.position.set(0.15, 1.95, dz); g.add(lb); const lt = new THREE.Mesh(geo('carrlamptop', () => new THREE.ConeGeometry(0.1, 0.1, 6)), mat('lamppost', () => M({ color: 0x22201c, metalness: 0.4, roughness: 0.5 }))); lt.position.set(0.15, 2.12, dz); g.add(lt); const hl = new THREE.Sprite(nightMat('lamphalo', 0xffc880, 0.8, true)); hl.position.set(0.15, 1.95, dz); hl.scale.setScalar(0.9); g.add(hl); }
      for (const dz of [-0.66, 0.66]) { const rl = new THREE.Mesh(geo('carrrail', () => new THREE.CylinderGeometry(0.015, 0.015, 1.7, 5).rotateZ(Math.PI / 2)), mat('brass', () => M({ color: 0xc8a050, metalness: 0.8, roughness: 0.35 }))); rl.position.set(-0.6, 2.0, dz); g.add(rl); const crest = new THREE.Mesh(geo('crest', () => new THREE.PlaneGeometry(0.5, 0.6)), mat('crestm', () => M({ map: canvasTex('crest', 32, 40, (c, W, Hh) => { c.fillStyle = 'rgba(0,0,0,0)'; c.clearRect(0, 0, W, Hh); c.strokeStyle = '#c8a050'; c.lineWidth = 2; c.strokeRect(2, 2, W - 4, Hh - 4); c.fillStyle = '#c8a050'; c.beginPath(); c.moveTo(16, 10); c.lineTo(24, 16); c.lineTo(22, 28); c.lineTo(16, 32); c.lineTo(10, 28); c.lineTo(8, 16); c.fill(); }), transparent: true }))); crest.position.set(-0.6, 1.35, dz * 1.005); crest.rotation.y = dz > 0 ? 0 : Math.PI; g.add(crest); }
      for (const dz of [-0.35, 0.35]) { const sh = new THREE.Mesh(geo('shaft', () => new THREE.CylinderGeometry(0.03, 0.03, 2.4, 5).rotateZ(Math.PI / 2)), mat('wheelwood', () => M({ color: 0x5a3a1e }))); sh.position.set(1.5, 1.2, dz); g.add(sh); }
      const drv = person(0, 0, st, { kind: 'man', hat: st.fam === 'english' || st.fam === 'western' ? 'tophat' : undefined }); scene.remove(drv.g); drv.g.position.set(0.15, 1.15, 0); drv.g.rotation.y = Math.PI / 2; drv.body.position.y = -0.45; if (drv.legL) { drv.legL.rotation.x = -1.4; drv.legR.rotation.x = -1.4; } g.add(drv.g);
    } else if (type === 'rickshaw') {
      const seat = new THREE.Mesh(geo('rseat', () => new THREE.BoxGeometry(0.8, 0.5, 0.9)), bodyM); seat.position.set(-0.2, 1.0, 0); g.add(seat);
      const hood = new THREE.Mesh(geo('rhood', () => new THREE.SphereGeometry(0.6, 10, 8, 0, Math.PI, 0, Math.PI / 2)), mat('rhoodm', () => M({ color: 0x1a1a1a, side: THREE.DoubleSide }))); hood.position.set(-0.45, 1.25, 0); hood.rotation.set(0, -Math.PI / 2, 0); g.add(hood);
      for (const dz of [-0.55, 0.55]) { const w = wheel(0.65, 12); w.position.set(-0.2, 0.65, dz); g.add(w); wheels.push(w); const sh = new THREE.Mesh(geo('rshaft', () => new THREE.CylinderGeometry(0.025, 0.025, 2.0, 5).rotateZ(Math.PI / 2)), mat('wheelwood', () => M({ color: 0x5a3a1e }))); sh.position.set(0.9, 0.95, dz * 0.7); sh.rotation.z = 0.12; g.add(sh); }
      { const pl = new THREE.Mesh(geo('rlantern', () => new THREE.SphereGeometry(0.11, 10, 8).scale(1, 1.3, 1)), glow('rlanternm', 0xe8d8b8, 0xffa040, 1.6)); pl.position.set(0.6, 1.25, 0.6); g.add(pl); const hl = new THREE.Sprite(nightMat('boatlantern', 0xffa040, 0.95, true)); hl.position.copy(pl.position); hl.scale.setScalar(0.8); g.add(hl); } // pass 56: a paper lantern on the shaft
      puller = person(0, 0, st, { kind: 'tunic', hat: 'conical' }); scene.remove(puller.g); puller.g.position.set(1.75, 0, 0); puller.g.rotation.y = Math.PI / 2; g.add(puller.g);
      if (R() < 0.5) { const pas = person(0, 0, st, { kind: R() < 0.5 ? 'man' : 'woman' }); scene.remove(pas.g); pas.g.position.set(-0.2, 0.75, 0); pas.g.rotation.y = Math.PI / 2; pas.body.position.y = -0.4; if (pas.legL) { pas.legL.rotation.x = -1.4; pas.legR.rotation.x = -1.4; } g.add(pas.g); }
    } else { // cart with donkey, ox or camel
      const kind = st.fam === 'aden' ? (R() < 0.5 ? 'camel' : 'donkey') : st.fam === 'colonial' ? 'ox' : 'donkey';
      animal = quadruped(kind); animal.g.position.x = kind === 'camel' ? 0 : 1.9; g.add(animal.g);
      if (kind !== 'camel') { const bed = new THREE.Mesh(geo('cartbed', () => new THREE.BoxGeometry(1.8, 0.5, 1.3)), mat('cartwood', () => M({ map: woodTex('#8a6a42', 'cart') }))); bed.position.set(-0.4, 1.0, 0); g.add(bed); for (const dz of [-0.75, 0.75]) { const w = wheel(0.7, 8); w.position.set(-0.4, 0.7, dz); g.add(w); wheels.push(w); } for (let i = 0; i < 3; i++) { const sk = new THREE.Mesh(geo('sackg', () => new THREE.CapsuleGeometry(0.28, 0.5, 4, 8).rotateZ(Math.PI / 2)), mat('sack', () => M({ color: 0xb8a078 }))); sk.position.set(-0.9 + i * 0.5, 1.45, 0); sk.scale.set(1, 0.75, 1); g.add(sk); } }
      else { for (let i = 0; i < 2; i++) { const bl = new THREE.Mesh(geo('bale2', () => new THREE.BoxGeometry(0.6, 0.6, 0.5)), mat('bale', () => M({ color: 0xd8ccae }))); bl.position.set(0, 1.9, i ? 0.5 : -0.5); animal.g.add(bl); } }
      puller = person(0, 0, st, { kind: st.fam === 'aden' || st.fam === 'egypt' || st.fam === 'levant' ? 'robe' : st.fam === 'colonial' ? 'wrap' : 'man' }); scene.remove(puller.g); puller.g.position.set(kind === 'camel' ? 2.3 : 3.2, 0, 0.7); puller.g.rotation.y = Math.PI / 2; g.add(puller.g);
    }
    g.traverse(o => { if (o.isMesh) o.castShadow = true; }); scene.add(g);
    return { g, wheels, animal, puller };
  }
  function addTraffic(st) {
    const type = ['straits', 'hongkong', 'japan'].includes(st.fam) ? 'rickshaw' : st.fam === 'colonial' ? (R() < 0.6 ? 'rickshaw' : 'gharry') : ['egypt', 'aden', 'levant'].includes(st.fam) ? (R() < 0.6 ? 'cart' : 'gharry') : 'carriage';
    for (let i = 0; i < 5; i++) {
      const tp = i === 4 && type === 'carriage' ? 'cart' : (i % 2 && st.fam === 'colonial' ? 'gharry' : type);
      const v = vehicle(st, tp); const lane = i % 2 ? 12.0 : 9.4; const dirn = i % 2 ? 1 : -1;
      vehicles.push(Object.assign(v, { x: rr(-50, 50), z: lane, dir: dirn, speed: tp === 'rickshaw' ? 2.6 : tp === 'cart' ? 1.1 : 2.2 + R(), ph: R() * 6 }));
    }
  }
  function updateVehicles(dt, t) {
    vehicles.forEach(v => {
      v.x += v.dir * v.speed * dt; if (v.x > 58) v.x = -58; if (v.x < -58) v.x = 58;
      // stop for the player
      const dx = v.x - P.x, dz = v.z - P.z; const blocked = Math.abs(dz) < 1.8 && dx * v.dir < 0 && Math.abs(dx) < 4.5;
      if (blocked) v.x -= v.dir * v.speed * dt;
      v.g.position.set(v.x, 0, v.z); v.g.rotation.y = v.dir > 0 ? 0 : Math.PI;
      const sp = blocked ? 0 : v.speed; v.wheels.forEach(w => { w.rotation.z -= sp * dt / 0.6; });
      const ph = t * sp * 2.4 + v.ph;
      if (v.animal) v.animal.legs.forEach((l, k) => { l.rotation.z = sp ? Math.sin(ph + (k === 0 || k === 3 ? 0 : Math.PI)) * 0.4 : 0; });
      if (v.puller && v.puller.legL) { const sw = sp ? Math.sin(ph * 1.4) * 0.6 : 0; v.puller.legL.rotation.x = sw; v.puller.legR.rotation.x = -sw; }
    });
  }

  // ---------- pass 11: dogs, gulls, pigeons, standing animals ----------
  let critters = [];
  function bird(col, size) { const g = new THREE.Group(); const m = M({ color: col, side: THREE.DoubleSide }); const body = new THREE.Mesh(geo('birdbody', () => new THREE.CapsuleGeometry(0.08, 0.25, 4, 6).rotateZ(Math.PI / 2)), m); g.add(body); const wings = []; for (const sz of [-1, 1]) { const w = new THREE.Mesh(geo('wing', () => { const q = new THREE.PlaneGeometry(0.22, 0.6); q.translate(0, 0, 0); q.rotateX(Math.PI / 2); q.translate(0, 0, 0.3); return q; }), m); w.scale.z = sz; g.add(w); wings.push(w); } g.scale.setScalar(size); scene.add(g); return { g, wings }; }
  function addCritters(st, station) {
    critters = [];
    for (let i = 0; i < 3; i++) { const d = quadruped('dog'); d.g.position.set(rr(-40, 40), 0, rr(3, 14)); scene.add(d.g); critters.push({ type: 'dog', o: d, x: d.g.position.x, z: d.g.position.z, tx: rr(-40, 40), tz: rr(3, 14), wait: 0 }); }
    if (!station) for (let i = 0; i < 9; i++) { const b = bird(0xf2f2ee, 1.6); critters.push({ type: 'gull', o: b, cx: rr(-40, 60), cz: rr(-40, -8), r: rr(8, 25), h: rr(8, 22), sp: rr(0.2, 0.45) * (R() < 0.5 ? 1 : -1), ph: R() * 6 }); }
    // pass 47: house crows on the ground and kites wheeling high over the Indian and Ceylon ports and the Straits
    if (st.fam === 'colonial' || st.fam === 'straits') { for (let i = 0; i < 8; i++) { const b = bird(0x22201e, 1.0); b.g.position.set(rr(-35, 35), 0.1, rr(4, 13)); critters.push({ type: 'pigeon', o: b, x: b.g.position.x, z: b.g.position.z, ph: R() * 6, fly: 0 }); } for (let i = 0; i < 4; i++) { const b = bird(0x6a4a2a, 2.4); critters.push({ type: 'gull', o: b, cx: rr(-30, 30), cz: rr(-10, 30), r: rr(20, 40), h: rr(30, 45), sp: rr(0.08, 0.16) * (R() < 0.5 ? 1 : -1), ph: R() * 6 }); } }
    if (st.fam === 'english' || st.fam === 'western' || st.fam === 'italian') for (let i = 0; i < 10; i++) { const b = bird(0x7a7a84, 0.9); b.g.position.set(rr(-30, 30), 0.1, rr(5, 13)); critters.push({ type: 'pigeon', o: b, x: b.g.position.x, z: b.g.position.z, ph: R() * 6, fly: 0 }); }
    if (st.fam === 'egypt' || st.fam === 'aden' || st.fam === 'levant') for (let i = 0; i < 3; i++) { const d = quadruped(st.fam === 'aden' && i === 0 ? 'camel' : 'donkey'); d.g.position.set(rr(-40, 40), 0, rr(14.2, 15.5)); d.g.rotation.y = R() < 0.5 ? 0 : Math.PI; d.g.scale.multiplyScalar(1); scene.add(d.g); colliders.push({ x0: d.g.position.x - 1.2, x1: d.g.position.x + 1.2, z0: d.g.position.z - 0.5, z1: d.g.position.z + 0.5 }); critters.push({ type: 'stand', o: d, ph: R() * 6 }); }
  }
  function updateCritters(dt, t) {
    critters.forEach(c => {
      if (c.type === 'dog') { const dx = c.tx - c.x, dz = c.tz - c.z, d = Math.hypot(dx, dz); if (c.wait > 0) { c.wait -= dt; c.o.legs.forEach(l => l.rotation.z = 0); } else if (d < 0.4) { c.wait = 1 + R() * 4; c.tx = rr(-40, 40); c.tz = rr(3, 14); } else { c.x += dx / d * 1.6 * dt; c.z += dz / d * 1.6 * dt; c.o.g.rotation.y = Math.atan2(-dz, dx); c.o.legs.forEach((l, k) => l.rotation.z = Math.sin(t * 14 + (k === 0 || k === 3 ? 0 : Math.PI)) * 0.5); } c.o.g.position.set(c.x, 0, c.z); }
      else if (c.type === 'gull') { const a = t * c.sp + c.ph; c.o.g.position.set(c.cx + Math.cos(a) * c.r, c.h + Math.sin(t * 0.7 + c.ph) * 1.2, c.cz + Math.sin(a) * c.r); c.o.g.rotation.set(0, -a + (c.sp > 0 ? 0 : Math.PI), c.sp > 0 ? 0.25 : -0.25); const f = Math.sin(t * 6 + c.ph) * 0.5; c.o.wings[0].rotation.x = f; c.o.wings[1].rotation.x = -f; }
      else if (c.type === 'pigeon') { const near = Math.hypot(P.x - c.x, P.z - c.z) < 3; if (near && c.fly <= 0) c.fly = 3; if (c.fly > 0) { c.fly -= dt; c.o.g.position.y = Math.min(6, c.o.g.position.y + dt * 4); c.x += dt * 3; const f = Math.sin(t * 20) * 0.7; c.o.wings[0].rotation.x = f; c.o.wings[1].rotation.x = -f; if (c.fly <= 0) { c.x = rr(-30, 30); c.z = rr(5, 13); c.o.g.position.y = 0.1; } } else { c.o.g.position.y = 0.1; c.o.g.rotation.y = Math.sin(t * 0.8 + c.ph) * 2; c.o.wings[0].rotation.x = 0.1; c.o.wings[1].rotation.x = -0.1; } c.o.g.position.x = c.x; c.o.g.position.z = c.z; }
      else if (c.type === 'stand') { c.o.legs.forEach(l => l.rotation.z = 0); c.o.g.children[3].rotation.z = -0.5 + Math.sin(t * 0.6 + c.ph) * 0.1; }
    });
  }

  // ---------- pass 12: funnel smoke ----------
  let smoke = [];
  const smokeTex = () => canvasTex('smokepuff', 64, 64, (g, w, h) => { const gr = g.createRadialGradient(32, 32, 2, 32, 32, 31); gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  // pass 58: now and then the ship sounds her whistle: a white jet of steam
  function whistleSteam(shp) { const wh = shp.g.userData.whistle; if (!wh) return; const tex = smokeTex(), parts = []; for (let i = 0; i < 12; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: 0xffffff, transparent: true, opacity: 0, depthWrite: false })); scene.add(sp); parts.push({ s: sp, a: i / 12 }); } let next = rr(6, 14), on = 0; const wp = new THREE.Vector3();
    tickers.push((t, dt) => { dt = dt || 0.016; next -= dt; if (next <= 0) { on = 2.2; next = rr(18, 40); } if (on > 0) on -= dt; wh.getWorldPosition(wp); parts.forEach(q => { q.a += dt * 0.9; if (q.a > 1) q.a -= 1; q.s.position.set(wp.x - q.a * 2, wp.y + 0.6 + q.a * 4, wp.z); const sc = 0.4 + q.a * 2.8; q.s.scale.set(sc, sc, 1); q.s.material.opacity = on > 0 ? (1 - q.a) * 0.75 : Math.max(0, q.s.material.opacity - dt); }); }); }
  function addSmoke(shp, wind, rate) {
    shp.g.updateMatrixWorld(true);
    shp.funnelTops.forEach(ft => { const wp = ft.clone().applyMatrix4(shp.g.matrixWorld); const parts = []; for (let i = 0; i < 26; i++) { const sm = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex(), color: 0x3a3632, transparent: true, depthWrite: false, opacity: 0 })); scene.add(sm); parts.push({ s: sm, age: i / 26 * 6, life: 6 }); } smoke.push({ at: wp, wind, rate: rate || 1, parts }); });
  }
  function updateSmoke(dt) {
    smoke.forEach(e => e.parts.forEach(p => { p.age += dt * e.rate; if (p.age > p.life) p.age -= p.life; const f = p.age / p.life; p.s.position.set(e.at.x + e.wind.x * f * 30, e.at.y + f * 9 + e.wind.y * f * 4, e.at.z + e.wind.z * f * 30); const sc = 2.2 + f * 9; p.s.scale.set(sc, sc, 1); p.s.material.opacity = Math.min(1, f * 6) * (1 - f) * 0.55; const gcol = 0.22 + f * 0.45; p.s.material.color.setRGB(gcol, gcol * 0.97, gcol * 0.94); }));
  }
  // ---------- backdrops ----------
  function backdrop(st) {
    if (scene.userData.ridge) return;
    if (st.peak || st.hills || st.cliffs) {
      const col = st.peak || st.hills || st.cliffs; const g = new THREE.PlaneGeometry(900, 260, 90, 20);
      const pa = g.attributes.position; for (let i = 0; i < pa.count; i++) { const x = pa.getX(i), y = pa.getY(i); const n = Math.sin(x * 0.02) * 30 + Math.sin(x * 0.051 + 1) * 18 + Math.sin(x * 0.11) * 6; pa.setZ(i, (y + 130) / 260 * (st.cliffs ? 70 : 50) + n * ((y + 130) / 260)); }
      g.computeVertexNormals(); const m = new THREE.Mesh(g, M({ color: col, roughness: 1, flatShading: true })); m.rotation.x = -Math.PI / 2 + 1.2; m.position.set(0, -20, 190); scene.add(m);
    }
    if (st.fuji) { const f = new THREE.Mesh(new THREE.ConeGeometry(140, 110, 48, 1, true), M({ color: 0x6a7a92, roughness: 1 })); f.position.set(-260, 40, 700); scene.add(f); const cap = new THREE.Mesh(new THREE.ConeGeometry(48, 38, 48), M({ color: 0xf2f4f8 })); cap.position.set(-260, 76, 700); scene.add(cap); }
  }

  // ---------- PORT ----------
  function buildPort(nid, spec) {
    if (spec.site === 'giza') return buildGiza(nid, spec);
    reset(); mode = 'port'; R = mulberry32(hashStr(nid));
    const n = NODES[nid], st = STY[n.style] || STY.english; weatherRain = spec.rain || 0; const nidKey = nid; SNOWY = !!(st.snow || spec.snow);
    addSky(st);
    cityRoot = new THREE.Group(); scene.add(cityRoot);
    const station = spec.station; // rail-only places
    // ground
    const gt = st.ground === 'cobble' ? cobbleTex() : st.ground === 'snow' ? dirtTex('#e8ecf0') : dirtTex(st.groundCol || '#9a8a70');
    gt.repeat.set(30, 30);
    const gD = station ? 200 : 174; const ground = new THREE.Mesh(new THREE.PlaneGeometry(240, gD), weatherRain ? M({ map: gt, color: 0x8e8e8e, roughness: 0.32, metalness: 0.18 }) : M({ map: gt })); ground.rotation.x = -Math.PI / 2; ground.position.set(0, 0, station ? 70 : -4 + gD / 2); ground.receiveShadow = true; scene.add(ground); // pass 37: the street ends at the quay edge, so the harbour shows beside the ship
    if (!station) {
      addWater(-1.4, st === STY.english || st === STY.french || st === STY.stone ? '#3d5250' : st === STY.italian ? '#1e3448' : '#2f6a78');
      quay(st); quayFoam();
      // pass 49: after dark, lamplight and lit portholes lay long shimmering streaks on the harbour; small craft show lanterns
      { const sm2 = mat('streakglow', () => { const m = new THREE.MeshBasicMaterial({ map: canvasTex('waterstreak', 16, 128, (c, W, Hh) => { for (let y = 0; y < Hh; y++) { const a = Math.max(0, y / Hh) * (0.6 + 0.4 * Math.sin(y * 0.9)); c.fillStyle = `rgba(255,255,255,${a})`; c.fillRect(W / 2 - 3 + Math.sin(y * 0.5) * 2, y, 6, 1); } }), color: 0xffb860, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: true }); m.userData.on = 0.55; nightMats.add(m); return m; }); const streaks = [];
        for (const [x0, x1] of [[-110, -46], [74, 116]]) for (let x = x0; x <= x1; x += rr(6, 11)) { const q = new THREE.Mesh(geo('wstreak2', () => new THREE.PlaneGeometry(1.8, 9).translate(0, 4.5, 0)), sm2); q.rotation.x = -Math.PI / 2; q.position.set(x, -1.32, -4.6); scene.add(q); streaks.push(q); const lp = new THREE.Sprite(nightMat('lamphalo', 0xffc880, 0.8, true)); lp.position.set(x, 3.2, -3.9); lp.scale.setScalar(1.4); scene.add(lp); const post = new THREE.Mesh(geo('qlpost', () => new THREE.CylinderGeometry(0.06, 0.08, 3.2, 6)), mat('lamppost', () => M({ color: 0x22201c, metalness: 0.4, roughness: 0.5 }))); post.position.set(x, 1.6, -3.9); scene.add(post); const lg = new THREE.Mesh(geo('qlglass', () => new THREE.BoxGeometry(0.3, 0.36, 0.3)), glow('lampglass', 0xfff0c0, 0xffc070, 2.0)); lg.position.set(x, 3.3, -3.9); scene.add(lg); }
        tickers.push(t => streaks.forEach((q, i) => { q.scale.x = 0.8 + Math.sin(t * 2.1 + i) * 0.25; })); }
    } else if (nid === 'jerusalem') {
      // the Old City wall (no railway reached Jerusalem until 1892)
      const wm2 = mat('citywall', () => M({ map: stoneTex('#d8c8a0') }));
      box(220, 12, 3, wm2, 0, 6, -4, true, true);
      for (let x = -108; x <= 108; x += 3) box(1.4, 1.4, 3, wm2, x, 12.7, -4, true);
      for (let x = -80; x <= 80; x += 40) box(7, 16, 6, wm2, x, 8, -4.5, true, true);
      colliders.push({ x0: -120, x1: 120, z0: -8, z1: -2.6 });
    } else {
      // platform and tracks
      box(140, 0.6, 5, mat('plat', () => M({ map: stoneTex('#9a948a') })), 0, 0.3, 1, false);
      const rail = mat('rail', () => M({ color: 0x5a5a5a, metalness: 0.6, roughness: 0.4 }));
      for (const rz of [-3.2, -1.8]) box(200, 0.12, 0.1, rail, 0, 0.06, rz, false);
      for (let x = -100; x < 100; x += 1.2) box(0.25, 0.08, 2.6, mat('tie', () => M({ color: 0x4a3a2a })), x, 0.02, -2.5, false);
      stationTrain(n.region);
      // pass 91: life on the platform: passengers boarding and alighting at the carriage doors, a guard checking his watch, porters at the luggage van
      { const pst2 = { cloth: ['#2b2b30', '#3a3226', '#5a3040', '#304060', '#4a2a2a'], fam: st.fam };
        for (let k = 0; k < (LOW() ? 3 : 7); k++) { const dx = -34 + k * 11 + rr(-2, 2); const p = person(dx, 3.2, pst2); npcs.push(Object.assign(p, { path: [[dx, 3.4], [dx + rr(-1, 1), 1.0], [dx + 4, 2.8]], seg: 0, t: R(), speed: 0.5 + R() * 0.3, phase: R() * 6 })); }
        const guard = person(10, 1.6, { cloth: ['#1a1e2a'], fam: 'western' }, { kind: 'officer', hat: 'kepi' }); guard.g.rotation.y = 0.4; guard.armR.rotation.x = -1.4; guard.head.rotation.x = 0.4; const watch = new THREE.Mesh(geo('pwatch', () => new THREE.CylinderGeometry(0.035, 0.035, 0.012, 12).rotateX(Math.PI / 2)), mat('gilt', () => M({ color: 0xc8a050, metalness: 0.8, roughness: 0.35 }))); watch.position.set(0, -0.62, 0.06); guard.armR.add(watch); idlers.push(guard); guard.busy = 'read';
        for (let k = 0; k < 2; k++) porter({ fam: 'western', cloth: ['#3a3226'] }, [[-40 + k * 3, 2.4], [-30 + k * 3, 2.4]]); }
      // pass 93: the station's name boards and enamel signs along the platform, gas lamps and benches
      { const nm = n.name.toUpperCase(), boardT = canvasTex('stname' + nm, 256, 48, (c, W, Hh) => { c.fillStyle = '#1e2a44'; c.fillRect(0, 0, W, Hh); c.strokeStyle = '#e8e4d8'; c.lineWidth = 3; c.strokeRect(4, 4, W - 8, Hh - 8); c.fillStyle = '#f0ece0'; c.font = 'bold 26px serif'; c.textAlign = 'center'; c.fillText(nm, W / 2, Hh / 2 + 9); }), iron = mat('stationiron', () => M({ color: 0x2a3a3a, metalness: 0.5, roughness: 0.5 }));
        for (const bx of [-28, 20]) { const bd = new THREE.Mesh(geo('stboard', () => new THREE.PlaneGeometry(5.4, 1.0)), M({ map: boardT })); bd.position.set(bx, 3.0, 3.6); bd.rotation.y = Math.PI; add(bd); for (const sx of [-2.4, 2.4]) box(0.1, 3.0, 0.1, iron, bx + sx, 1.5 + 0.6, 3.62, false); }
        const ens = ['TO THE TRAINS', 'BUFFET', 'WAITING ROOM', 'BOOKING OFFICE']; ens.forEach((e, i) => { const t2 = canvasTex('enamel' + e, 128, 32, (c, W, Hh) => { c.fillStyle = '#f2eee0'; c.fillRect(0, 0, W, Hh); c.strokeStyle = '#1e2a44'; c.lineWidth = 3; c.strokeRect(3, 3, W - 6, Hh - 6); c.fillStyle = '#1e2a44'; c.font = 'bold 14px sans-serif'; c.textAlign = 'center'; c.fillText(e, W / 2, Hh / 2 + 5); }); const q = new THREE.Mesh(geo('enamelp', () => new THREE.PlaneGeometry(1.8, 0.45)), M({ map: t2, roughness: 0.25, metalness: 0.1 })); q.position.set(-44 + i * 26, 4.6, 3.05); q.rotation.y = Math.PI; add(q); });
        for (let x = -40; x <= 40; x += 16) { box(0.1, 3.2, 0.1, iron, x + 4, 2.2, 2.8, false); box(0.34, 0.42, 0.34, glow('lampglass', 0xfff0c0, 0xffc070, 2.0), x + 4, 4.0, 2.8, false); const bw = mat('bench', () => M({ map: woodTex('#6a4a2a', 'bench') })); box(1.8, 0.06, 0.45, bw, x - 2, 1.1, 3.0, false); box(1.8, 0.45, 0.05, bw, x - 2, 1.35, 3.2, false); } }
      colliders.push({ x0: -120, x1: 120, z0: -6, z1: -1.2 });
    }
    // street layout
    bounds = { x0: -54, x1: 54, z0: station ? -1 : -0.5, z1: 62 };
    const rowZ = 18; // facade line of the main row
    const venuesAll = spec.venues; let vi = 0;
    let x = -54;
    while (x < 54) {
      const w = rr(7, 12); const cx = x + w / 2; if (cx > 54) break;
      if (Math.abs(cx) < 6) { x = 6; continue; } // cross street
      const v = vi < venuesAll.length && Math.abs(cx) < 48 ? venuesAll[vi++] : null;
      const floors = Math.round(rr(st.floors[0], st.floors[1]));
      building(st, cx, rowZ, w - 0.4, rr(9, 13), floors, { door: !!v, sign: v ? v.sign : '' });
      if (v) { v.x = cx; v.z = rowZ - (st.arcade ? 3.2 : st.verandah ? 2.2 : 1.2); venueMarker(cx, 2.9, v.z); }
      x += w;
    }
    // any venues not placed: cross street
    let cz = 28;
    while (vi < venuesAll.length) { const v = venuesAll[vi++]; const side = vi % 2 ? -1 : 1; building(st, side * 30, 40, 10, 10, Math.round(rr(st.floors[0], st.floors[1])), { door: true, sign: v.sign }); v.x = side * 30; v.z = 40 - (st.arcade ? 3.2 : st.verandah ? 2.2 : 1.2); venueMarker(v.x, 2.9, v.z); }
    // cross street buildings
    for (let z = 33; z < 60; z += 11) for (const side of [-1, 1]) { const floors = Math.round(rr(st.floors[0], st.floors[1])); building(st, side * (6 + 4.5), z, 10.4, 9, floors, { rot: side < 0 ? -Math.PI / 2 : Math.PI / 2 }); }
    // back wall of town
    for (let xx = -54; xx < 54; xx += 12) building(st, xx + 6, 74, 11.6, 10, Math.round(rr(st.floors[0], st.floors[1] + 1)), {});
    // props
    for (let xx = -48; xx <= 48; xx += 12) lamp(xx, rowZ - 6.5);
    // pass 81: the lamplighter makes his round at dusk, his long pole raised to each lamp in turn
    { const hr = spec.hour || 12; if (hr > 16.3 && hr < 19.5) { const ll = person(-48, rowZ - 6.0, st, { kind: st.fam === 'western' || st.fam === 'english' || st.fam === 'italian' ? 'man' : st.fam === 'japan' ? 'kimono' : st.fam === 'hongkong' || st.fam === 'straits' ? 'tunic' : st.fam === 'colonial' ? 'wrap' : 'robe', hat: st.fam === 'english' || st.fam === 'western' ? 'navycap' : undefined });
        const pole = new THREE.Mesh(geo('lpole', () => new THREE.CylinderGeometry(0.02, 0.025, 3.2, 5).translate(0, -1.4, 0)), mat('wheelwood', () => M({ color: 0x5a3a1e }))); ll.armR.add(pole); const flame = new THREE.Mesh(geo('lflame', () => new THREE.SphereGeometry(0.05, 6, 5)), mat('lflamem', () => M({ color: 0xffd080, emissive: 0xffa040, emissiveIntensity: 2 }))); flame.position.y = -3.0; ll.armR.add(flame); ll.carry = 'pole';
        let lx = -48, wait = 0; tickers.push((t, dt) => { dt = dt || 0.016; const nextLamp = Math.round((lx + 48) / 12) * 12 - 48; if (wait > 0) { wait -= dt; ll.armR.rotation.x = -2.8; if (wait <= 0) lx += 0.5; } else { lx += dt * 1.1; ll.armR.rotation.x = -0.35 + Math.sin(t * 6) * 0.15; const sw = Math.sin(t * 6) * 0.4; if (ll.legL) { ll.legL.rotation.x = sw; ll.legR.rotation.x = -sw; } if (Math.abs(lx - nextLamp) < 0.05 && lx > -47.5) wait = 3; } if (lx > 50) lx = -48; ll.g.position.set(lx - 0.6, 0, rowZ - 6.0); ll.g.rotation.y = Math.PI / 2; }); } }
    // pass 82: the religious skyline beyond the roofs: minarets and domes in the Muslim ports, church spires in the West, a white dagoba in Colombo, temple roofs and a pagoda in the Far East
    { FAR = 0.45; const wh2 = mat('lmwhite', () => M({ map: plasterTex('#f0ebe0') })), stone2 = mat('lmstone', () => M({ map: stoneTex('#c8c0ae') })), sk = scene.userData.styleKey || n.style;
      const minaret = (x, z, h) => { const sh2 = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.3, h, 10), wh2); sh2.position.set(x, h / 2, z); add(sh2); const bal = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 1.8, 0.6, 12), wh2); bal.position.set(x, h * 0.8, z); add(bal); const cap = new THREE.Mesh(new THREE.ConeGeometry(1.1, 3.5, 10), mat('minaretcap', () => M({ color: 0x4a6a5a }))); cap.position.set(x, h + 1.75, z); add(cap); };
      const mosque = (x, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(16, 9, 16), wh2); b.position.set(x, 4.5, z); add(b); const d = new THREE.Mesh(new THREE.SphereGeometry(6.5, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), wh2); d.position.set(x, 9, z); add(d); minaret(x + 11, z - 4, 26); };
      if (['portsaid', 'aden', 'levant'].includes(sk)) { mosque(106, 10); if (sk !== 'levant') minaret(-94, 40, 22); }
      if (['english', 'french', 'american', 'italian'].includes(sk)) { const sp = new THREE.Mesh(new THREE.ConeGeometry(3.2, 22, 8), mat('slate', () => M({ color: 0x4b5058 }))); const tw = new THREE.Mesh(new THREE.BoxGeometry(6, 24, 6), stone2); tw.position.set(104, 12, 12); add(tw); sp.position.set(104, 35, 12); add(sp); }
      if (sk === 'colonial') { const dag = new THREE.Mesh(new THREE.SphereGeometry(9, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), wh2); dag.scale.y = 1.15; dag.position.set(106, 3, 10); add(dag); const spire = new THREE.Mesh(new THREE.ConeGeometry(1.4, 9, 10), mat('gold', () => M({ color: 0xc8a040, metalness: 0.8, roughness: 0.3 }))); spire.position.set(106, 16.5, 10); add(spire); const sq = new THREE.Mesh(new THREE.BoxGeometry(3, 2, 3), wh2); sq.position.set(106, 12, 10); add(sq); }
      if (['straits', 'hongkong'].includes(sk)) { const roofM = mat('templeroof', () => M({ color: 0x2a6a4a, roughness: 0.5 })), redM = mat('templered', () => M({ color: 0x9a2a1e })); const hall = new THREE.Mesh(new THREE.BoxGeometry(18, 7, 12), redM); hall.position.set(106, 3.5, 10); add(hall); const rf = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 13, 6, 4, 1).rotateY(Math.PI / 4), roofM); rf.scale.set(1.15, 1, 0.85); rf.position.set(106, 10, 10); add(rf); for (const sx of [-1, 1]) { const ridge = new THREE.Mesh(new THREE.ConeGeometry(0.7, 2.6, 6), roofM); ridge.position.set(106 + sx * 9.5, 13, 10); ridge.rotation.z = sx * 0.6; add(ridge); } }
      if (sk === 'japan') { const wood2 = mat('pagodawood', () => M({ color: 0x6a2a1e })), roof2 = mat('pagodaroof', () => M({ color: 0x2a2a2e, roughness: 0.6 })); for (let k = 0; k < 5; k++) { const s2 = 7 - k * 1.0; const st2 = new THREE.Mesh(new THREE.BoxGeometry(s2, 3.2, s2), wood2); st2.position.set(106, 1.6 + k * 4.4, 10); add(st2); const rf = new THREE.Mesh(new THREE.CylinderGeometry(s2 * 0.35, s2 * 0.95, 1.2, 4).rotateY(Math.PI / 4), roof2); rf.position.set(106, 3.8 + k * 4.4, 10); add(rf); } const fin = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.2, 6, 6), mat('gold', () => M({ color: 0xc8a040, metalness: 0.8, roughness: 0.3 }))); fin.position.set(106, 26.5, 10); add(fin); const torii = new THREE.Group(); const tr = mat('torii', () => M({ color: 0xc83a1e })); for (const sx of [-2.5, 2.5]) { const pst = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.35, 6.5, 8), tr); pst.position.set(sx, 3.25, 0); torii.add(pst); } const kas = new THREE.Mesh(new THREE.BoxGeometry(8, 0.6, 0.7), mat('toriiblack', () => M({ color: 0x1a1a1a }))); kas.position.y = 6.7; torii.add(kas); const nuki = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.4, 0.4), tr); nuki.position.y = 5.5; torii.add(nuki); torii.position.set(88, 0, 9); torii.rotation.y = Math.PI / 2; add(torii); }
      FAR = 0; }
    // pass 83: ranks of waiting cabs and rickshaws, their drivers and pullers idling beside them
    if (!station) { const sk2 = scene.userData.styleKey || n.style; if (['hongkong', 'straits', 'japan'].includes(sk2)) for (let k = 0; k < 4; k++) { const v = vehicle(st, 'rickshaw'); v.g.position.set(-6 - k * 2.2, 0, 5.2); v.g.rotation.y = -Math.PI / 2 + 0.25; if (v.puller) { v.puller.g.position.set(0.6, 0, 1.2); v.puller.body.position.y = -0.42; if (v.puller.legL) { v.puller.legL.rotation.x = -1.4; v.puller.legR.rotation.x = -1.4; } } colliders.push({ x0: -6 - k * 2.2 - 1, x1: -6 - k * 2.2 + 1, z0: 4.2, z1: 6.4 }); }
      else if (['english', 'american', 'french'].includes(sk2)) for (let k = 0; k < 2; k++) { const v = vehicle(st, 'carriage'); v.g.position.set(-10 - k * 6.5, 0, 5.4); v.g.rotation.y = 0; colliders.push({ x0: -10 - k * 6.5 - 2, x1: -10 - k * 6.5 + 3.5, z0: 4.5, z1: 6.3 }); } }
    // pass 84: shop signs in the local script: tall gilt signboards with characters in Hong Kong and the Straits, painted Arabic-script boards in the Muslim ports
    { const sk3 = scene.userData.styleKey || n.style; if (['hongkong', 'straits', 'japan'].includes(sk3)) { const chars = ['\u8336\u884c', '\u7d72\u7da2', '\u85e5\u623f', '\u91d1\u92ea', '\u7c73\u5e97', '\u66f8\u5c40']; for (let k = 0; k < 8; k++) { const ch = chars[k % chars.length], bg = pick(['#1a1410', '#5a1a14', '#1a2a1a']); const sg = new THREE.Mesh(geo('vsign', () => new THREE.BoxGeometry(0.7, 2.6, 0.08)), mat('vsign' + ch + bg, () => M({ map: canvasTex('vsignt' + ch + bg, 32, 128, (c, W, Hh) => { c.fillStyle = bg; c.fillRect(0, 0, W, Hh); c.strokeStyle = '#c8a050'; c.lineWidth = 2; c.strokeRect(2, 2, W - 4, Hh - 4); c.fillStyle = '#e8c860'; c.font = 'bold 24px serif'; c.textAlign = 'center'; [...ch].forEach((x, i) => c.fillText(x, W / 2, 40 + i * 44)); }) }))); const sx = -50 + k * 13 + rr(-2, 2); if (Math.abs(sx) < 6) continue; sg.position.set(sx, 3.1, rowZ - (st.arcade ? 2.85 : st.verandah ? 1.85 : 0.5)); sg.rotation.y = Math.PI / 2; add(sg); } }
      if (['portsaid', 'aden', 'levant'].includes(sk3)) for (let k = 0; k < 5; k++) { const bg = pick(['#1e3a2a', '#1a2a44', '#5a1a14']); const sg = new THREE.Mesh(geo('arsign', () => new THREE.PlaneGeometry(3.2, 0.7)), mat('arsign' + bg + k, () => M({ map: canvasTex('arsignt' + bg + k, 128, 28, (c, W, Hh) => { c.fillStyle = bg; c.fillRect(0, 0, W, Hh); c.strokeStyle = '#e8dcb8'; c.lineWidth = 2.5; c.lineCap = 'round'; let x = W - 10; while (x > 14) { const w = 6 + Math.random() * 14; c.beginPath(); c.moveTo(x, Hh * 0.62); c.bezierCurveTo(x - w * 0.3, Hh * 0.35, x - w * 0.7, Hh * 0.9, x - w, Hh * 0.6); c.stroke(); if (Math.random() < 0.5) { c.beginPath(); c.moveTo(x - w * 0.5, Hh * 0.62); c.lineTo(x - w * 0.5, Hh * 0.18); c.stroke(); } if (Math.random() < 0.4) { c.fillStyle = '#e8dcb8'; c.fillRect(x - w * 0.6, Hh * 0.82, 2, 2); } x -= w + 3; } }) }))); const sx = -46 + k * 22 + rr(-2, 2); if (Math.abs(sx) < 6) continue; sg.position.set(sx, 3.9, rowZ - (st.arcade ? 2.7 : st.verandah ? 1.75 : 0.2)); sg.rotation.y = Math.PI; add(sg); } }
    // pass 79: painted advertisements on the blank end walls, faded and weathered
    { const adsW = ['TEA  COFFEE  COCOA', 'SHIPPING AGENTS', 'COAL MERCHANTS', 'FINE CIGARS', 'OUTFITTERS FOR THE EAST', 'TRUNKS & PORTMANTEAUX'], adsF = ['VINS  &  LIQUEURS', 'CAF\u00c9 DU PORT', 'HUILES  SAVONS', 'MESSAGERIES'], adsE = ['GODOWN No. 4', 'COMMISSION AGENTS', 'SILK  TEA  CAMPHOR', 'SHIP CHANDLERS'];
      const sk = scene.userData.styleKey || n.style, list = sk === 'french' || sk === 'italian' ? adsF : ['hongkong', 'straits', 'colonial', 'japan', 'egypt', 'aden', 'levant'].includes(st.fam) ? adsE : adsW;
      const adTex = (txt, bg) => canvasTex('ad' + txt + bg, 256, 128, (c, W, Hh) => { c.fillStyle = bg; c.fillRect(0, 0, W, Hh); c.strokeStyle = '#e8dcb8'; c.lineWidth = 5; c.strokeRect(8, 8, W - 16, Hh - 16); c.fillStyle = '#efe4c4'; c.font = 'bold 26px serif'; c.textAlign = 'center'; const words = txt.split('  '); words.forEach((w, i) => c.fillText(w, W / 2, Hh / 2 + 10 + (i - (words.length - 1) / 2) * 30)); c.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 1400; i++) { c.fillStyle = `rgba(0,0,0,${Math.random() * 0.5})`; c.fillRect(Math.random() * W, Math.random() * Hh, 2 + Math.random() * 4, 1 + Math.random() * 3); } });
      const place = (x, y, z, ry, wdt, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(wdt, wdt / 2), M({ map: adTex(list[i % list.length], pick(['#5a1a14', '#1e2a44', '#2a3a22', '#3a2a1a'])), transparent: true, polygonOffset: true, polygonOffsetFactor: -2 })); m.position.set(x, y, z); m.rotation.y = ry; add(m); };
      if (!station) { place(-70, 6.5, 13.05, 0, 10, 0); place(72, 6.5, 13.05, 0, 10, 1); } place(-54.25, 7.5, 23, -Math.PI / 2, 7, 2); place(54.25, 7.5, 23, Math.PI / 2, 7, 3); }
    // pass 80: telegraph poles carrying wires the length of the street, with a lead down to the telegraph office
    if (!['japan'].includes(st.fam) || true) { const pm = mat('pole', () => M({ color: 0x5a4632 })), wl = [], xs = []; for (let xx = -54; xx <= 54; xx += 18) { xs.push(xx); const p2 = new THREE.Mesh(geo('tpole', () => new THREE.CylinderGeometry(0.12, 0.16, 9, 6)), pm); p2.position.set(xx, 4.5, rowZ - 7.4); p2.castShadow = true; add(p2); for (const ay of [8.2, 7.5]) { const arm = new THREE.Mesh(geo('tparm', () => new THREE.BoxGeometry(0.12, 0.12, 1.8)), pm); arm.position.set(xx, ay, rowZ - 7.4); add(arm); } }
      for (let i = 0; i < xs.length - 1; i++) for (const ay of [8.3, 7.6]) for (const dz of [-0.75, 0.75]) { const a = xs[i], b = xs[i + 1]; for (let k = 0; k < 8; k++) { const u0 = k / 8, u1 = (k + 1) / 8, sag = (u) => -0.7 * 4 * u * (1 - u); wl.push(a + (b - a) * u0, ay + sag(u0), rowZ - 7.4 + dz, a + (b - a) * u1, ay + sag(u1), rowZ - 7.4 + dz); } }
      const tv = (spec.venues || []).find(v => v.key === 'telegraph'); if (tv && tv.x != null) { const nearX = xs.reduce((a, b) => Math.abs(b - tv.x) < Math.abs(a - tv.x) ? b : a); wl.push(nearX, 8.3, rowZ - 7.4 - 0.75, tv.x, 5.8, rowZ - 0.1); }
      const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wl, 3)); scene.add(new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: 0x1a1a1a }))); }
    // pass 65: shafts of low sunlight slanting across the street at morning and evening, dust motes drifting in them in the dry ports
    { const shm = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: true, opacity: 0, color: 0xffd8a0, map: canvasTex('shaft', 32, 128, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.3, 'rgba(255,255,255,0.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); const g2 = g.createLinearGradient(0, 0, w, 0); g2.addColorStop(0, 'rgba(0,0,0,1)'); g2.addColorStop(0.5, 'rgba(0,0,0,0)'); g2.addColorStop(1, 'rgba(0,0,0,1)'); g.globalCompositeOperation = 'destination-out'; g.fillStyle = g2; g.fillRect(0, 0, w, h); }) });
      const shafts = []; for (let i = 0; i < (LOW() ? 4 : 8); i++) { const sg2 = new THREE.Group(); for (const ry of [0, Math.PI / 2]) { const q = new THREE.Mesh(geo('shaftp', () => new THREE.PlaneGeometry(2.6, 40)), shm); q.rotation.y = ry; sg2.add(q); } sg2.position.set(-48 + i * 13 + rr(-3, 3), 6, rr(6, 13)); scene.add(sg2); shafts.push(sg2); }
      scene.userData.shafts = { m: shm, list: shafts };
      if (['egypt', 'aden', 'levant', 'colonial'].includes(st.fam)) { const n2 = LOW() ? 80 : 220, pos = new Float32Array(n2 * 3); for (let i = 0; i < n2; i++) pos.set([rr(-40, 40), rr(0.3, 6), rr(3, 15)], i * 3); const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); const dm2 = new THREE.PointsMaterial({ color: 0xffe8c0, size: 0.05, transparent: true, opacity: 0.0, depthWrite: false }); const dust = new THREE.Points(dg, dm2); scene.add(dust); tickers.push((t, dt) => { const a = dg.attributes.position.array; for (let i = 0; i < a.length; i += 3) { a[i] += Math.sin(t * 0.3 + i) * 0.004; a[i + 1] += Math.sin(t * 0.5 + i * 0.7) * 0.003; } dg.attributes.position.needsUpdate = true; dm2.opacity = shm.opacity * 1.6; }); } }
    // pass 55: street furniture by country: pillar boxes in Britain, hydrants in America, advertising columns in France, benches and hitching posts
    { const sk = scene.userData.styleKey || n.style, iron = mat('lamppost', () => M({ color: 0x22201c, metalness: 0.4, roughness: 0.5 }));
      if (sk === 'english') for (const px of [-26, 34]) { const pb = new THREE.Mesh(geo('pillarbox', () => new THREE.CylinderGeometry(0.28, 0.3, 1.5, 6)), mat('pboxred', () => M({ color: 0xb01a14, roughness: 0.4, metalness: 0.2 }))); pb.position.set(px, 0.75, rowZ - 3.4); pb.castShadow = true; add(pb); const cap = new THREE.Mesh(geo('pillarcap', () => new THREE.CylinderGeometry(0.12, 0.34, 0.3, 6)), pb.material); cap.position.set(px, 1.65, rowZ - 3.4); add(cap); box(0.3, 0.04, 0.02, mat('slot', () => M({ color: 0x0a0a0a })), px, 1.25, rowZ - 3.7, false); colliders.push({ x0: px - 0.4, x1: px + 0.4, z0: rowZ - 3.8, z1: rowZ - 3.0 }); }
      if (sk === 'american' || sk === 'sf') for (const px of [-14, 20, 44]) { const hy = new THREE.Mesh(geo('hydrant', () => lathe([[0.001, 0], [0.17, 0], [0.15, 0.08], [0.13, 0.55], [0.15, 0.6], [0.1, 0.72], [0.001, 0.78]])), mat('hydrantm', () => M({ color: 0x8a1e16, roughness: 0.5, metalness: 0.3 }))); hy.position.set(px, 0.16, rowZ - 5.6); hy.castShadow = true; add(hy); for (const sx of [-1, 1]) { const nz = new THREE.Mesh(geo('hydnoz', () => new THREE.CylinderGeometry(0.05, 0.05, 0.12, 8).rotateZ(Math.PI / 2)), hy.material); nz.position.set(px + sx * 0.18, 0.56, rowZ - 5.6); add(nz); } }
      if (sk === 'french') for (const px of [-20, 28]) { const mc = new THREE.Mesh(geo('morris', () => new THREE.CylinderGeometry(0.7, 0.7, 2.8, 16)), mat('morrism', () => M({ map: canvasTex('affiches', 128, 64, (g, w, h) => { const cols = ['#e8c840', '#c83a2a', '#e8e0d0', '#3a6a9a', '#e88a2a', '#2a5a3a']; for (let i = 0; i < 8; i++) { g.fillStyle = cols[i % cols.length]; g.fillRect(i * 16, (i % 2) * 6, 15, h - 6); g.fillStyle = 'rgba(20,20,20,0.8)'; g.fillRect(i * 16 + 2, 12 + (i % 3) * 6, 11, 4); g.fillRect(i * 16 + 3, 30, 9, 2); g.fillRect(i * 16 + 3, 36, 7, 2); } }) }))); mc.position.set(px, 1.65, rowZ - 7.6); mc.castShadow = true; add(mc); const base = new THREE.Mesh(geo('morrisbase', () => new THREE.CylinderGeometry(0.8, 0.85, 0.25, 16)), mat('morrisgreen', () => M({ color: 0x2a4a3a, metalness: 0.3 }))); base.position.set(px, 0.12, rowZ - 7.6); add(base); const dome = new THREE.Mesh(geo('morrisdome', () => new THREE.SphereGeometry(0.75, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2)), base.material); dome.position.set(px, 3.05, rowZ - 7.6); dome.scale.y = 0.6; add(dome); colliders.push({ x0: px - 0.9, x1: px + 0.9, z0: rowZ - 8.5, z1: rowZ - 6.7 }); }
      if (!station && ['english', 'french', 'italian', 'american', 'portsaid', 'colonial'].includes(sk)) for (const px of [-38, 14]) { const wood = mat('bench', () => M({ map: woodTex('#6a4a2a', 'bench') })); for (let k = 0; k < 3; k++) box(1.8, 0.05, 0.12, wood, px, 0.48 + (k === 2 ? 0.35 : 0), rowZ - 7.2 + (k === 2 ? 0.25 : k * 0.15), false); for (const sx of [-0.8, 0.8]) box(0.06, 0.85, 0.5, iron, px + sx, 0.42, rowZ - 7.0, false); colliders.push({ x0: px - 1, x1: px + 1, z0: rowZ - 7.5, z1: rowZ - 6.7 }); }
      if (['american', 'wood', 'sf'].includes(sk)) for (let px = -42; px <= 42; px += 21) { box(0.12, 1.1, 0.12, iron, px, 0.55, rowZ - 5.9, false); const ring = new THREE.Mesh(geo('hitchring', () => new THREE.TorusGeometry(0.06, 0.012, 4, 10)), iron); ring.position.set(px, 1.0, rowZ - 5.97); add(ring); const top = new THREE.Mesh(geo('hitchtop', () => new THREE.SphereGeometry(0.09, 8, 6)), iron); top.position.set(px, 1.12, rowZ - 5.9); add(top); } }
    if (['colonial', 'straits', 'egypt', 'aden', 'levant', 'hongkong'].includes(st.fam)) for (let i = 0; i < (LOW() ? 3 : 6); i++) { let bx = rr(-50, 50); if (Math.abs(bx) < 7) bx += 10; bougainvillea(bx, rowZ - 0.25); }
    if (st.fam === 'colonial' || st.fam === 'straits') for (let i = 0; i < 5; i++) banana(rr(-50, 50), rr(9, 12));
    if (st.fam === 'japan' || st.fam === 'hongkong') for (let i = 0; i < 4; i++) bamboo(R() < 0.5 ? rr(-52, -10) : rr(10, 52), rr(10.5, 12));
    if (st.tree === 'palm') for (let i = 0; i < 9; i++) palm(rr(-50, 50), rr(7, 12));
    if (st.tree === 'pine') for (let i = 0; i < 5; i++) pine(rr(-50, 50), rr(8, 12));
    if (st.tree === 'olive') for (let i = 0; i < 6; i++) olive(rr(-50, 50), rr(8, 12));
    if (!st.tree && (st.fam === 'english' || st.fam === 'western')) for (let xx = -42; xx <= 42; xx += 21) bareTree(xx + 4, 12.6);
    for (let i = 0; i < 6; i++) planter(rr(-48, 48), rowZ - (st.arcade ? 3.2 : st.verandah ? 2.3 : 0.9), st);
    // pass 78: cargo stacked outside the godowns: tea chests stencilled with marks and bales under matting in the East, casks and crates in the West
    if (!station) { const east = ['hongkong', 'straits', 'colonial', 'japan'].includes(st.fam); const chestM = mat('teachest', () => M({ map: canvasTex('teachestt', 32, 32, (c, W, Hh) => { c.fillStyle = '#a8865a'; c.fillRect(0, 0, W, Hh); c.strokeStyle = '#6a4a2a'; c.lineWidth = 2; c.strokeRect(1, 1, W - 2, Hh - 2); c.fillStyle = '#3a2210'; c.font = 'bold 12px serif'; c.fillText('\u5348', 9, 21); }) })), baleM = mat('bale2m', () => M({ map: canvasTex('matting', 32, 32, (c, W, Hh) => { c.fillStyle = '#b8a070'; c.fillRect(0, 0, W, Hh); c.strokeStyle = 'rgba(80,60,30,0.5)'; for (let k = 0; k < W; k += 4) { c.beginPath(); c.moveTo(k, 0); c.lineTo(k, Hh); c.stroke(); } c.strokeStyle = '#4a3420'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, 10); c.lineTo(W, 10); c.moveTo(0, 22); c.lineTo(W, 22); c.stroke(); }) })), caskM = mat('cask', () => M({ map: woodTex('#6a4a2a', 'cask') }));
      for (const [cx0, cz0] of [[-62, 6.5], [62, 6.5]]) for (let k = 0; k < 12; k++) { const lx = cx0 + (k % 4) * 1.1 - 1.6, lz = cz0 + Math.floor(k / 4) * 1.1, ly = 0; if (east) { const ch = box(1.0, 1.0, 1.0, k % 3 ? chestM : baleM, lx, 0.5, lz, true, k < 4); if (k % 2 === 0) box(1.0, 1.0, 1.0, chestM, lx, 1.5, lz, true); } else { const ck = new THREE.Mesh(geo('caskg', () => lathe([[0.001, 0], [0.38, 0], [0.45, 0.45], [0.38, 0.9], [0.001, 0.9]])), caskM); ck.position.set(lx, 0, lz); ck.castShadow = true; add(ck); for (const hy of [0.15, 0.75]) { const hp = new THREE.Mesh(geo('caskhoop' + hy, () => new THREE.TorusGeometry(hy === 0.15 ? 0.4 : 0.4, 0.025, 4, 14).rotateX(Math.PI / 2)), mat('iron', () => M({ color: 0x1e1e1e }))); hp.position.set(lx, hy, lz); add(hp); } } } }
    if (!station) { for (let i = 0; i < 7; i++) cargo(st, rr(-50, 50), rr(-1.5, 3.5)); crane(-44, -2.4); crane(30, -2.4); building(st, -70, -1, 20, 14, 1, { col: '#8a7a68' }); building(st, 72, -1, 20, 14, 1, { col: '#8a7a68' }); }
    sidewalk(st, rowZ);
    streetDetail(st, rowZ, station);
    landmark(nid, st); backdrop(st);
    if (!station) { const bazaar = ['egypt', 'aden', 'colonial', 'levant', 'straits', 'hongkong', 'japan'].includes(st.fam); if (bazaar) { for (let zz = 23; zz < 58; zz += 7) for (const side of [-1, 1]) if (R() < (LOW() ? 0.4 : 0.8)) stall(st, side * 4.4, zz + rr(-0.6, 0.6), side < 0 ? Math.PI / 2 : -Math.PI / 2); } else { barrow(st, -4.2, 26, Math.PI / 2); barrow(st, 4.2, 41, -Math.PI / 2); } }
    for (let i = 0; i < (LOW() ? 2 : 4); i++) { const rx = rr(-48, 48), rz = rr(14.5, 15.5); if (Math.abs(rx + 30) < 5 || Math.abs(rx) < 6) continue; const p = person(rx, rz, st); p.g.rotation.y = Math.PI + rr(-0.4, 0.4); if (p.kind !== 'woman' || R() < 0.3) addPaper(p); else addPipe(p); idlers.push(p); colliders.push({ x0: rx - 0.6, x1: rx + 0.6, z0: rz - 0.6, z1: rz + 0.6 }); }
    if (!station) for (let i = 0; i < 4; i++) { let vx = -44 + i * 26 + rr(-4, 4); if (Math.abs(vx + 30) < 5) vx += 8; vendor(st, vx, rr(13.2, 14.2), Math.PI); }
    mergeStatic(cityRoot); cityRoot = null;
    // pass 35: coal smoke from chimney pots in the cold ports; washing strung across the side street in the Eastern and Italian ports
    if (chimneyPots.length && (st.fam === 'english' || st.fam === 'western')) { const tex = smokeTex(), pots = chimneyPots.filter(() => R() < 0.45).slice(0, LOW() ? 5 : 12), parts = [];
      pots.forEach(pp => { for (let i = 0; i < 5; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: 0x9a968e, transparent: true, opacity: 0, depthWrite: false })); scene.add(sp); parts.push({ s: sp, o: pp, a: i / 5, sp: 0.12 + R() * 0.08 }); } });
      tickers.push((t, dt) => { dt = dt || 0.016; parts.forEach(q => { q.a += dt * q.sp; if (q.a > 1) q.a -= 1; q.s.position.set(q.o.x + q.a * 5, q.o.y + q.a * 6, q.o.z + q.a * 1.5); const sc = 0.6 + q.a * 4; q.s.scale.set(sc, sc, 1); q.s.material.opacity = Math.min(1, q.a * 5) * (1 - q.a) * 0.45; }); }); }
    if (!station && ['hongkong', 'straits', 'colonial', 'italian', 'levant', 'egypt'].includes(st.fam)) { const rope = mat('wire', () => M({ color: 0x2a2a2a })), cloths = [];
      for (let zz = 27; zz < 58; zz += 8) { const yy = rr(5.2, 7.8); box(12, 0.02, 0.02, rope, 0, yy, zz, false); for (let k = 0; k < 6; k++) { if (R() < 0.3) continue; const cc = pick(['#f2efe6', '#e8d8b0', '#2a4a7a', '#a02a2a', '#e8c040', '#5a7a5a', '#f0e8f0']); const cl = new THREE.Mesh(geo('cloth' + (k % 3), () => new THREE.PlaneGeometry(0.6 + (k % 3) * 0.25, 0.8 + (k % 2) * 0.3).translate(0, -0.45, 0)), mat('cloth' + cc, () => M({ color: cc, side: THREE.DoubleSide, roughness: 1 }))); cl.position.set(-4.5 + k * 1.7, yy, zz); scene.add(cl); cloths.push({ m: cl, ph: R() * 6 }); } }
      tickers.push(t => cloths.forEach(c => { c.m.rotation.x = Math.sin(t * 1.4 + c.ph) * 0.18; })); }

    // ships and boats
    if (!station && spec.ship) {
      const prof = PROFILES[profileFor(spec.ship)]; const shp = ship(14, -4.6 - prof.beam / 2, 110, 14, lineFor(spec.ship), { profile: profileFor(spec.ship), name: shipName(spec.ship) }); shp.g.position.y = -3; addSmoke(shp, new THREE.Vector3(0.35, 0.2, -0.25), 0.6); whistleSteam(shp);
      // pass 37: mooring lines sagging from bow and stern to the bollards
      { const ropeM = mat('hawser', () => M({ color: 0x8a7650, roughness: 1 })), dy0 = -3 + shp.deckY + 0.9;
        const bowX = 14 + shp.len / 2 - 4, sternX = 14 - shp.len / 2 + 4; for (const [sx, bx] of [[bowX, bowX + 9], [bowX - 3, bowX - 9], [sternX, sternX - 10], [sternX + 3, sternX + 8]]) { const a3 = new THREE.Vector3(sx, dy0, -4.9), b3 = new THREE.Vector3(bx, 0.8, -3.3), mid = a3.clone().lerp(b3, 0.5); mid.y -= 1.6; const cv = new THREE.QuadraticBezierCurve3(a3, mid, b3); const tb = new THREE.Mesh(new THREE.TubeGeometry(cv, 16, 0.05, 5, false), ropeM); scene.add(tb); } }
      // pass 72: coaling at the coaling stations: lighters heaped with coal lie off the far side, and coolies carry baskets up the planks in a slow chain under a haze of coal dust
      if (['portsaid', 'aden', 'colombo', 'singapore', 'gibraltar', 'malta'].includes(nid)) { const lz = -4.6 - shp.beam - 4.2, cm = mat('coalm', () => M({ color: 0x34343a, roughness: 0.62, metalness: 0.25, flatShading: true })), wood = mat('lighterwood', () => M({ map: woodTex('#3a2a1e', 'lighter') })), deckW = shp.deckY - 3;
        for (const lx of [-8, 22]) { const lg = new THREE.Group(); const hull2 = new THREE.Mesh(geo('lighter', () => new THREE.BoxGeometry(18, 2.2, 6)), wood); lg.add(hull2); const heap = new THREE.Mesh(geo('coalheap', () => { const q = new THREE.ConeGeometry(4, 2.4, 9, 2); q.scale(2.0, 1, 0.7); return q; }), cm); heap.position.y = 2.0; lg.add(heap); lg.position.set(lx, -1.0, lz); scene.add(lg); movers.push({ o: lg, bob: R() * 6, base: -1.0 });
          for (let k = 0; k < 2; k++) { const px = lx - 4 + k * 8; const plank = new THREE.Mesh(geo('cplank', () => new THREE.BoxGeometry(0.5, 0.1, 1)), wood); const dzp = 4.2 - 0.3, rise = deckW - 0.6; plank.scale.z = Math.hypot(dzp, rise); plank.position.set(px, 0.6 + rise / 2, lz + dzp / 2 + 0.3); plank.rotation.x = Math.atan2(rise, dzp); scene.add(plank);
            const carriers = []; for (let j = 0; j < 3; j++) { const p = person(px, lz, { fam: nid === 'colombo' || nid === 'singapore' ? 'colonial' : 'egypt', cloth: ['#3a3430', '#2a2420'] }, { kind: nid === 'colombo' || nid === 'singapore' ? 'wrap' : 'robe', hat: 'none' }); const b = basket(0.22, 0.2); b.position.set(0, 0.24, 0); p.head.add(b); const coal = new THREE.Mesh(geo('coalfill', () => new THREE.SphereGeometry(0.2, 6, 4, 0, Math.PI * 2, 0, Math.PI / 2)), cm); coal.position.y = 0.06; b.add(coal); p.armL.rotation.x = -2.9; p.g.rotation.y = Math.PI; carriers.push({ p, coal, t: j / 3 }); }
            tickers.push((t, dt) => { dt = dt || 0.016; carriers.forEach(c => { c.t += dt * 0.07; if (c.t > 1) c.t -= 1; const up = c.t < 0.5, f = up ? c.t * 2 : 2 - c.t * 2; c.p.g.position.set(px + (up ? 0 : 0.25), 0.7 + f * rise, lz + 0.3 + f * dzp); c.p.g.rotation.y = up ? 0 : Math.PI; c.coal.visible = up; const sw = Math.sin(t * 6 + c.t * 20) * 0.4; if (c.p.legL) { c.p.legL.rotation.x = sw; c.p.legR.rotation.x = -sw; } }); }); } }
        const dtex = smokeTex(), dust = []; for (let i = 0; i < 10; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: dtex, color: 0x3a3836, transparent: true, opacity: 0.18, depthWrite: false })); sp.position.set(rr(-14, 30), rr(2, 6), lz + rr(1, 4)); sp.scale.setScalar(rr(4, 8)); scene.add(sp); dust.push(sp); } tickers.push(t => dust.forEach((d, i) => { d.position.y = 3 + Math.sin(t * 0.2 + i) * 1.5; d.material.opacity = 0.12 + Math.sin(t * 0.3 + i * 2) * 0.06; })); }
      // pass 73: bumboats selling fruit and curios lie off the ship, and boys in the water dive for coins thrown from the rail
      if (['portsaid', 'aden', 'colombo', 'suez', 'penang', 'singapore'].includes(nid)) { const bz0 = -4.6 - shp.beam - 12, fam2 = nid === 'colombo' || nid === 'penang' || nid === 'singapore' ? 'colonial' : 'egypt';
        for (let k = 0; k < 3; k++) { const bg = new THREE.Group(); const hullb = new THREE.Mesh(geo('bumboat', () => new THREE.BoxGeometry(5.5, 0.7, 1.8)), mat('bumwood', () => M({ map: woodTex('#5a4630', 'bum') }))); bg.add(hullb); for (let j = 0; j < 4; j++) { const b = basket(0.22, 0.18); b.position.set(-1.6 + j * 0.9, 0.45, 0); bg.add(b); fillBasket(b, 0.22, 0.06, fruitCol({ fam: fam2 })); } const v = person(0, 0, { fam: fam2 }, { kind: fam2 === 'colonial' ? 'wrap' : 'robe' }); scene.remove(v.g); v.g.position.set(2.0, 0.35, 0); v.g.rotation.y = Math.PI / 2; v.armR.rotation.x = -2.2; bg.add(v.g); bg.position.set(-20 + k * 22 + rr(-3, 3), -1.2, bz0 + rr(-3, 3)); bg.rotation.y = rr(-0.3, 0.3); scene.add(bg); movers.push({ o: bg, bob: R() * 6, base: -1.2 }); }
        if (nid === 'aden' || nid === 'portsaid' || nid === 'colombo') { const divers = []; for (let k = 0; k < 5; k++) { const hd = new THREE.Group(); const h2 = new THREE.Mesh(geo('diverhead', () => new THREE.SphereGeometry(0.13, 10, 8)), M({ color: pick(['#6e4428', '#5a3820', '#8a5a38']), roughness: 0.6 })); hd.add(h2); for (const sx of [-0.25, 0.25]) { const arm = new THREE.Mesh(geo('diverarm', () => new THREE.CylinderGeometry(0.035, 0.035, 0.45, 5)), h2.material); arm.position.set(sx, -0.05, 0.05); arm.rotation.z = sx * 3; hd.add(arm); } const ring = new THREE.Mesh(geo('diverring', () => new THREE.RingGeometry(0.2, 0.35, 16).rotateX(-Math.PI / 2)), mat('diverfoam', () => M({ color: 0xeef2f4, transparent: true, opacity: 0.6, depthWrite: false }))); ring.position.y = -0.08; hd.add(ring); hd.position.set(rr(-10, 30), -1.35, -4.6 - shp.beam - rr(2, 6)); scene.add(hd); divers.push({ o: hd, ph: R() * 20, x0: hd.position.x }); }
          tickers.push(t => divers.forEach(d => { const c = (t + d.ph) % 9; d.o.visible = !(c > 6 && c < 7.6); d.o.position.y = -1.35 + Math.sin(t * 2 + d.ph) * 0.06; d.o.position.x = d.x0 + Math.sin(t * 0.3 + d.ph) * 1.5; })); } }
      // gangway with handrails, running up along the ship's side
      const gw = new THREE.Group(); const gm = mat('gang', () => M({ map: woodTex('#6a5238', 'gw') }));
      const plank = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.15, 1.3), gm); gw.add(plank);
      for (const sz of [-0.62, 0.62]) { const r1 = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.06, 0.06), mat('iron', () => M({ color: 0x1e1e1e }))); r1.position.set(0, 1.0, sz); gw.add(r1); for (let k = 0; k < 8; k++) { const st2 = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.0, 0.05), r1.material); st2.position.set(-5 + k * 1.4, 0.5, sz); gw.add(st2); } }
      { const rise = Math.max(1.2, shp.deckY - 3 - 0.2), ang = Math.asin(Math.min(0.95, rise / 10.5)); gw.position.set(3, 0.2 + rise / 2, -3.75); gw.rotation.z = ang; } gw.traverse(o => o.castShadow = true); scene.add(gw);
    }
    if (!station) { harborCraft(st); if (st.junks) for (let i = 0; i < 7; i++) junk(rr(-140, 140), rr(-140, -45), rr(0.8, 1.3), R() * 3); if (n.style === 'colonial' || n.style === 'straits') for (let i = 0; i < 4; i++) junk(rr(-140, 140), rr(-160, -60), 0.7, R() * 3); }
    // other ships at anchor
    if (!station) for (let i = 0; i < 2; i++) ship(rr(-300, 300), rr(-260, -160), 80, 11, 'generic', { profile: pick(['medium', 'coaster', 'pomedium', 'abyssinia']) });
    if (!station || nid === 'jerusalem' || nid === 'cairo') addTraffic(st);
    addCritters(st, station);
    // NPC walkers
    const crowdN = LOW() ? 11 : 22; for (let i = 0; i < crowdN; i++) { const z1 = rr(3, 14); const a = rr(-50, 50), b = rr(-50, 50); walker(st, [[a, z1], [b, z1 + rr(-2, 2)]]); }
    for (let i = 0; i < 6; i++) { const xx = (R() < 0.5 ? -1 : 1) * rr(1.5, 4); walker(st, [[xx, 16], [xx, 58]]); }
    if (!station) for (let i = 0; i < (LOW() ? 2 : 5); i++) { const zq = rr(-2.6, -1.0); const a = rr(-45, 45); porter(st, [[a, zq], [a + (R() < 0.5 ? -1 : 1) * rr(15, 35), zq + rr(-1, 1)], [a + rr(-4, 4), rr(4, 12)]]); }
    for (let i = 0; i < (LOW() ? 1 : 3); i++) { const z1 = rr(4, 13); const a = rr(-45, 45); porter(st, [[a, z1], [a + rr(-30, 30), z1]]); }
    { const sk4 = scene.userData.styleKey || n.style; policeman(st, sk4, rr(-40, -20), 12.6); if (!LOW()) policeman(st, sk4, rr(10, 30), 4.0); if (['english', 'american', 'sf', 'french'].includes(sk4)) { newsboy(st, -24, 13.2); newsboy(st, 26, 4.2); } for (let i = 0; i < (LOW() ? 1 : 3); i++) { const z1 = rr(5, 12), a = rr(-48, -10); couple(st, [[a, z1], [a + rr(30, 55), z1 + rr(-1, 1)]]); } if (!LOW() && ['english', 'american', 'french', 'italian', 'colonial', 'sf'].includes(sk4)) { const z1 = rr(6, 11); family(st, [[-44, z1], [40, z1 + 1]]); } }
    for (let i = 0; i < (LOW() ? 2 : 6); i++) { const z1 = rr(4, 13); const a = rr(-45, 40); child(st, [[a, z1], [a + rr(6, 14), z1 + rr(-2, 2)], [a + rr(0, 6), z1 + rr(-3, 3)]]); }
    // standing groups chatting by the shops and the quay
    for (let k = 0; k < (LOW() ? 3 : 7); k++) { let cx = rr(-46, 46); const cz = R() < 0.5 ? rr(13, 15) : rr(2.5, 4); if (Math.abs(cx + 30) < 6) cx += 14; const n = 2 + Math.floor(R() * 3); for (let j = 0; j < n; j++) { const a = j / n * Math.PI * 2; const p = person(cx + Math.cos(a) * 0.7, cz + Math.sin(a) * 0.7, st); p.g.rotation.y = Math.atan2(-Math.cos(a), -Math.sin(a)); p.talk = j === 0 || R() < 0.4; if (R() < 0.2 && (p.kind === 'man' || p.kind === 'sailor' || p.kind === 'robe')) addPipe(p); idlers.push(p); colliders.push({ x0: cx - 1, x1: cx + 1, z0: cz - 1, z1: cz + 1 }); } }
    // interactive people
    (spec.people || []).forEach((pp, i) => { const px = -16 + i * 21 + rr(-2, 2), pz = 9 + rr(-1, 2); const p = person(px, pz, st, { hat: pp.hat }); p.g.rotation.y = -Math.PI / 2 + R(); idlers.push(p); venues.push({ key: pp.key, label: pp.label, x: px, z: pz, r: 2.2, person: true }); venueMarker(px, 2.3, pz); });
    venuesAll.forEach(v => { if (v.x != null) venues.push({ key: v.key, label: v.label, x: v.x, z: v.z, r: 2.6 }); });
    // quay/board venue
    if (spec.boardLabel) { const bx = station ? 0 : 4, bz = station ? 1 : 0.4; venues.push({ key: 'board', label: spec.boardLabel, x: bx, z: bz, r: 3.0 }); venueMarker(bx, 2.6, bz + 0.6); }
    // pass 95: a rainbow stands opposite the low sun after rain
    if (weatherRain) { const rbT = canvasTex('rainbow', 8, 128, (c, W, Hh) => { const cols = ['rgba(150,60,200,0)', 'rgba(150,60,200,0.5)', 'rgba(60,80,230,0.55)', 'rgba(60,180,90,0.55)', 'rgba(240,230,60,0.55)', 'rgba(250,150,40,0.55)', 'rgba(230,50,40,0.5)', 'rgba(230,50,40,0)']; const gr = c.createLinearGradient(0, 0, 0, Hh); cols.forEach((col, i) => gr.addColorStop(i / (cols.length - 1), col)); c.fillStyle = gr; c.fillRect(0, 0, W, Hh); });
      const rb = new THREE.Mesh(new THREE.RingGeometry(380, 420, 64, 1, 0, Math.PI), new THREE.MeshBasicMaterial({ map: rbT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false, opacity: 0 })); { const uv = rb.geometry.attributes.uv, pos = rb.geometry.attributes.position; for (let i = 0; i < uv.count; i++) { const r = Math.hypot(pos.getX(i), pos.getY(i)); uv.setXY(i, 0.5, (r - 380) / 40); } }
      rb.position.y = -60; scene.add(rb); scene.userData.rainbow = rb; }
    // pass 96: heat haze shimmering over the ground in the desert ports at midday
    if (['egypt', 'aden', 'levant'].includes(st.fam)) { const hm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, uniforms: { t: { value: 0 }, k: { value: 0 }, col: { value: new THREE.Color(st.fog) } }, vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }', fragmentShader: 'uniform float t; uniform float k; uniform vec3 col; varying vec2 vU; void main(){ float w = sin(vU.x*180.0 + t*3.0)*0.5+0.5; float w2 = sin(vU.x*67.0 - t*2.1 + vU.y*20.0)*0.5+0.5; float band = smoothstep(0.0,0.4,vU.y)*smoothstep(1.0,0.5,vU.y); gl_FragColor = vec4(col*1.08, band*(0.25+0.3*w*w2)*k); }' });
      for (const [x, z, ry] of [[0, 150, 0], [150, 30, -Math.PI / 2], [-150, 30, Math.PI / 2]]) { const q = new THREE.Mesh(new THREE.PlaneGeometry(320, 6), hm); q.position.set(x, 1.5, z); q.rotation.y = ry; scene.add(q); } tickers.push(t => { hm.uniforms.t.value = t; hm.uniforms.k.value = Math.max(0, 1 - Math.abs(timeHour - 13) / 3.5); }); }
    // pass 97: banks of fog rolling in off the water at dawn in the northern ports
    if (!station && ['english', 'western', 'french'].includes(st.fam) || (scene.userData.styleKey || n.style) === 'sf') { const ft = smokeTex(), banks = []; for (let i = 0; i < (LOW() ? 10 : 22); i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: ft, color: new THREE.Color(st.fog).lerp(new THREE.Color(0xffffff), 0.3), transparent: true, opacity: 0, depthWrite: false, fog: true })); sp.position.set(rr(-200, 200), rr(2, 9), rr(-160, -20)); sp.scale.set(rr(40, 80), rr(10, 18), 1); scene.add(sp); banks.push({ s: sp, v: rr(1.2, 3), ph: R() * 6 }); }
      tickers.push((t, dt) => { dt = dt || 0.016; const k = Math.max(0, 1 - Math.abs(timeHour - 6.8) / 2.6); banks.forEach(b => { b.s.position.x += b.v * dt; if (b.s.position.x > 240) b.s.position.x = -240; b.s.material.opacity = k * (0.45 + 0.15 * Math.sin(t * 0.2 + b.ph)); b.s.visible = k > 0.01; }); }); }
    // player start
    P.x = -30; P.z = 6.5; P.y = 1.65; yaw = -Math.PI / 2 - 0.35; pitch = -0.02; if (spec.startAt) { P.x = spec.startAt.x; P.z = spec.startAt.z; yaw = spec.startAt.yaw; } // looking along the street, facades on the left
    setTime(spec.hour, st); scene.userData.st = st; scene.userData.styleKey = n.style;
    if (st.snow || spec.snow) addPrecip(true);
    if (weatherRain) { addPrecip(false); addDrips(18, st.arcade || st.verandah ? 4.0 : 2.9, LOW() ? 60 : 160); }
    running = true;
  }

  function addPrecip(snow) {
    if (snow) {
      const n = 3000, pos = new Float32Array(n * 3); for (let i = 0; i < n; i++) { pos[i * 3] = rr(-60, 60); pos[i * 3 + 1] = rr(0, 40); pos[i * 3 + 2] = rr(-40, 60); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const flake = canvasTex('flake', 32, 32, (c, w, h) => { const gr = c.createRadialGradient(16, 16, 1, 16, 16, 15); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.45, 'rgba(255,255,255,0.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = gr; c.fillRect(0, 0, w, h); });
      rainPts = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, map: flake, size: 0.22, transparent: true, opacity: 0.95, depthWrite: false })); rainPts.userData.snow = true; scene.add(rainPts); return;
    }
    // pass 19: rain as slanting streaks, with splash rings on the ground or deck
    const n = LOW() ? 1200 : 2600, pos = new Float32Array(n * 6), seed = new Float32Array(n);
    for (let i = 0; i < n; i++) { const x = rr(-50, 50), y = rr(0, 36), z = rr(-36, 44); pos.set([x, y, z, x + 0.12, y + 0.9, z + 0.05], i * 6); seed[i] = R(); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    rainPts = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xc4ccd6, transparent: true, opacity: 0.38, depthWrite: false, fog: true })); rainPts.userData.snow = false; rainPts.userData.streak = true; scene.add(rainPts);
    const gy = mode === 'deck' && bounds ? bounds.y + 0.03 : 0.03;
    const ringM = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending });
    const rings = new THREE.InstancedMesh(new THREE.RingGeometry(0.08, 0.1, 14).rotateX(-Math.PI / 2), ringM, LOW() ? 40 : 160); const dm = new THREE.Object3D(); const rs = [], fc = new THREE.Color();
    for (let i = 0; i < (LOW() ? 40 : 160); i++) rs.push({ x: rr(-14, 14), z: rr(-10, 10), t: R() });
    rings.frustumCulled = false; scene.add(rings);
    tickers.push((t, dt) => { const cx = camera.position.x, cz = camera.position.z; for (let i = 0; i < rs.length; i++) { const r = rs[i]; r.t += (dt || 0.016) * 2.2; if (r.t > 1) { r.t -= 1; r.x = cx + rr(-14, 14); r.z = cz + rr(-12, 8); if (mode === 'deck' && bounds) { r.z = Math.max(bounds.z0, Math.min(bounds.z1, r.z)); r.x = Math.max(bounds.x0, Math.min(bounds.x1, r.x)); } } dm.position.set(r.x, gy, r.z); dm.scale.setScalar(0.4 + r.t * 2.4); dm.updateMatrix(); rings.setMatrixAt(i, dm.matrix); const f = (1 - r.t) * 0.35; rings.setColorAt(i, fc.setRGB(f * 0.8, f * 0.85, f * 0.9)); } rings.instanceMatrix.needsUpdate = true; if (rings.instanceColor) rings.instanceColor.needsUpdate = true; ringM.opacity = 0.6 * weatherRain; });
  }
  // pass 66: drips falling from the awnings, verandahs and eaves in the rain
  function addDrips(rowZ, y0, n) { const pos = new Float32Array(n * 6), base = []; for (let i = 0; i < n; i++) { const x = rr(-52, 52), z = rowZ - rr(0.9, 1.6); base.push([x, z, R()]); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); const ln = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xd8e0e8, transparent: true, opacity: 0.6, depthWrite: false })); ln.frustumCulled = false; scene.add(ln);
    tickers.push((t, dt) => { dt = dt || 0.016; const a = g.attributes.position.array; base.forEach((b, i) => { b[2] += dt * 1.6; if (b[2] > 1) b[2] -= 1; const y = y0 - b[2] * b[2] * y0; a.set([b[0], y, b[1], b[0], y + 0.18, b[1]], i * 6); }); g.attributes.position.needsUpdate = true; }); }
  // pass 19: sea spray bursting over the bow in a running sea
  function addSpray(bowX, deckY, strength) {
    const tex = smokeTex(), parts = [];
    for (let i = 0; i < 40; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: 0xeef4f6, transparent: true, depthWrite: false, opacity: 0 })); sp.scale.setScalar(1.5); scene.add(sp); parts.push({ o: sp, life: 0, vx: 0, vy: 0, vz: 0 }); }
    let next = 1.5;
    tickers.push((t, dt) => { dt = dt || 0.016; next -= dt; if (next <= 0) { next = rr(2.2, 5.5) / strength; let k = 0; for (const p of parts) { if (p.life > 0 || k > 14) continue; k++; p.life = 1; p.o.position.set(bowX + rr(-2, 2), deckY + rr(-1, 1), rr(-6, 6)); p.vx = -rr(6, 14) * strength; p.vy = rr(4, 9) * strength; p.vz = rr(-2.5, 2.5); p.o.scale.setScalar(rr(1.2, 2.6)); } }
      for (const p of parts) { if (p.life <= 0) continue; p.life -= dt * 0.7; p.vy -= 9.8 * dt; p.o.position.x += p.vx * dt; p.o.position.y += p.vy * dt; p.o.position.z += p.vz * dt; p.o.scale.multiplyScalar(1 + dt * 0.9); p.o.material.opacity = Math.max(0, p.life) * 0.75; if (p.life <= 0) p.o.material.opacity = 0; } });
  }

  // ---------- DECK ----------
  function buildDeck(spec) {
    reset(); mode = 'deck'; R = mulberry32(hashStr(spec.carrier || 'deck'));
    const st = { sky: spec.sky || ['#7a9ec4', '#dfe4e2'], fog: spec.fog || '#c4ccd0', fogDensity: 0.0018 };
    scene.userData.grade = spec.warm ? 'tropic' : 'atlantic'; weatherRain = spec.storm ? 0.8 : 0; if (spec.storm) { st.sky = ['#56606a', '#a2a8ac']; st.fog = '#8c949a'; st.fogDensity = 0.0042; }
    addSky(st); seaState = spec.sea; seaSpeed = 6;
    addWater(-3, spec.storm ? '#2a3a44' : spec.warm ? '#1f6a86' : '#2e4f62', 4000);
    const shp = ship(0, 0, 120, 15, lineFor(spec.carrier), { profile: profileFor(spec.carrier), keepSize: true, hullH: 7, name: shipName(spec.carrier) });
    shp.g.position.y = -3 + 0; // waterline
    addSmoke(shp, new THREE.Vector3(-1.1, -0.15, 0.08), 1.3);
    const dy = shp.deckY - 3;
    if (!spec.canal) shipWake(120, 15, -3);
    if (spec.warm || R() < 0.5) for (let i = 0; i < 4; i++) { const b = bird(0xf2f2ee, 1.6); critters.push({ type: 'gull', o: b, cx: rr(-70, -40), cz: rr(-10, 10), r: rr(10, 20), h: rr(14, 24), sp: rr(0.25, 0.4), ph: R() * 6 }); }
    // colliders: deckhouses
    shp.houses.forEach(([hx, hl, hw]) => colliders.push({ x0: hx - hl / 2, x1: hx + hl / 2, z0: -hw / 2, z1: hw / 2 }));
    bounds = { x0: -52, x1: 50, z0: -7.0, z1: 7.0, y: dy };
    // deck chairs and passengers
    for (let i = 0; i < 10; i++) { const cx = rr(-45, 40), cz = (R() < 0.5 ? -1 : 1) * rr(5, 6.2); const c = box(0.7, 0.5, 1.6, mat('chair', () => M({ map: woodTex('#a07a4a', 'chair') })), cx, dy + 0.3, cz, true, true); }
    const pst = { cloth: ['#2b2b30', '#3a3226', '#5a3040', '#304060', '#4a2a2a', '#2a4a3a'], hat: 'bowler', fam: 'deck' };
    for (let i = 0; i < 9; i++) { const z = (R() < 0.5 ? -1 : 1) * rr(4.6, 6.4); const a = rr(-45, -10), b = rr(5, 40); const p = person(a, z, pst); p.g.position.y = dy; npcs.push(Object.assign(p, { path: [[a, z], [b, z]], seg: 0, t: R(), speed: 0.6 + R() * 0.4, phase: R() * 6, y: dy })); }
    (spec.people || []).forEach((pp, i) => { const px = -20 + i * 18, pz = i % 2 ? 5.6 : -5.6; const p = person(px, pz, pst, { hat: pp.hat, kind: i % 2 ? 'officer' : undefined }); p.g.position.y = dy; idlers.push(p); venues.push({ key: pp.key, label: pp.label, x: px, z: pz, r: 2.2, person: true }); venueMarker(px, dy + 2.3, pz); });
    // pass 13: deck life: hatch and booms, rope coils, stewards, children, captain on the bridge wing
    { const hx = 44; box(5, 0.7, 4, mat('hatch', () => M({ map: woodTex('#6a5238', 'hatch') })), hx, dy + 0.35, 0, true, true); box(5.2, 0.12, 4.2, mat('tarp', () => M({ color: 0x3a3a30 })), hx, dy + 0.72, 0, false);
      const boom = box(0.2, 0.2, 9, mat('cranewood', () => M({ map: woodTex('#5a4630', 'crw') })), hx - 3, dy + 4, 0, true); boom.rotation.x = 0; boom.rotation.z = 0; boom.rotation.y = Math.PI / 2; boom.position.set(hx - 1, dy + 3.2, 0); boom.rotation.z = -0.35;
      for (let i = 0; i < 6; i++) { const rc = new THREE.Mesh(geo('ropecoil', () => new THREE.TorusGeometry(0.32, 0.07, 6, 16).rotateX(Math.PI / 2)), mat('rope', () => M({ color: 0xb8a070 }))); rc.position.set(rr(30, 48), dy + 0.07, (R() < 0.5 ? -1 : 1) * rr(4.5, 6.5)); scene.add(rc); const rc2 = rc.clone(); rc2.position.y += 0.12; rc2.scale.setScalar(0.85); scene.add(rc2); } }
    for (let i = 0; i < 2; i++) { const z = i ? 5.2 : -5.2; const p = person(-40, z, pst, { kind: 'sailor', color: '#f0ece4' }); p.g.position.y = dy; const tray = new THREE.Mesh(geo('tray', () => new THREE.CylinderGeometry(0.22, 0.22, 0.02, 14)), mat('brass', () => M({ color: 0xc8a050, metalness: 0.8, roughness: 0.35 }))); tray.position.set(0, -0.55, 0.25); p.armR.add(tray); p.armR.rotation.x = -1.3; npcs.push(Object.assign(p, { path: [[-44, z], [30, z]], seg: 0, t: R(), speed: 0.8, phase: 1, y: dy })); }
    for (let i = 0; i < 3; i++) { const z = (i % 2 ? 1 : -1) * 6.0; const p = person(rr(-10, 20), z, pst, { kind: i % 2 ? 'man' : 'woman', hat: 'none' }); p.g.position.y = dy; p.g.scale.setScalar(0.58); npcs.push(Object.assign(p, { path: [[-12 + i * 4, z], [8 + i * 4, z + (i % 2 ? -0.8 : 0.8)]], seg: 0, t: R(), speed: 1.6, phase: i, y: dy })); }
    { const cap = person(shp.bridgeX, 7.4, pst, { kind: 'officer' }); cap.g.position.y = dy + 5.35; cap.g.rotation.y = Math.PI / 2; idlers.push(cap); }
    // pass 20: bulkhead lamps along the deckhouse, with warm pools on the planking at night
    { const [hx, hl, hw] = shp.houses[0]; let nl = 0; for (let x = hx - hl / 2 + 3; x < hx + hl / 2 - 2; x += 8) for (const sz of [-1, 1]) { const lz = sz * (hw / 2 + 0.12); const lb = new THREE.Mesh(geo('bulklamp', () => new THREE.CylinderGeometry(0.14, 0.14, 0.3, 10)), glow('bulklampm', 0xfff0c8, 0xffc070, 2.2)); lb.position.set(x, dy + 2.4, lz); scene.add(lb);
        const pl = new THREE.Mesh(geo('lamppool', () => new THREE.CircleGeometry(4.2, 24).rotateX(-Math.PI / 2)), nightMat('lamppoolm', 0xffb060, 0.42)); pl.scale.setScalar(0.62); pl.position.set(x, dy + 0.05, sz * (hw / 2 + 1.6)); pl.renderOrder = 2; scene.add(pl);
        const h = new THREE.Sprite(nightMat('lamphalo', 0xffc880, 0.8, true)); h.position.set(x, dy + 2.4, lz + sz * 0.15); h.scale.setScalar(1.4); scene.add(h);
        if (nl++ < 6) { const l = new THREE.PointLight(0xffc080, 0, 9, 1.6); l.position.set(x, dy + 2.3, sz * (hw / 2 + 0.8)); l.userData.base = 5; scene.add(l); lampLights.push(l); } } }
    // pass 74: deck games: a shuffleboard court painted on the planks, players at quoits with their rope rings, a lady at her sketchbook
    { const court = new THREE.Mesh(new THREE.PlaneGeometry(10, 1.8), mat('shuffle', () => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, map: canvasTex('shufflet', 256, 48, (c, W, Hh) => { c.clearRect(0, 0, W, Hh); c.strokeStyle = 'rgba(240,236,226,0.85)'; c.lineWidth = 2; c.strokeRect(2, 2, W - 4, Hh - 4); for (const x of [40, 216]) { c.beginPath(); c.moveTo(x, 2); c.lineTo(x + (x < 128 ? -30 : 30), Hh / 2); c.lineTo(x, Hh - 2); c.stroke(); c.font = 'bold 12px serif'; c.fillStyle = 'rgba(240,236,226,0.85)'; c.fillText('10', x + (x < 128 ? -22 : 10), Hh / 2 + 4); } c.beginPath(); c.moveTo(128, 2); c.lineTo(128, Hh - 2); c.stroke(); }) }))); court.rotation.x = -Math.PI / 2; court.position.set(28, dy + 0.035, -4.4); scene.add(court);
      for (let k = 0; k < 4; k++) { const disc = new THREE.Mesh(geo('shufdisc', () => new THREE.CylinderGeometry(0.15, 0.15, 0.03, 12)), mat(k % 2 ? 'discred' : 'discblk', () => M({ color: k % 2 ? 0xa02a2a : 0x1a1a1a }))); disc.position.set(24 + k * 2.5, dy + 0.05, -4.4 + (k % 2 ? 0.3 : -0.3)); scene.add(disc); }
      const pl = person(22, -4.0, pst, { kind: 'man', hat: 'boater' }); pl.g.position.y = dy; pl.g.rotation.y = Math.PI / 2; const cue = new THREE.Mesh(geo('shufcue', () => new THREE.CylinderGeometry(0.015, 0.015, 1.6, 5).translate(0, -0.9, 0)), mat('wheelwood', () => M({ color: 0x5a3a1e }))); pl.armR.add(cue); pl.armR.rotation.x = -0.6; idlers.push(pl); tickers.push(t => { pl.armR.rotation.x = -0.6 - Math.max(0, Math.sin(t * 0.8)) * 0.5; });
      for (let k = 0; k < 2; k++) { const q = person(36 + k * 4, 4.4, pst, { kind: k ? 'woman' : 'man' }); q.g.position.y = dy; q.g.rotation.y = k ? Math.PI / 2 : -Math.PI / 2; const ring = new THREE.Mesh(geo('quoit', () => new THREE.TorusGeometry(0.12, 0.03, 5, 12)), mat('rope', () => M({ color: 0xb8a070 }))); ring.position.set(0, -0.6, 0.1); q.armR.add(ring); idlers.push(q); } const peg = new THREE.Mesh(geo('quoitpeg', () => new THREE.CylinderGeometry(0.03, 0.03, 0.3, 6)), mat('wheelwood', () => M({ color: 0x5a3a1e }))); peg.position.set(38, dy + 0.15, 4.4); scene.add(peg);
      const sk = person(-28, 5.9, pst, { kind: 'woman', hat: 'ladyhat' }); sk.g.position.y = dy; sk.g.rotation.y = Math.PI; sk.body.position.y = -0.42; sk.armR.rotation.x = -1.0; sk.armL.rotation.x = -0.9; const pad = new THREE.Mesh(geo('sketchpad', () => new THREE.PlaneGeometry(0.35, 0.26)), mat('sketchm', () => M({ color: 0xf6f0e0, side: THREE.DoubleSide }))); pad.position.set(0, 1.0, 0.32); pad.rotation.x = -0.9; sk.body.add(pad); box(0.5, 0.45, 0.5, mat('chair', () => M({ map: woodTex('#a07a4a', 'chair') })), -28, dy + 0.22, 5.9, false); idlers.push(sk); }
    // pass 75: dolphins leaping alongside, and flying fish skittering away from the bow in warm seas
    { const dm = M({ color: 0x3a4a58, roughness: 0.4 }), dolph = []; for (let k = 0; k < 4; k++) { const d = new THREE.Group(); const body = new THREE.Mesh(geo('dolphin', () => { const q = new THREE.CapsuleGeometry(0.35, 1.8, 4, 10).rotateZ(Math.PI / 2); return q; }), dm); d.add(body); const fin = new THREE.Mesh(geo('dfin', () => new THREE.ConeGeometry(0.18, 0.5, 4)), dm); fin.position.set(-0.1, 0.4, 0); fin.rotation.z = 0.4; d.add(fin); const tail = new THREE.Mesh(geo('dtail', () => new THREE.BoxGeometry(0.15, 0.06, 0.8)), dm); tail.position.x = -1.35; d.add(tail); d.visible = false; scene.add(d); dolph.push({ o: d, ph: k * 1.3, z: (k % 2 ? 1 : -1) * rr(10, 16), x: rr(20, 55) }); }
      tickers.push(t => dolph.forEach(d => { const c = ((t * 0.6 + d.ph) % 4); const on = c < 1.2; d.o.visible = on && !spec.canal; if (!on) return; const f = c / 1.2; d.o.position.set(d.x + f * 4, -3 + Math.sin(f * Math.PI) * 1.6, d.z); d.o.rotation.z = Math.cos(f * Math.PI) * 0.8; }));
      if (spec.warm) { const fm = M({ color: 0x8aa8c0, metalness: 0.6, roughness: 0.3 }), fish = []; for (let k = 0; k < 8; k++) { const f = new THREE.Group(); const b = new THREE.Mesh(geo('ffish', () => new THREE.CapsuleGeometry(0.06, 0.3, 3, 6).rotateZ(Math.PI / 2)), fm); f.add(b); for (const sz of [-1, 1]) { const w = new THREE.Mesh(geo('ffwing', () => new THREE.PlaneGeometry(0.25, 0.35)), mat('ffwingm', () => M({ color: 0xc8d8e8, transparent: true, opacity: 0.7, side: THREE.DoubleSide }))); w.position.set(0.02, 0.02, sz * 0.18); w.rotation.x = -Math.PI / 2; f.add(w); } f.visible = false; scene.add(f); fish.push({ o: f, ph: R() * 10, z: (R() < 0.5 ? 1 : -1) * rr(9, 20) }); }
        tickers.push(t => fish.forEach(f => { const c = (t * 0.5 + f.ph) % 5; const on = c < 1.6; f.o.visible = on; if (!on) return; const k = c / 1.6; f.o.position.set(62 - k * 25 + (f.ph % 3) * 4, -2.6 + Math.sin(k * Math.PI) * 0.7, f.z + Math.sign(f.z) * k * 8); f.o.rotation.y = Math.atan2(-Math.sign(f.z) * 8, -25); })); } }
    // pass 76: other ships on the horizon: a steamer trailing smoke, a full-rigged sailing ship heeled under her canvas
    if (!spec.canal) { const far = ship(-900, (R() < 0.5 ? -1 : 1) * rr(500, 700), 90, 12, 'generic', { profile: 'medium' }); far.g.position.y = -3; far.g.rotation.y = Math.PI; addSmoke(far, new THREE.Vector3(0.35, 0.2, -0.25), 0.9); tickers.push((t, dt) => { far.g.position.x += (dt || 0.016) * 4; if (far.g.position.x > 1200) far.g.position.x = -1200; });
      const sg = new THREE.Group(); const sh2 = new THREE.Mesh(new THREE.BoxGeometry(50, 5, 9), M({ color: 0x1a1a1a })); sg.add(sh2); const sailM2 = M({ color: 0xece4d0, side: THREE.DoubleSide, roughness: 1 }); for (const mx of [-15, 0, 15]) { const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.4, 40, 6), M({ color: 0x3a2a1a })); mast.position.set(mx, 20, 0); sg.add(mast); for (let k = 0; k < 4; k++) { const sail = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 4, 2), sailM2); const w = 18 - k * 3; sail.scale.set(w, 7, 1); sail.position.set(mx, 9 + k * 7.5, 0.6); sail.rotation.y = Math.PI / 2 + 0.25; const pa = sail.geometry; sg.add(sail); } } sg.rotation.z = 0.08; sg.rotation.y = 0.5; sg.position.set(rr(-200, 300), -2, (R() < 0.5 ? -1 : 1) * rr(450, 650)); scene.add(sg); tickers.push((t, dt) => { sg.position.x -= (dt || 0.016) * 3; if (sg.position.x < -1200) sg.position.x = 1200; }); }
    // door to the saloon below
    const hw0 = shp.houses[0][2]; box(1.1, 2.1, 0.08, mat('door', () => M({ color: 0x3b2616 })), -20, dy + 1.05, hw0 / 2 + 0.05, false);
    box(1.1, 2.1, 0.08, mat('door', () => M({ color: 0x3b2616 })), -8, dy + 1.05, -hw0 / 2 - 0.05, false);
    venues.push({ key: 'cabin', label: 'Your cabin', x: -8, z: -hw0 / 2 - 0.7, r: 1.6 }); venueMarker(-8, dy + 2.5, -hw0 / 2 - 0.6);
    venues.push({ key: 'saloon', label: 'Companionway: down to the dining saloon', x: -20, z: hw0 / 2 + 0.7, r: 1.6 }); venueMarker(-20, dy + 2.5, hw0 / 2 + 0.6);
    // canvas awnings in warm seas
    if (spec.warm) { const aw = mat('awning', () => M({ color: 0xf6f0e0, emissive: 0x5a5448, side: THREE.DoubleSide, roughness: 1 })); for (const sz of [-1, 1]) { const a2 = new THREE.Mesh(new THREE.PlaneGeometry(80, 3.2), aw); a2.rotation.x = -Math.PI / 2 + sz * 0.08; a2.position.set(-4, dy + 3.1, sz * 5.7); a2.castShadow = false; scene.add(a2); for (let x = -42; x <= 34; x += 6) box(0.06, 3.1, 0.06, mat('iron', () => M({ color: 0x1e1e1e })), x, dy + 1.55, sz * 7.1, false); } }
    // passengers resting in deck chairs
    for (let i = 0; i < 6; i++) { const cx = rr(-44, 38), cz = (R() < 0.5 ? -1 : 1) * 6.4; box(0.7, 0.35, 1.7, mat('chair', () => M({ map: woodTex('#a07a4a', 'chair') })), cx, dy + 0.3, cz, true, true); const p = person(cx, cz, pst, { kind: R() < 0.5 ? 'woman' : 'man' }); p.g.position.y = dy; p.g.rotation.y = cz > 0 ? Math.PI : 0; p.body.rotation.x = -1.1; p.body.position.set(0, 0.55, cz > 0 ? 0.55 : -0.55); idlers.push(p); const rc = pick(['#6a2a2a', '#2a4a3a', '#3a3a5a', '#7a5a2a']); const rug = new THREE.Mesh(geo('rug2', () => new THREE.BoxGeometry(0.75, 0.06, 1.1)), mat('plaid' + rc, () => M({ map: canvasTex('plaid' + rc, 32, 32, (c, W, Hh) => { c.fillStyle = rc; c.fillRect(0, 0, W, Hh); c.fillStyle = 'rgba(0,0,0,0.3)'; for (let k = 0; k < W; k += 8) { c.fillRect(k, 0, 3, Hh); c.fillRect(0, k, W, 3); } c.fillStyle = 'rgba(240,220,160,0.5)'; for (let k = 4; k < W; k += 16) { c.fillRect(k, 0, 1, Hh); c.fillRect(0, k, W, 1); } }) }))); rug.position.set(cx, dy + 0.62, cz + (cz > 0 ? -0.35 : 0.35)); scene.add(rug); }
    // pass 39: deck fittings: ship's bell on the forecastle, signal flags dressed from the foremast, binnacle and wheel on the docking bridge, ventilating skylights
    { const brass = mat('brass', () => M({ color: 0xc8a050, metalness: 0.8, roughness: 0.35 })), wood = mat('cranewood', () => M({ map: woodTex('#5a4630', 'crw') }));
      const bellG = new THREE.Group(); bellG.position.set(49, dy, 0); for (const sz of [-0.45, 0.45]) { const post = new THREE.Mesh(geo('bellpost', () => new THREE.BoxGeometry(0.12, 1.9, 0.12)), wood); post.position.set(0, 0.95, sz); bellG.add(post); } const bar = new THREE.Mesh(geo('bellbar', () => new THREE.BoxGeometry(0.12, 0.12, 1.0)), wood); bar.position.y = 1.9; bellG.add(bar); const bell = new THREE.Mesh(geo('bell', () => lathe([[0.001, 0.32], [0.08, 0.31], [0.12, 0.2], [0.14, 0.05], [0.19, 0.0], [0.001, 0.0]])), brass); bell.position.y = 1.5; bellG.add(bell); scene.add(bellG); tickers.push(t => { bell.rotation.x = Math.sin(t * 0.9) * 0.08 * (0.3 + seaState); });
      const fc = ['#c8201e', '#f0e8d0', '#1e3a8a', '#e8c020', '#1a1a1a']; const pts = []; const a3 = new THREE.Vector3(shp.foreX + 0.06 * shp.mastH * 0.75, dy + shp.mastH * 0.75, 0), b3 = new THREE.Vector3(shp.len / 2 - 1, dy + 1.3, 0);
      const lineG = new THREE.BufferGeometry().setFromPoints([a3, b3]); scene.add(new THREE.Line(lineG, new THREE.LineBasicMaterial({ color: 0x2a2018 }))); const flags = [];
      for (let k = 1; k < 10; k++) { const pnt = a3.clone().lerp(b3, k / 10); const c2 = fc[(k * 3) % fc.length], c3 = fc[(k * 7 + 1) % fc.length]; const fm = mat('sigflag' + c2 + c3 + (k % 2), () => M({ side: THREE.DoubleSide, map: canvasTex('sigf' + c2 + c3 + (k % 2), 16, 16, (c, W, Hh) => { c.fillStyle = c2; c.fillRect(0, 0, W, Hh); c.fillStyle = c3; if (k % 2) c.fillRect(0, 0, W / 2, Hh); else c.fillRect(4, 4, 8, 8); }) })); const fl = new THREE.Mesh(geo(k % 3 ? 'sigsq' : 'sigtri', () => k % 3 ? new THREE.PlaneGeometry(0.9, 0.7).translate(0.45, -0.35, 0) : new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(1.1, -0.35), new THREE.Vector2(0, -0.7)]))), fm); fl.position.copy(pnt); fl.rotation.y = Math.PI / 2; scene.add(fl); flags.push({ m: fl, ph: k }); }
      tickers.push(t => flags.forEach(f => { f.m.rotation.y = Math.PI / 2 + Math.sin(t * 3 + f.ph) * 0.35; }));
      const bx3 = -40; const binn = new THREE.Mesh(geo('binnacle', () => new THREE.CylinderGeometry(0.22, 0.28, 1.1, 12)), wood); binn.position.set(bx3, dy + 0.55, 0); scene.add(binn); const dome = new THREE.Mesh(geo('binndome', () => new THREE.SphereGeometry(0.24, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2)), brass); dome.position.set(bx3, dy + 1.1, 0); scene.add(dome);
      const wheel = new THREE.Group(); wheel.position.set(bx3 - 1.2, dy + 1.25, 0); const rim = new THREE.Mesh(geo('wheelrim', () => new THREE.TorusGeometry(0.55, 0.04, 6, 24)), wood); wheel.add(rim); for (let k = 0; k < 8; k++) { const sp = new THREE.Mesh(geo('wheelspoke', () => new THREE.CylinderGeometry(0.025, 0.025, 1.4, 5)), wood); sp.rotation.z = k * Math.PI / 4; wheel.add(sp); } wheel.rotation.y = Math.PI / 2; scene.add(wheel); const ped = new THREE.Mesh(geo('wheelped', () => new THREE.BoxGeometry(0.3, 1.2, 0.3)), wood); ped.position.set(bx3 - 1.35, dy + 0.6, 0); scene.add(ped); tickers.push(t => { wheel.rotation.x = Math.sin(t * 0.4) * 0.3; }); }
    if (spec.landFar) { const lg = new THREE.PlaneGeometry(1400, 200, 100, 10); const pa = lg.attributes.position; for (let i = 0; i < pa.count; i++) { const x = pa.getX(i), y = pa.getY(i); pa.setZ(i, ((y + 100) / 200) * (20 + Math.sin(x * 0.01) * 15 + Math.sin(x * 0.037) * 8)); } lg.computeVertexNormals(); const lm = new THREE.Mesh(lg, M({ color: spec.landFar, flatShading: true, roughness: 1 })); lm.rotation.x = -Math.PI / 2 + 1.25; lm.position.set(0, -10, spec.landSide === 'port' ? -700 : 700); if (spec.landSide !== 'port') lm.rotation.y = Math.PI; scene.add(lm); }
    if (spec.canal) { const bm = M({ color: 0xd8c08a, roughness: 1 }); for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.BoxGeometry(3000, 4, 60), bm); b.position.set(0, -1.5, s * 50); scene.add(b); } seaSpeed = 1.2;
      // pass 63: life on the canal banks: camel trains plodding along the towpath, a signal station with its mast and balls, palms at the gare, dunes beyond
      const bankItems = []; const camels = [];
      for (let k = 0; k < 2; k++) { const zz = k ? 24 : -24; const x0 = rr(-120, 60); for (let j = 0; j < 5; j++) { const c = quadruped('camel'); c.g.position.set(x0 - j * 4.2, 0.5, zz); c.g.rotation.y = k ? Math.PI : 0; scene.add(c.g); camels.push({ q: c, dir: k ? -1 : 1, ph: j }); } const dr = person(x0 + 2.2, zz + 0.8, { fam: 'egypt', cloth: ['#f2efe6'] }, { kind: 'robe' }); dr.g.position.y = 0.5; dr.g.rotation.y = k ? -Math.PI / 2 : Math.PI / 2; camels.push({ man: dr, dir: k ? -1 : 1 }); }
      const stn = new THREE.Group(); const wh2 = mat('lmwhite', () => M({ map: plasterTex('#f0ebe0') })); const hut = new THREE.Mesh(new THREE.BoxGeometry(8, 4, 5), wh2); hut.position.y = 2; stn.add(hut); const roofS = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.3, 5.6), mat('roof#8a3a2a', () => M({ color: 0x8a3a2a }))); roofS.position.y = 4.15; stn.add(roofS); const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 14, 6), mat('lamppost', () => M({ color: 0x22201c }))); mast.position.set(5, 7, 0); stn.add(mast); const yard = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 5), mast.material); yard.position.set(5, 12, 0); stn.add(yard); for (const bz of [-2, 0, 2]) if (R() < 0.7) { const ball = new THREE.Mesh(new THREE.SphereGeometry(0.45, 10, 8), mat('dark0', () => M({ color: 0x1b1714 }))); ball.position.set(5, 11.2, bz); stn.add(ball); }
      for (let k = 0; k < 4; k++) { cityRoot = new THREE.Group(); palm(0, 0, 0.9); const pg2 = cityRoot; cityRoot = null; pg2.position.set(-8 + k * 4, 0, 4 + (k % 2) * 2); stn.add(pg2); }
      stn.position.set(80, 0.5, 30); scene.add(stn);
      for (let k = 0; k < 14; k++) { const d = new THREE.Mesh(geo('dune', () => new THREE.SphereGeometry(30, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2)), mat('dunem', () => M({ color: 0xd8b880, roughness: 1, flatShading: true }))); d.scale.set(rr(1.2, 2.4), rr(0.12, 0.3), rr(0.6, 1)); d.position.set(rr(-700, 700), 0, (R() < 0.5 ? -1 : 1) * rr(120, 260)); scene.add(d); }
      tickers.push((t, dt) => { dt = dt || 0.016; camels.forEach(c => { const o = c.q ? c.q.g : c.man.g; o.position.x += c.dir * 0.9 * dt - seaSpeed * dt; if (o.position.x < -300) o.position.x += 600; if (o.position.x > 300) o.position.x -= 600; if (c.q) c.q.legs.forEach((l, i) => { l.rotation.z = Math.sin(t * 3 + i * 1.6 + c.ph) * 0.35; }); else if (c.man.legL) { c.man.legL.rotation.x = Math.sin(t * 5) * 0.4; c.man.legR.rotation.x = -Math.sin(t * 5) * 0.4; } }); stn.position.x -= seaSpeed * dt; if (stn.position.x < -400) stn.position.x += 800; }); }
    P.x = -30; P.z = 5.4; P.y = dy + 1.65; yaw = -Math.PI / 2 + 0.3; pitch = 0;
    setTime(spec.hour, st); scene.userData.st = st;
    if (spec.storm) addPrecip(false);
    if (!spec.canal && spec.sea > 0.4) addSpray(58, dy - 1.5, spec.storm ? 1.4 : 0.9);
    running = true;
  }

  // ---------- TRAIN (pass 5: Pullman car, scenery both sides) ----------
  let trainScroll = null;
  function sceneryItem(kind, spec, x, z) {
    const g = new THREE.Group();
    if (kind === 'tree') { if (spec.desert) { const c = new THREE.Mesh(geo('yucca', () => new THREE.CylinderGeometry(0.2, 0.3, 3, 6)), mat('yuccat', () => M({ color: 0x6a5a3a }))); c.position.y = 1.5; g.add(c); for (let i = 0; i < 3; i++) { const a = new THREE.Mesh(geo('yuccaarm', () => new THREE.CylinderGeometry(0.15, 0.18, 1.6, 6)), c.material); a.position.set(Math.cos(i * 2.1) * 0.6, 3, Math.sin(i * 2.1) * 0.6); a.rotation.set(Math.sin(i * 2.1) * 0.6, 0, -Math.cos(i * 2.1) * 0.6); g.add(a); const tuft = new THREE.Mesh(geo('yuccatuft', () => new THREE.SphereGeometry(0.45, 6, 5)), mat('yuccal', () => M({ color: 0x5a6a3a }))); tuft.position.set(Math.cos(i * 2.1) * 1.1, 3.8, Math.sin(i * 2.1) * 1.1); g.add(tuft); } } else { const t = new THREE.Mesh(geo('ttrunk', () => new THREE.CylinderGeometry(0.15, 0.25, 2.2, 6)), mat('ttrunkm', () => M({ color: 0x4a3a2a }))); t.position.y = 1.1; g.add(t); const c = new THREE.Mesh(geo(spec.snow ? 'tcone' : 'tball', () => spec.snow ? new THREE.ConeGeometry(2, 6, 7) : new THREE.SphereGeometry(2.2, 8, 6)), mat(spec.snow ? 'tsnow' : 'tleaf', () => M({ color: spec.snow ? 0x3a5040 : 0x4a6a32, flatShading: true }))); c.position.y = spec.snow ? 4.5 : 3.8; g.add(c); if (spec.snow) { const cap = new THREE.Mesh(geo('tcap', () => new THREE.ConeGeometry(1.2, 2, 7)), mat('snowm', () => M({ color: 0xf2f4f8 }))); cap.position.y = 6.6; g.add(cap); } } }
    else if (kind === 'farm') { const wc = pick(['#c8b088', '#e8e0d0', '#9a3a2a', '#b8a888']); const hse = new THREE.Mesh(geo('farmh', () => new THREE.BoxGeometry(6, 4, 5)), mat('farm' + wc, () => M({ map: woodTex(wc, 'clap') }))); hse.position.y = 2; g.add(hse); const roof = new THREE.Mesh(geo('farmr', () => new THREE.ConeGeometry(4.6, 2.6, 4).rotateY(Math.PI / 4)), mat('farmroof', () => M({ color: spec.snow ? 0xe8ecf0 : 0x5a4a3a }))); roof.position.y = 5.3; roof.scale.set(1.05, 1, 0.85); g.add(roof); const barn = new THREE.Mesh(geo('barn', () => new THREE.BoxGeometry(8, 6, 7)), mat('barnm', () => M({ map: woodTex('#8a2a1e', 'barn') }))); barn.position.set(11, 3, 2); g.add(barn); const silo = new THREE.Mesh(geo('silo', () => new THREE.CylinderGeometry(1.4, 1.4, 9, 10)), mat('silom', () => M({ color: 0x9a948a }))); silo.position.set(17, 4.5, 3); g.add(silo); }
    else if (kind === 'fence') { for (let i = 0; i < 10; i++) { const p = new THREE.Mesh(geo('fpost', () => new THREE.BoxGeometry(0.12, 1.2, 0.12)), mat('fwood', () => M({ color: 0x6a5a48 }))); p.position.set(i * 2.5, 0.6, 0); g.add(p); } for (const y of [0.5, 1.0]) { const r = new THREE.Mesh(geo('frail', () => new THREE.BoxGeometry(25, 0.08, 0.06).translate(11.25, 0, 0)), mat('fwood', () => M({ color: 0x6a5a48 }))); r.position.y = y; g.add(r); } }
    else if (kind === 'station') { const sm = mat('stn', () => M({ map: woodTex('#c8a878', 'stn') })); const b = new THREE.Mesh(geo('stnb', () => new THREE.BoxGeometry(12, 4, 6)), sm); b.position.y = 2; g.add(b); const r = new THREE.Mesh(geo('stnr', () => new THREE.BoxGeometry(16, 0.3, 9)), mat('stnroof', () => M({ color: 0x4a3a2a }))); r.position.y = 4.3; g.add(r); const pl = new THREE.Mesh(geo('stnp', () => new THREE.BoxGeometry(40, 0.5, 4)), mat('plat', () => M({ map: stoneTex('#9a948a') }))); pl.position.set(0, -0.95, -4.5); g.add(pl); const tank = new THREE.Mesh(geo('wtank', () => new THREE.CylinderGeometry(2.4, 2.4, 3.5, 12)), mat('tank', () => M({ map: woodTex('#7a5a3a', 'tank') }))); tank.position.set(20, 6, 0); g.add(tank); for (const sx of [-1.8, 1.8]) for (const sz of [-1.8, 1.8]) { const l = new THREE.Mesh(geo('tleg', () => new THREE.BoxGeometry(0.25, 4.5, 0.25)), mat('fwood', () => M({ color: 0x6a5a48 }))); l.position.set(20 + sx, 2.0, sz); g.add(l); } const p = person(-3, -3.5, STY.american); scene.remove(p.g); g.add(p.g); p.g.position.y = -0.7; p.g.rotation.y = Math.PI; }
    g.position.set(x, -1.2, z); g.traverse(o => { if (o.isMesh) o.castShadow = true; }); scene.add(g); return g;
  }
  function buildTrain(spec) {
    reset(); mode = 'train'; R = mulberry32(hashStr(spec.carrier || 'train'));
    const ter = spec.terrain || (spec.desert ? 'desert' : 'farm');
    const skyFog = { delta: '#e2dcc0', desert: '#e4d4b4', alps: '#c8d0d8', india: '#e0d8b8', prairie: '#d8d4c0', canada: '#d0d8e0', rockies: '#d0d4d8', levant: '#e8e0c8', farm: spec.snow ? '#d4dae0' : '#c8ccc0' };
    const st = { sky: spec.sky || ['#8aa6c0', '#e0e0d6'], fog: skyFog[ter] || '#c8c4b4', fogDensity: ter === 'farm' ? 0.006 : 0.004 };
    weatherRain = 0; scene.userData.grade = ({ delta: 'egypt', desert: 'desert', india: 'india', alps: 'alps', levant: 'levant', prairie: 'western', canada: 'alps', rockies: 'alps', farm: spec.region === 'europe' || spec.region === 'britain' ? 'english' : 'western' })[ter] || 'western'; addSky(st);
    const fieldCols = { delta: ['#5a7a32', '#6e8e3a', '#8a9a4a', '#4e6e2e', '#a8a060'], farm: ['#5a7a3a', '#6a8a42', '#7a7a42', '#4a6a32', '#8a8a5a'], prairie: ['#a89a62', '#b8a870', '#9a8a58', '#c0b07a'], india: ['#7a9a42', '#8aa84a', '#a89a5a', '#6a8a3a'], levant: ['#b8a878', '#a89868', '#9a9a6a'], canada: ['#e8ecf0'], alps: ['#e8ecf0', '#d8dce0'], rockies: ['#c8b890', '#d8ccb0'] };
    const fieldTex = spec.snow || ter === 'alps' || ter === 'canada' ? dirtTex('#e4e8ec') : ter === 'desert' ? dirtTex('#c8a878') : canvasTex('fields' + ter, 256, 256, (g, w, h) => { const cols = fieldCols[ter] || fieldCols.farm; for (let i = 0; i < 6; i++) { g.fillStyle = cols[i % cols.length]; g.fillRect(0, i * h / 6, w, h / 6); g.fillStyle = 'rgba(0,0,0,0.08)'; for (let y = i * h / 6; y < (i + 1) * h / 6; y += 4) g.fillRect(0, y, w, 1); if (ter === 'farm') { g.fillStyle = 'rgba(40,60,20,0.6)'; g.fillRect(0, (i + 1) * h / 6 - 2, w, 3); } } noise(g, w, h, 0.1); });
    fieldTex.repeat.set(30, 30);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), M({ map: fieldTex })); ground.rotation.x = -Math.PI / 2; ground.position.y = -1.2; ground.receiveShadow = true; scene.add(ground);
    const btex = dirtTex('#6a625a').clone(); btex.needsUpdate = true; btex.repeat.set(230, 1); const ballast = new THREE.Mesh(new THREE.PlaneGeometry(1400, 6), M({ map: btex })); ballast.rotation.x = -Math.PI / 2; ballast.position.y = -1.18; scene.add(ballast);
    trainScroll = { tex: fieldTex, tex2: btex, speed: spec.speed || 18, items: [] };
    const pm = mat('pole', () => M({ color: 0x5a4632 }));
    for (const pz of [8, -9]) for (let i = 0; i < 24; i++) { const p = new THREE.Group(); const post = new THREE.Mesh(geo('polepost', () => new THREE.CylinderGeometry(0.1, 0.13, 7.5, 6)), pm); post.position.y = 3.4; p.add(post); const arm = new THREE.Mesh(geo('polearm', () => new THREE.BoxGeometry(0.12, 0.12, 1.6)), pm); arm.position.y = 6.6; p.add(arm); p.position.set(-216 + i * 18, -1.2, pz); scene.add(p); trainScroll.items.push({ o: p, span: 432 }); }
    const wl = []; for (const pz of [8, -9]) for (const dz of [-0.7, 0.7]) wl.push(-300, 5.35, pz + dz, 300, 5.35, pz + dz); const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wl, 3)); scene.add(new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: 0x2a2a2a })));
    terrainScenery(ter, spec);
    // Interior by style
    if (spec.style === 'euro') interiorEuro(spec); else if (spec.style === 'india') interiorIndia(spec); else interiorPullman(spec);
    // locomotive smoke and steam drifting past the windows
    const stex = smokeTex(); for (let i = 0; i < 18; i++) { const sm = new THREE.Sprite(new THREE.SpriteMaterial({ map: stex, color: 0xd8d8d8, transparent: true, depthWrite: false, opacity: 0.0 })); sm.position.set(rr(-60, 60), rr(3.2, 6.5), (R() < 0.5 ? -1 : 1) * rr(2, 6)); scene.add(sm); trainScroll.items.push({ o: sm, span: 120, par: 1.15, smoke: true }); }
    if (spec.snow || ter === 'alps' || ter === 'canada') addPrecip(true);
    setTime(spec.hour, st); scene.userData.st = st;
    running = true;
  }
  function terrainScenery(ter, spec) {
    const sp = Object.assign({}, spec, { snow: spec.snow || ter === 'alps' || ter === 'canada', desert: ter === 'desert' });
    const treeKind = ter === 'india' || ter === 'delta' ? 'palm' : ter === 'levant' ? 'olive' : 'tree';
    for (const sgn of [1, -1]) {
      const nT = ter === 'prairie' ? 12 : ter === 'desert' ? 40 : 60;
      for (let i = 0; i < nT; i++) { const zz = sgn * rr(14, 240); let it; if (treeKind === 'palm' || treeKind === 'olive') { cityRoot = new THREE.Group(); scene.add(cityRoot); treeKind === 'palm' ? palm(0, 0, 0.9) : olive(0, 0); it = cityRoot; cityRoot = null; it.position.set(rr(-320, 320), -1.2, zz); } else it = sceneryItem('tree', sp, rr(-320, 320), zz); trainScroll.items.push({ o: it, span: 640, par: Math.min(1, 14 / Math.abs(zz)) }); }
      if (ter === 'farm' || ter === 'prairie' || ter === 'canada') for (let i = 0; i < 5; i++) { const zz = sgn * rr(40, 160); const it = sceneryItem('farm', sp, rr(-320, 320), zz); it.rotation.y = R() * 6; trainScroll.items.push({ o: it, span: 640, par: 14 / Math.abs(zz) }); }
      if (ter === 'india' || ter === 'levant' || ter === 'delta') for (let i = 0; i < 7; i++) { const zz = sgn * rr(30, 140); const g = new THREE.Group(); for (let k = 0; k < 4; k++) { const hut = new THREE.Mesh(geo('hut', () => new THREE.BoxGeometry(3, 2.2, 3)), mat(ter === 'india' || ter === 'delta' ? 'hutmud' : 'hutstone', () => M({ color: ter === 'india' || ter === 'delta' ? 0xb8946a : 0xd8ccae }))); hut.position.set(k * 4.5, 1.1, (k % 2) * 3); g.add(hut); const rf = new THREE.Mesh(geo(ter === 'india' ? 'thatch' : 'flatroof', () => ter === 'india' ? new THREE.ConeGeometry(2.5, 1.6, 6) : new THREE.BoxGeometry(3.2, 0.2, 3.2)), mat(ter === 'india' ? 'thatchm' : 'hutstone', () => M({ color: ter === 'india' ? 0x9a8650 : 0xd8ccae }))); rf.position.set(k * 4.5, ter === 'india' ? 2.9 : 2.3, (k % 2) * 3); g.add(rf); } g.position.set(rr(-320, 320), -1.2, zz); g.traverse(o => o.castShadow = true); scene.add(g); trainScroll.items.push({ o: g, span: 640, par: 14 / Math.abs(zz) }); }
      if (ter !== 'desert' && ter !== 'alps') for (let i = 0; i < 6; i++) { const zz = sgn * rr(18, 40); const it = sceneryItem('fence', sp, rr(-320, 320), zz); trainScroll.items.push({ o: it, span: 640, par: 14 / Math.abs(zz) }); }
      if (ter === 'desert' || ter === 'rockies') for (let i = 0; i < 6; i++) { const zz = sgn * rr(120, 300); const mesa = new THREE.Mesh(geo('mesa', () => new THREE.CylinderGeometry(22, 30, 26, 7)), mat('mesam', () => M({ color: 0xa8704a, flatShading: true }))); mesa.position.set(rr(-320, 320), 11, zz); mesa.scale.set(rr(0.6, 1.6), rr(0.5, 1.3), rr(0.6, 1.2)); scene.add(mesa); trainScroll.items.push({ o: mesa, span: 640, par: 14 / Math.abs(zz) }); }
    }
    { const it = sceneryItem('station', sp, 300, 9); trainScroll.items.push({ o: it, span: 1400 }); }
    // pass 61: passing scenery: a goods train on the other line, an iron truss bridge over a river, cattle and buffalo grazing
    { const ft = new THREE.Group(); const dark = mat('loco', () => M({ color: 0x1a1a1a, metalness: 0.4, roughness: 0.5 })), wagM = mat('wagon', () => M({ map: woodTex('#6a3a22', 'wagon') }));
      const boiler = new THREE.Mesh(geo('fboiler', () => new THREE.CylinderGeometry(0.9, 0.9, 6, 14).rotateZ(Math.PI / 2)), dark); boiler.position.set(0, 1.8, 0); ft.add(boiler); const cab = new THREE.Mesh(geo('fcab', () => new THREE.BoxGeometry(2.4, 2.6, 2.6)), dark); cab.position.set(-4, 2.2, 0); ft.add(cab); const stk = new THREE.Mesh(geo('fstack', () => new THREE.CylinderGeometry(0.4, 0.3, 1.4, 10)), dark); stk.position.set(2.4, 3.2, 0); ft.add(stk);
      for (let k = 0; k < 14; k++) { const wg = new THREE.Mesh(geo('fwagon', () => new THREE.BoxGeometry(5.2, 2.2, 2.4)), k % 3 === 2 ? mat('wagongrey', () => M({ color: 0x5a5a56 })) : wagM); wg.position.set(-8.5 - k * 5.6, 1.6, 0); ft.add(wg); for (const wx of [-1.8, 1.8]) for (const wz of [-1.1, 1.1]) { const wh = new THREE.Mesh(geo('fwheel', () => new THREE.CylinderGeometry(0.42, 0.42, 0.1, 10).rotateX(Math.PI / 2)), dark); wh.position.set(-8.5 - k * 5.6 + wx, 0.42, wz); ft.add(wh); } }
      ft.position.set(900, -1.2, -5.2); scene.add(ft); trainScroll.items.push({ o: ft, span: 2400, par: 2.3 }); }
    if (ter !== 'desert') { const br = new THREE.Group(); const iron = mat('bridgeiron', () => M({ color: 0x3a4048, metalness: 0.5, roughness: 0.5 }));
      const river = new THREE.Mesh(new THREE.PlaneGeometry(40, 600), M({ color: 0x3a5a62, roughness: 0.15, metalness: 0.3 })); river.rotation.x = -Math.PI / 2; river.position.set(0, -1.15, 0); br.add(river);
      for (const sz of [-2.3, 2.3]) { for (const y of [0, 6]) { const ch = new THREE.Mesh(geo('bchord', () => new THREE.BoxGeometry(44, 0.35, 0.35)), iron); ch.position.set(0, y + 0.2, sz); br.add(ch); } for (let k = 0; k <= 11; k++) { const v = new THREE.Mesh(geo('bvert', () => new THREE.BoxGeometry(0.3, 6, 0.3)), iron); v.position.set(-22 + k * 4, 3.2, sz); br.add(v); if (k < 11) { const d = new THREE.Mesh(geo('bdiag', () => new THREE.BoxGeometry(0.22, 7.2, 0.22)), iron); d.position.set(-20 + k * 4, 3.2, sz); d.rotation.z = (k % 2 ? 1 : -1) * 0.59; br.add(d); } } }
      for (let k = 0; k <= 11; k++) { const tb = new THREE.Mesh(geo('btop', () => new THREE.BoxGeometry(0.25, 0.25, 4.6)), iron); tb.position.set(-22 + k * 4, 6.2, 0); br.add(tb); }
      br.position.set(600, -1.2, 0); scene.add(br); trainScroll.items.push({ o: br, span: 1800 }); }
    if (['farm', 'prairie', 'india', 'levant', 'delta'].includes(ter)) for (let i = 0; i < 10; i++) { const kind = ter === 'india' ? 'ox' : ter === 'delta' ? (i % 3 === 0 ? 'camel' : i % 3 === 1 ? 'donkey' : 'ox') : ter === 'levant' ? (i % 3 ? 'donkey' : 'camel') : (i % 4 ? 'ox' : 'horse'); const q = quadruped(kind); const zz = (R() < 0.5 ? -1 : 1) * rr(16, 60); q.g.position.set(rr(-300, 300), -1.2, zz); q.g.rotation.y = R() * 6; q.g.children[2] && (q.g.children[2].rotation.z = -1.2); scene.add(q.g); trainScroll.items.push({ o: q.g, span: 640, par: Math.min(1, 14 / Math.abs(zz)) }); }
    if (ter === 'alps' || ter === 'canada') { const tg = new THREE.Group(); const tm = mat('tunnel', () => M({ map: stoneTex('#5a5650') })); for (const sz of [-1, 1]) { const w = new THREE.Mesh(new THREE.BoxGeometry(90, 9, 1.5), tm); w.position.set(0, 3.3, sz * 3.6); w.castShadow = true; tg.add(w); } const roof = new THREE.Mesh(new THREE.BoxGeometry(90, 1.5, 9), tm); roof.position.set(0, 7.9, 0); roof.castShadow = true; tg.add(roof); const hill = new THREE.Mesh(new THREE.SphereGeometry(60, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat('tunhill', () => M({ color: 0xd8dce0, flatShading: true }))); hill.position.set(0, -2, 0); hill.scale.set(1, 0.5, 1); tg.add(hill); tg.position.set(500, -1.2, 0); scene.add(tg); trainScroll.items.push({ o: tg, span: 1600 }); }
    const hgt = { delta: 12, alps: 220, canada: 200, rockies: 170, india: 25, prairie: 18, desert: 60, levant: 60, farm: 40 }[ter] || 35;
    const mcol = { delta: 0xc8b088, alps: 0xd8dee8, canada: 0xc8d0dc, rockies: 0x8a7a6a, desert: 0xb08a62, india: 0x7a8a62, prairie: 0x9a9a72, levant: 0xb8a882, farm: 0x6a7a62 }[ter] || 0x6a7a62;
    for (const sgn of [1, -1]) { const lg = new THREE.PlaneGeometry(2600, 300, 130, 12); const pa = lg.attributes.position; for (let i = 0; i < pa.count; i++) { const x = pa.getX(i), y = pa.getY(i); pa.setZ(i, ((y + 150) / 300) * hgt * (0.55 + 0.4 * Math.abs(Math.sin(x * 0.006 + sgn)) + 0.25 * Math.sin(x * 0.021) + 0.1 * Math.sin(x * 0.07))); } lg.computeVertexNormals(); const mtn = new THREE.Mesh(lg, M({ color: mcol, flatShading: true, roughness: 1 })); mtn.rotation.x = -Math.PI / 2 + 1.3; if (sgn > 0) mtn.rotation.y = Math.PI; mtn.position.set(0, -20, sgn * 680); scene.add(mtn); }
  }
  function interiorPullman(spec) {
    // Pullman car interior
    const Lc = 16, Wd = 2.9, Hc = 2.7;
    const wood = M({ map: canvasTex('pullman', 128, 128, (g, w, h) => { g.fillStyle = '#5a2e14'; g.fillRect(0, 0, w, h); g.fillStyle = '#7a4420'; g.fillRect(8, 8, w - 16, h - 16); g.strokeStyle = '#c8a050'; g.lineWidth = 1.5; g.strokeRect(14, 14, w - 28, h - 28); g.beginPath(); g.ellipse(w / 2, h / 2, 22, 30, 0, 0, 7); g.stroke(); noise(g, w, h, 0.06); }) });
    const plush = M({ color: spec.plush || 0x8a2a2e, roughness: 1, map: canvasTex('tufted', 32, 32, (g, w, h) => { g.fillStyle = '#c8c0b8'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 8) for (let x = (y / 8) % 2 ? 4 : 0; x < w; x += 8) { const gr = g.createRadialGradient(x, y, 0.5, x, y, 5); gr.addColorStop(0, 'rgba(40,20,20,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0.06)'); g.fillStyle = gr; g.fillRect(x - 5, y - 5, 10, 10); } }, [3, 3]) }), brass = mat('brass', () => M({ color: 0xc8a050, metalness: 0.8, roughness: 0.35 }));
    const carpet = M({ map: canvasTex('runner', 64, 64, (g, w, h) => { g.fillStyle = '#4a1a2a'; g.fillRect(0, 0, w, h); g.fillStyle = '#8a6a3a'; g.fillRect(0, 0, w, 4); g.fillRect(0, h - 4, w, 4); for (let i = 0; i < 4; i++) { g.fillStyle = '#6a2a3a'; g.fillRect(8 + i * 14, 18, 8, 28); } }) }); carpet.map.repeat.set(Lc / 1.5, 1);
    box(Lc, 0.1, Wd, M({ color: 0x3a2a20 }), 0, 0, 0, false); box(Lc, 0.02, 0.9, carpet, 0, 0.06, 0, false);
    box(Lc, 0.08, Wd, M({ color: 0xe8dcc0 }), 0, Hc, 0, false); box(Lc, 0.5, 1.2, M({ color: 0xece2c8 }), 0, Hc + 0.25, 0, false); // clerestory
    for (let x = -Lc / 2 + 1; x < Lc / 2; x += 1.6) for (const sz of [-0.62, 0.62]) box(0.6, 0.25, 0.04, glow('clere', 0xd0e0d8, 0xffe0a0, 1.2), x, Hc + 0.3, sz, false);
    for (const sz of [-1, 1]) { const zw = sz * Wd / 2; box(Lc, 0.95, 0.1, wood, 0, 0.475, zw, false); box(Lc, 0.55, 0.1, wood, 0, Hc - 0.275, zw, false); for (let x = -Lc / 2; x <= Lc / 2 + 0.01; x += 2) box(0.5, Hc, 0.1, wood, x, Hc / 2, zw, false);
      for (let x = -Lc / 2 + 1; x < Lc / 2; x += 2) { for (const dx of [-0.62, 0.62]) { const cur = box(0.28, 1.25, 0.04, mat('curtain', () => M({ color: 0x5a2a1e, roughness: 1 })), x + dx, 1.55, zw - sz * 0.08, false); } box(1.8, 0.05, 0.3, brass, x, 2.05, zw - sz * 0.25, false); } }
    for (const sx of [-1, 1]) box(0.1, Hc, Wd, wood, sx * Lc / 2, Hc / 2, 0, false);
    // sections: facing seats with folded upper berths, a few passengers
    const pst = { cloth: ['#2b2b30', '#3a3226', '#5a3040', '#304060', '#4a2a2a'], hat: 'bowler', fam: 'deck' };
    for (let x = -Lc / 2 + 1; x < Lc / 2; x += 2) for (const sz of [-1, 1]) {
      const zc = sz * 0.95;
      for (const dx of [-0.75, 0.75]) { box(0.55, 0.45, 0.9, plush, x + dx, 0.45, zc, true); box(0.12, 0.75, 0.9, plush, x + dx + (dx < 0 ? -0.28 : 0.28), 0.95, zc, true); }
      const berth = box(1.9, 0.12, 0.85, wood, x, 2.25, zc, true); berth.rotation.x = sz * 0.5;
      if (R() < 0.45 && !(Math.abs(x) < 1.5 && sz < 0)) { const p = person(x + 0.75, zc, pst, { kind: R() < 0.5 ? 'man' : 'woman', hat: 'none' }); p.g.rotation.y = -Math.PI / 2; p.body.position.y = -0.4; if (p.legL) { p.legL.rotation.x = -1.4; p.legR.rotation.x = -1.4; } p.armL.rotation.x = -0.7; p.armR.rotation.x = -0.7; idlers.push(p); }
      colliders.push({ x0: x - 1.05, x1: x + 1.05, z0: sz < 0 ? -1.45 : 0.5, z1: sz < 0 ? -0.5 : 1.45 });
    }
    // lamps and a porter walking the aisle
    for (let x = -Lc / 2 + 2; x < Lc / 2; x += 4) { const l = new THREE.Mesh(geo('carlamp', () => new THREE.SphereGeometry(0.14, 10, 8)), glow('carlampm', 0xfff0c8, 0xffd090, 2.0)); l.position.set(x, Hc - 0.25, 0); scene.add(l); const lc = new THREE.PointLight(0xffd090, 0.0, 7, 1.5); lc.position.set(x, Hc - 0.35, 0); lc.userData.base = 3.2; scene.add(lc); lampLights.push(lc); }
    { const p = person(-6, 0, pst, { kind: 'officer', color: '#1a1a1a' }); npcs.push(Object.assign(p, { path: [[-7, 0], [7, 0]], seg: 0, t: 0.3, speed: 0.5, phase: 0 })); }
    // pass 62: after 9 p.m. the porter makes up the berths: heavy green curtains closed along the aisle, boots set out beneath them, the lamps turned low
    { const hr = spec.hour || 12; if (hr >= 21 || hr < 6) { const cm = mat('berthcurtain', () => M({ color: 0x2a4a3a, roughness: 1, side: THREE.DoubleSide, map: canvasTex('pleat', 64, 8, (c, W, Hh) => { for (let x = 0; x < W; x++) { const v = 0.75 + 0.25 * Math.sin(x * 0.8); c.fillStyle = `rgb(${Math.round(255 * v)},${Math.round(255 * v)},${Math.round(255 * v)})`; c.fillRect(x, 0, 1, Hh); } }, [6, 1]) }));
        for (const sz of [-1, 1]) { const cu = new THREE.Mesh(new THREE.PlaneGeometry(Lc - 2, 2.35), cm); cu.position.set(0, 1.3, sz * 0.48); scene.add(cu); for (let x = -Lc / 2 + 1; x < Lc / 2; x += 2) if (R() < 0.6) for (const bx of [-0.1, 0.1]) box(0.1, 0.12, 0.26, mat('dark0', () => M({ color: 0x1b1714, roughness: 0.6 })), x + bx, 0.06, sz * 0.36, false); }
        idlers.forEach(p => { p.g.visible = false; p.cull = true; }); for (let i = idlers.length - 1; i >= 0; i--) if (idlers[i].cull) { scene.remove(idlers[i].g); idlers.splice(i, 1); }
        scene.traverse(o => { if (o.isPointLight) o.intensity *= 0.45; }); spec._made = true; } }
    // pass 42: valises and hatboxes on the empty seats, brass cuspidors in the aisle, readers with their papers
    { const leatherB = mat('valise', () => M({ color: 0x4a2a16, roughness: 0.55 })), hatbox = mat('hatbox', () => M({ color: 0xd8c8a8, roughness: 0.8 }));
      for (let x = -Lc / 2 + 1; x < Lc / 2; x += 2) for (const sz of [-1, 1]) { if (R() < 0.5) continue; const zc = sz * 0.95, dx = R() < 0.5 ? -0.75 : 0.75; if (R() < 0.5) box(0.45, 0.28, 0.2, leatherB, x + dx, 0.82, zc, true); else { const hb = new THREE.Mesh(geo('hatboxg', () => new THREE.CylinderGeometry(0.17, 0.17, 0.22, 14)), hatbox); hb.position.set(x + dx, 0.79, zc); scene.add(hb); } }
      for (const x of [-5, 3]) { const cu = new THREE.Mesh(geo('cuspidor', () => lathe([[0.001, 0], [0.14, 0], [0.16, 0.08], [0.1, 0.14], [0.13, 0.18], [0.001, 0.16]])), mat('brass', () => M({ color: 0xc8a050, metalness: 0.8, roughness: 0.35 }))); cu.position.set(x, 0.07, 0.35); scene.add(cu); }
      idlers.forEach(p => { if (R() < 0.45 && p.kind === 'man') { const pp = new THREE.Mesh(geo('paper', () => new THREE.PlaneGeometry(0.42, 0.52)), mat('paperm', () => M({ map: paperTex(), side: THREE.DoubleSide }))); pp.position.set(0, 1.25, 0.34); pp.rotation.x = -0.35; p.body.add(pp); p.armL.rotation.x = -1.1; p.armR.rotation.x = -1.1; p.busy = 'read'; } }); }
    bounds = { x0: -Lc / 2 + 0.4, x1: Lc / 2 - 0.4, z0: spec._made ? -0.3 : -1.3, z1: spec._made ? 0.3 : 1.3, y: 0 };
    P.x = -2.6; P.z = 0.0; P.y = 1.55; yaw = Math.PI - 0.6; pitch = -0.08;
  }
  function interiorEuro(spec) {
    // a European first-class compartment: six seats, luggage nets, framed views, antimacassars
    const wood = M({ map: canvasTex('eurowood', 128, 128, (g, w, h) => { g.fillStyle = '#6a3e22'; g.fillRect(0, 0, w, h); g.strokeStyle = '#4a2a14'; g.lineWidth = 3; g.strokeRect(10, 10, w - 20, h - 20); noise(g, w, h, 0.06); }) });
    const cloth = M({ map: canvasTex('eurocloth', 32, 32, (g, w, h) => { g.fillStyle = spec.region === 'europe' ? '#3a4a6a' : '#5a3a2a'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,0.08)'; for (let i = 0; i < w; i += 4) g.fillRect(i, 0, 1, h); }) });
    const L = 2.6, Wd = 2.8, Hc = 2.5;
    box(L, 0.1, Wd, M({ color: 0x3a2a20 }), 0, 0, 0, false); box(L, 0.08, Wd, M({ color: 0xece2c8 }), 0, Hc, 0, false);
    box(L, Hc, 0.1, wood, 0, Hc / 2, -Wd / 2, false);
    const zw = Wd / 2; box(L, 0.95, 0.1, wood, 0, 0.475, zw, false); box(L, 0.5, 0.1, wood, 0, Hc - 0.25, zw, false); for (const x of [-L / 2 + 0.2, L / 2 - 0.2]) box(0.4, Hc, 0.1, wood, x, Hc / 2, zw, false);
    box(0.06, 0.06, 0.1, wood, 0, 1.6, zw, false);
    for (const sx of [-1, 1]) { box(0.1, Hc, Wd, wood, sx * L / 2, Hc / 2, 0, false);
      box(0.6, 0.45, Wd - 0.4, cloth, sx * (L / 2 - 0.4), 0.45, 0, true); box(0.15, 0.85, Wd - 0.4, cloth, sx * (L / 2 - 0.12), 1.05, 0, true);
      for (const dz of [-0.8, 0, 0.8]) box(0.02, 0.35, 0.4, M({ color: 0xf6f2ea }), sx * (L / 2 - 0.2), 1.25, dz, false);
      const net = new THREE.Mesh(new THREE.PlaneGeometry(0.45, Wd - 0.4), mat('net', () => new THREE.MeshStandardMaterial({ map: canvasTex('netx', 32, 32, (g, w, h) => { g.clearRect(0, 0, w, h); g.strokeStyle = '#8a7a5a'; g.lineWidth = 1.5; for (let i = 0; i < w; i += 6) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 16, h); g.moveTo(i + 16, 0); g.lineTo(i, h); g.stroke(); } }, [6, 1]), transparent: true, alphaTest: 0.3, side: THREE.DoubleSide }))); net.rotation.set(-Math.PI / 2, 0, 0); net.position.set(sx * (L / 2 - 0.32), 2.05, 0); scene.add(net);
      const pic = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.4), M({ map: canvasTex('picture' + sx, 64, 44, (g, w, h) => { g.fillStyle = '#c8b890'; g.fillRect(0, 0, w, h); g.fillStyle = '#6a8a9a'; g.fillRect(4, 4, w - 8, h * 0.5); g.fillStyle = '#5a7a4a'; g.beginPath(); g.moveTo(4, h - 4); g.lineTo(w * 0.4, h * 0.45); g.lineTo(w - 4, h - 4); g.fill(); g.strokeStyle = '#c8a050'; g.lineWidth = 4; g.strokeRect(2, 2, w - 4, h - 4); }) })); pic.position.set(sx * (L / 2 - 0.06), 1.65, -0.6); pic.rotation.y = -sx * Math.PI / 2; scene.add(pic); }
    const lampC = new THREE.Mesh(geo('carlamp', () => new THREE.SphereGeometry(0.14, 10, 8)), glow('carlampm', 0xfff0c8, 0xffd090, 2.0)); lampC.position.set(0, Hc - 0.18, 0); scene.add(lampC); const lc = new THREE.PointLight(0xffd090, 0, 6, 1.5); lc.position.set(0, Hc - 0.3, 0); lc.userData.base = 3; scene.add(lc); lampLights.push(lc);
    const pst = { cloth: ['#2b2b30', '#3a3226', '#304060'], hat: 'bowler', fam: 'deck' };
    const p = person(L / 2 - 0.45, 0.7, pst, { kind: 'man' }); p.g.rotation.y = -Math.PI / 2; p.body.position.y = -0.42; if (p.legL) { p.legL.rotation.x = -1.4; p.legR.rotation.x = -1.4; } p.armL.rotation.x = -0.8; p.armR.rotation.x = -0.8; idlers.push(p);
    const paper = box(0.02, 0.35, 0.5, M({ color: 0xece4d0 }), L / 2 - 0.85, 1.2, 0.7, false);
    // pass 42: a valise and a hatbox in the nets, a lady passenger opposite with her muff, a travelling rug folded on the seat
    { box(0.4, 0.22, 0.55, mat('valise', () => M({ color: 0x4a2a16, roughness: 0.55 })), L / 2 - 0.25, 2.05, -0.5, true); const hb = new THREE.Mesh(geo('hatboxg', () => new THREE.CylinderGeometry(0.17, 0.17, 0.22, 14)), mat('hatbox', () => M({ color: 0xd8c8a8, roughness: 0.8 }))); hb.position.set(-L / 2 + 0.25, 2.05, 0.4); scene.add(hb);
      const lady = person(-L / 2 + 0.45, -0.6, { cloth: ['#3a2a4a', '#2a3a2a'], fam: 'deck' }, { kind: 'woman' }); lady.g.rotation.y = Math.PI / 2; lady.body.position.y = -0.42; lady.armL.rotation.x = -0.9; lady.armR.rotation.x = -0.9; idlers.push(lady); const muff = new THREE.Mesh(geo('muff', () => new THREE.CylinderGeometry(0.1, 0.1, 0.28, 10).rotateZ(Math.PI / 2)), mat('fur', () => M({ color: 0x3a2a1a, roughness: 1 }))); muff.position.set(0, 0.95, 0.3); lady.body.add(muff);
      box(0.5, 0.08, 0.7, mat('plaid#2a4a3a', () => M({ color: 0x2a4a3a })), L / 2 - 0.4, 0.71, -0.6, false); }
    bounds = { x0: -0.6, x1: 0.6, z0: -1.0, z1: 1.0, y: 0 };
    P.x = -0.5; P.z = -0.5; P.y = 1.45; yaw = Math.PI - 0.3; pitch = -0.08;
  }
  function interiorIndia(spec) {
    // an Indian mail-train compartment: leather benches, louvred shutters, a swinging punkah
    const wood = M({ map: woodTex('#8a6a42', 'teakcar') }), leather = M({ color: 0x5a3a22, roughness: 0.6 });
    const L = 4.2, Wd = 2.9, Hc = 2.7;
    box(L, 0.1, Wd, M({ color: 0x4a3a2a }), 0, 0, 0, false); box(L, 0.08, Wd, M({ color: 0xf0e8d4 }), 0, Hc, 0, false);
    for (const sz of [-1, 1]) { const zw = sz * Wd / 2; box(L, 0.95, 0.1, wood, 0, 0.475, zw, false); box(L, 0.45, 0.1, wood, 0, Hc - 0.225, zw, false); for (const x of [-L / 2 + 0.15, 0, L / 2 - 0.15]) box(0.3, Hc, 0.1, wood, x, Hc / 2, zw, false);
      for (const x of [-1.05, 1.05]) { const sh = mat('louvre', () => M({ map: canvasTex('louvre', 32, 64, (g, w, h) => { g.fillStyle = '#7a5a3a'; g.fillRect(0, 0, w, h); for (let y = 2; y < h; y += 5) { g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(2, y, w - 4, 2); } }), side: THREE.DoubleSide })); const s2 = box(0.9, 1.25, 0.03, sh, x, 1.6, zw - sz * 0.03, false); if (R() < 0.5) { s2.position.y = 2.2; s2.scale.y = 0.35; } } }
    for (const sx of [-1, 1]) { box(0.1, Hc, Wd, wood, sx * L / 2, Hc / 2, 0, false); box(0.65, 0.45, Wd - 0.3, leather, sx * (L / 2 - 0.42), 0.45, 0, true); box(0.12, 0.7, Wd - 0.3, leather, sx * (L / 2 - 0.12), 1.0, 0, true); }
    const punkah = new THREE.Group(); const cloth = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.7), M({ color: 0xf0e8d4, side: THREE.DoubleSide })); cloth.position.y = -0.45; punkah.add(cloth); const bar = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.06, 0.06), wood); bar.position.y = -0.1; punkah.add(bar); punkah.position.set(0, Hc - 0.05, 0); scene.add(punkah); tickers.push(t => { punkah.rotation.x = Math.sin(t * 1.6) * 0.35; });
    const lampC = new THREE.Mesh(geo('carlamp', () => new THREE.SphereGeometry(0.14, 10, 8)), glow('carlampm', 0xfff0c8, 0xffd090, 2.0)); lampC.position.set(1.4, Hc - 0.2, 0); scene.add(lampC); const lc = new THREE.PointLight(0xffd090, 0, 6, 1.5); lc.position.set(1.4, Hc - 0.3, 0); lc.userData.base = 3; scene.add(lc); lampLights.push(lc);
    const p = person(L / 2 - 0.45, -0.6, { cloth: ['#ece4cc'], hat: 'topi', fam: 'colonial' }, { kind: 'man', hat: 'topi' }); p.g.rotation.y = -Math.PI / 2; p.body.position.y = -0.42; if (p.legL) { p.legL.rotation.x = -1.4; p.legR.rotation.x = -1.4; } idlers.push(p);
    // pass 42: a clay surahi of drinking water, a rolled bedding roll, a tiffin carrier and a tin trunk
    { const clay = mat('clay', () => M({ color: 0xa8603a, roughness: 0.9 })); const su = new THREE.Mesh(geo('surahi', () => lathe([[0.001, 0], [0.09, 0], [0.16, 0.12], [0.14, 0.24], [0.04, 0.32], [0.035, 0.42], [0.05, 0.44], [0.001, 0.44]])), clay); su.position.set(-L / 2 + 0.3, 0.68, 1.0); scene.add(su);
      const roll = new THREE.Mesh(geo('bedroll', () => new THREE.CylinderGeometry(0.2, 0.2, 1.0, 12).rotateX(Math.PI / 2)), mat('canvasroll', () => M({ color: 0x8a7a52, roughness: 1 }))); roll.position.set(-(L / 2 - 0.42), 0.88, -0.3); scene.add(roll); for (const dz of [-0.3, 0.3]) { const strap = new THREE.Mesh(geo('rollstrap', () => new THREE.TorusGeometry(0.205, 0.015, 4, 14)), mat('valise', () => M({ color: 0x4a2a16, roughness: 0.55 }))); strap.position.set(-(L / 2 - 0.42), 0.88, -0.3 + dz); scene.add(strap); }
      const tif = new THREE.Group(); for (let k = 0; k < 3; k++) { const t2 = new THREE.Mesh(geo('tiffin', () => new THREE.CylinderGeometry(0.09, 0.09, 0.08, 12)), mat('silver', () => M({ color: 0xd8d8dc, metalness: 0.9, roughness: 0.2 }))); t2.position.y = k * 0.085; tif.add(t2); } tif.position.set(L / 2 - 0.5, 0.72, 0.6); scene.add(tif);
      box(0.7, 0.35, 0.45, mat('tintrunk', () => M({ color: 0x2a4a5a, metalness: 0.4, roughness: 0.5 })), 0.3, 0.18, -1.05, true); }
    bounds = { x0: -1.4, x1: 1.4, z0: -1.1, z1: 1.1, y: 0 };
    P.x = -1.0; P.z = 0.2; P.y = 1.45; yaw = Math.PI - 0.5; pitch = -0.08;
  }
  function stationTrain(region) {
    const us = region === 'us';
    const carM = mat(us ? 'carus' : 'careu', () => M({ color: us ? 0x5a3a1e : 0x5a2a20 })), roofM = mat('carrroof', () => M({ color: 0x3a3a3a })), winM = glow('carwin', 0x2a3038, 0xffc070, 1.3);
    for (let i = 0; i < 5; i++) { const cx = -34 + i * 15; box(14, 3.2, 3, carM, cx, 2.1, -2.5, true); box(14.4, 0.3, 3.2, roofM, cx, 3.85, -2.5, false); box(9, 0.5, 1.4, roofM, cx, 4.1, -2.5, false); for (let k = 0; k < 7; k++) box(0.8, 0.9, 3.04, winM, cx - 5.4 + k * 1.8, 2.6, -2.5, false); for (const dx of [-4.5, 4.5]) for (const dz of [-1, 1]) { const w = new THREE.Mesh(geo('cwheel', () => new THREE.CylinderGeometry(0.5, 0.5, 0.15, 14).rotateX(Math.PI / 2)), mat('iron', () => M({ color: 0x1e1e1e }))); w.position.set(cx + dx, 0.5, -2.5 + dz * 1.3); add(w); } }
    const lc = mat('loco', () => M({ color: 0x1a1a1a, metalness: 0.4, roughness: 0.5 })), red = mat('locored', () => M({ color: 0x8a2a1e })), brassM = mat('brass', () => M({ color: 0xc8a050, metalness: 0.8, roughness: 0.35 }));
    const lx = 46; const boiler = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, 8, 18).rotateZ(Math.PI / 2), us ? mat('locogreen', () => M({ color: 0x2a4a3a, metalness: 0.3 })) : lc); boiler.position.set(lx, 2.4, -2.5); boiler.castShadow = true; add(boiler);
    box(3.2, 3.4, 3, us ? red : lc, lx - 5.2, 2.6, -2.5, true); box(3.6, 0.2, 3.4, lc, lx - 5.2, 4.4, -2.5, false);
    const stack = new THREE.Mesh(us ? new THREE.CylinderGeometry(0.9, 0.35, 2.2, 14) : new THREE.CylinderGeometry(0.4, 0.4, 1.8, 12), lc); stack.position.set(lx + 3.0, 4.2, -2.5); add(stack);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.55, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), brassM); dome.position.set(lx, 3.35, -2.5); add(dome);
    if (us) { const lamp = box(0.9, 0.9, 0.9, lc, lx + 3.9, 3.6, -2.5, false); box(0.1, 0.6, 0.6, glow('headlamp', 0xfff4d0, 0xfff0b0, 2.5), lx + 4.36, 3.6, -2.5, false); const cc = new THREE.Mesh(new THREE.ConeGeometry(1.4, 1.4, 4).rotateZ(-Math.PI / 2).rotateX(Math.PI / 4), red); cc.scale.set(1, 0.6, 1); cc.position.set(lx + 4.7, 0.8, -2.5); add(cc); }
    for (const dx of [-2.2, 0.0]) for (const dz of [-1, 1]) { const w = new THREE.Mesh(geo('dwheel', () => new THREE.CylinderGeometry(0.95, 0.95, 0.15, 18).rotateX(Math.PI / 2)), red); w.position.set(lx + dx - 1, 0.95, -2.5 + dz * 1.25); add(w); }
    box(5, 2.4, 3, lc, lx - 9.4, 1.8, -2.5, true); // tender
    // pass 43: iron-and-glass platform canopy on cast columns, a hanging station clock, luggage barrows with trunks, steam and smoke from the engine
    { const iron = mat('stationiron', () => M({ color: us ? 0x3a3a3a : 0x2a3a3a, metalness: 0.5, roughness: 0.5 })), glassR = mat('canopyglass', () => M({ color: 0xc8d8dc, transparent: true, opacity: 0.35, roughness: 0.2, side: THREE.DoubleSide, depthWrite: false }));
      for (let x = -48; x <= 48; x += 8) { const col = new THREE.Mesh(geo('scol', () => new THREE.CylinderGeometry(0.1, 0.14, 5.2, 10)), iron); col.position.set(x, 3.2, 3.0); add(col); const cap = new THREE.Mesh(geo('scolcap', () => new THREE.CylinderGeometry(0.28, 0.12, 0.35, 10)), iron); cap.position.set(x, 5.9, 3.0); add(cap); const br = box(0.08, 0.08, 5.5, iron, x, 6.0, 0.6, false); br.rotation.x = 0.18; }
      box(98, 0.25, 0.25, iron, 0, 6.05, 3.0, false); box(98, 0.18, 0.18, iron, 0, 6.55, -1.9, false);
      const roof = new THREE.Mesh(new THREE.PlaneGeometry(98, 5.6), glassR); roof.rotation.x = -Math.PI / 2 + 0.18; roof.position.set(0, 6.35, 0.55); add(roof); for (let x = -48; x <= 48; x += 2) { const rib = box(0.05, 0.05, 5.6, iron, x, 6.36, 0.55, false); rib.rotation.x = 0.18; }
      const ck = new THREE.Group(); ck.position.set(0, 5.1, 3.0); const cb = new THREE.Mesh(geo('sclockbox', () => new THREE.CylinderGeometry(0.45, 0.45, 0.25, 20).rotateX(Math.PI / 2)), iron); ck.add(cb); for (const sz of [-1, 1]) { const fc = new THREE.Mesh(geo('sclockface', () => new THREE.CircleGeometry(0.4, 20)), mat('clockm', () => M({ color: 0xf2ecd8 }))); fc.position.z = sz * 0.13; fc.rotation.y = sz < 0 ? Math.PI : 0; ck.add(fc); const hd = new THREE.Mesh(geo('sclockhand', () => new THREE.BoxGeometry(0.03, 0.3, 0.01).translate(0, 0.13, 0)), iron); hd.position.z = sz * 0.14; hd.rotation.z = 2.1; ck.add(hd); const hm2 = new THREE.Mesh(geo('sclockhm', () => new THREE.BoxGeometry(0.02, 0.36, 0.01).translate(0, 0.17, 0)), iron); hm2.position.z = sz * 0.145; hm2.rotation.z = -0.5; ck.add(hm2); } box(0.05, 0.6, 0.05, iron, 0, 5.75, 3.0, false); add(ck);
      const wood = mat('trestle', () => M({ map: woodTex('#8a6a48', 'trestle') })); for (const bx of [-22, 6, 30]) { const bg = new THREE.Group(); bg.position.set(bx, 0.6, 1.6); const bed = new THREE.Mesh(geo('lbarbed', () => new THREE.BoxGeometry(1.8, 0.08, 0.8)), wood); bed.position.y = 0.45; bg.add(bed); for (const sz of [-0.42, 0.42]) { const wh = new THREE.Mesh(geo('lbarwh', () => new THREE.CylinderGeometry(0.25, 0.25, 0.06, 12).rotateX(Math.PI / 2)), iron); wh.position.set(0.5, 0.25, sz); bg.add(wh); } const hd2 = new THREE.Mesh(geo('lbarhd', () => new THREE.BoxGeometry(0.06, 1.0, 0.7)), wood); hd2.position.set(-0.95, 0.9, 0); bg.add(hd2); for (let k = 0; k < 3; k++) { const tr = new THREE.Mesh(geo('lbtrunk' + k, () => new THREE.BoxGeometry(0.7 - k * 0.12, 0.32, 0.5 - k * 0.05)), mat('trunkm', () => M({ map: woodTex('#5a3a22', 'trunk') }))); tr.position.set(0.1 - k * 0.1, 0.66 + k * 0.33, 0); tr.rotation.y = (k - 1) * 0.2; bg.add(tr); } bg.rotation.y = R() * 0.6 - 0.3; add(bg); colliders.push({ x0: bx - 1.2, x1: bx + 1.2, z0: 0.9, z1: 2.3 }); }
      const tex = smokeTex(), puffs = []; for (let i = 0; i < 16; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: i < 8 ? 0x8a8680 : 0xf4f4f4, transparent: true, opacity: 0, depthWrite: false })); scene.add(sp); puffs.push({ s: sp, a: (i % 8) / 8, low: i >= 8 }); }
      tickers.push((t, dt) => { dt = dt || 0.016; puffs.forEach(q => { q.a += dt * (q.low ? 0.35 : 0.18); if (q.a > 1) q.a -= 1; if (q.low) { q.s.position.set(lx + 2.5 + q.a * 1.5, 0.6 + q.a * 2, -2.5 + (q.a * 3) * (q.s.id % 2 ? 1 : -1)); const sc = 0.4 + q.a * 2.2; q.s.scale.set(sc, sc, 1); q.s.material.opacity = (1 - q.a) * 0.5; } else { q.s.position.set(lx + 3.0 - q.a * 6, (us ? 5.5 : 5.2) + q.a * 7, -2.5 + q.a * 2); const sc = 0.8 + q.a * 5; q.s.scale.set(sc, sc, 1); q.s.material.opacity = Math.min(1, q.a * 6) * (1 - q.a) * 0.55; } }); }); }
  }

  // ---------- loop ----------
  function loop() {
    if (!running || !scene) return;
    const dt = Math.min(0.05, clock3.getDelta()); const t = clock3.elapsedTime;
    // movement
    const speed = (keys.ShiftLeft || keys.ShiftRight ? 7 : 3.6) * (mode === 'train' ? 0.4 : 1) * siteSpeed;
    if (followSun && sun && sun.userData.d) { const d = sun.userData.d; sun.target.position.set(P.x, 0, P.z); sun.position.set(P.x + d.x * 200, Math.max(d.y, 0.05) * 200, P.z + d.z * 200); }
    let fx = 0, fz = 0; if (keys.KeyW || keys.ArrowUp) fz += 1; if (keys.KeyS || keys.ArrowDown) fz -= 1; if (keys.KeyA) fx -= 1; if (keys.KeyD) fx += 1;
    if (keys.ArrowLeft) yaw += 1.8 * dt; if (keys.ArrowRight) yaw -= 1.8 * dt;
    if (fx || fz) {
      const l = Math.hypot(fx, fz); fx /= l; fz /= l;
      const sx = Math.sin(yaw), cz = Math.cos(yaw);
      const dx = (-sx * fz + cz * fx) * speed * dt, dz = (-cz * fz - sx * fx) * speed * dt;
      tryMove(dx, 0); tryMove(0, dz); bobT += dt * speed * 1.6;
    }
    const roll = (mode === 'deck' || mode === 'saloon' || mode === 'cabin') ? Math.sin(t * 0.7) * 0.02 * (1 + seaState * 3) : 0;
    const pitchSea = (mode === 'deck' || mode === 'saloon' || mode === 'cabin') ? Math.sin(t * 0.53) * 0.012 * (1 + seaState * 3) : 0;
    const shake = mode === 'train' ? (Math.sin(t * 23) * 0.004 + Math.sin(t * 7.1) * 0.006) : 0;
    camera.position.set(P.x, P.y + Math.sin(bobT) * 0.025 + shake + (mode === 'deck' ? Math.sin(t * 0.6) * 0.15 * seaState : 0), P.z);
    camera.rotation.set(pitch + pitchSea, yaw, roll, 'YXZ');
    // water
    if (water) { water.material.uniforms.t.value = t; water.material.uniforms.amp.value = 0.15 + seaState * 1.6; water.material.uniforms.off.value += seaSpeed * dt; water.material.uniforms.sunDir.value.copy(sky.material.uniforms.sunDir.value); if (moon) water.material.uniforms.moonDir.value.copy(moon.position).normalize(); water.material.uniforms.night.value = sky.material.uniforms.night.value; water.position.x = camera.position.x; water.position.z = camera.position.z; }
    if (sky) sky.position.copy(camera.position);
    if (starPts) { starPts.position.copy(camera.position); const op = starPts.material.uniforms.opacity.value; starPts.material.uniforms.t.value = t; if (starPts.userData.mw) starPts.userData.mw.material.opacity = op * 0.32; const me = starPts.userData.meteor; if (me) { me.next -= dt; if (me.next <= 0 && op > 0.5) { me.life = 1; me.next = 8 + Math.random() * 18; const a = Math.random() * 6.28, el = 0.5 + Math.random() * 0.6; me.m.position.set(Math.cos(a) * 900 * Math.cos(el), 900 * Math.sin(el), Math.sin(a) * 900 * Math.cos(el)); me.m.lookAt(0, 0, 0); me.m.rotateZ(-0.5 - Math.random()); me.dir = new THREE.Vector3(1, 0, 0).applyQuaternion(me.m.quaternion); } if (me.life > 0) { me.life -= dt * 1.6; me.m.position.addScaledVector(me.dir, dt * 260); me.m.material.opacity = Math.max(0, me.life) * op; } else me.m.material.opacity = 0; } }
    if (clouds) { clouds.position.copy(camera.position); clouds.rotation.y += dt * 0.004; }
    if (moon) { moon.position.x += 0; }
    // precip
    if (rainPts && rainPts.userData.streak) { const pa = rainPts.geometry.attributes.position, arr = pa.array, fall = 26 * dt, drift = (mode === 'train' ? 10 : 2.5) * dt; for (let k = 0; k < arr.length; k += 6) { let y = arr[k + 1] - fall, x = arr[k] - drift; if (y < 0) { y += 36; x = rr(-50, 50); } if (x < -50) x += 100; arr[k] = x; arr[k + 1] = y; arr[k + 3] = x + 0.12 + (mode === 'train' ? 0.5 : 0); arr[k + 4] = y + 0.9; } pa.needsUpdate = true; rainPts.position.set(camera.position.x, (mode === 'deck' && bounds ? bounds.y - 2 : 0), camera.position.z - 4); }
    else if (rainPts) { const pa = rainPts.geometry.attributes.position; const sn = rainPts.userData.snow; for (let i = 0; i < pa.count; i++) { let y = pa.getY(i) - (sn ? 1.5 : 22) * dt; let xx = pa.getX(i) + (sn ? Math.sin(t + i) * 0.3 * dt : 0) - (mode === 'train' ? 8 * dt : 0); if (y < 0) { y = 40; } if (xx < -60) xx += 120; pa.setXYZ(i, xx, y, pa.getZ(i)); } pa.needsUpdate = true; rainPts.position.set(camera.position.x, 0, camera.position.z - 10); }
    // npcs (people far beyond the haze are hidden and left unanimated)
    const ccx = camera.position.x, ccz = camera.position.z, CULL2 = LOW() ? 3600 : 9025;
    npcs.forEach(n => {
      const a = n.path[n.seg], b = n.path[(n.seg + 1) % n.path.length]; const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      n.t += n.speed * dt / len; if (n.t >= 1) { n.t = 0; n.seg = (n.seg + 1) % n.path.length; }
      const x = a[0] + (b[0] - a[0]) * n.t, z = a[1] + (b[1] - a[1]) * n.t; n.g.position.x = x; n.g.position.z = z; n.g.rotation.y = Math.atan2(b[0] - a[0], b[1] - a[1]);
      const vis = (x - ccx) * (x - ccx) + (z - ccz) * (z - ccz) < CULL2; n.g.visible = vis; if (!vis) return;
      { const dx = ccx - x, dz = ccz - z; let target = 0; if (dx * dx + dz * dz < 12) { let a = Math.atan2(dx, dz) - n.g.rotation.y; a = Math.atan2(Math.sin(a), Math.cos(a)); if (Math.abs(a) < 1.5) target = Math.max(-0.9, Math.min(0.9, a)); } n.head.rotation.y += (target - n.head.rotation.y) * Math.min(1, dt * 3); }
      const sw = Math.sin(t * 6 * n.speed + n.phase) * 0.45; if (n.legL) { n.legL.rotation.x = sw; n.legR.rotation.x = -sw; } n.body.rotation.z = Math.sin(t * 3 * n.speed + n.phase) * 0.035; n.body.rotation.x = 0.04 + (n.speed > 1.4 ? 0.06 : 0); n.head.rotation.x = -n.body.rotation.x * 0.8; if (n.carry === 'arm') { /* holding her companion's arm */ } else if (!n.carry) { n.armL.rotation.x = -sw * 0.6; if (n.kind !== 'woman' || n.armR.rotation.x > -1) n.armR.rotation.x = sw * 0.6; } else if (n.carry === 'trunk') n.armL.rotation.x = -sw * 0.6; if (n.skirt) n.skirt.rotation.z = sw * 0.06; n.body.position.y = Math.abs(Math.cos(t * 6 * n.speed + n.phase)) * 0.025;
    });
    idlers.forEach(p => { const vis = (p.g.position.x - ccx) ** 2 + (p.g.position.z - ccz) ** 2 < CULL2; p.g.visible = vis; if (!vis) return; p.body.rotation.z = Math.sin(t * 1.3 + p.idle) * 0.015; if (p.busy === 'read') { p.head.rotation.x = 0.25 + Math.sin(t * 0.3 + p.idle) * 0.05; return; } { const dx = ccx - p.g.position.x, dz = ccz - p.g.position.z, d2 = dx * dx + dz * dz; let target = Math.sin(t * 0.5 + p.idle) * 0.5; if (d2 < 16) { let a = Math.atan2(dx, dz) - p.g.rotation.y; a = Math.atan2(Math.sin(a), Math.cos(a)); if (Math.abs(a) < 1.6) target = Math.max(-1.1, Math.min(1.1, a)); } p.head.rotation.y += (target - p.head.rotation.y) * Math.min(1, dt * 3); } /* pass 57: people glance at you as you pass */ p.armL.rotation.x = Math.sin(t * 0.9 + p.idle) * 0.15; if (p.talk) { const ph = Math.sin(t * 0.7 + p.idle * 3); p.armR.rotation.x = ph > 0.3 ? -0.6 - Math.sin(t * 5 + p.idle) * 0.35 : -0.05; p.armR.rotation.z = ph > 0.3 ? -0.35 : -0.08; } });
    movers.forEach(m => { m.o.position.y = (m.base != null ? m.base : -0.8) + Math.sin(t + m.bob) * 0.12; m.o.rotation.z = Math.sin(t * 0.8 + m.bob) * 0.04; });
    tickers.forEach(f => f(t, dt));
    if (vehicles.length) updateVehicles(dt, t);
    if (critters.length) updateCritters(dt, t);
    if (smoke.length) updateSmoke(dt);
    if (mode === 'train' && trainScroll) { trainScroll.tex.offset.x += trainScroll.speed * dt / 46; if (trainScroll.tex2) trainScroll.tex2.offset.x += trainScroll.speed * dt / 7; trainScroll.items.forEach(it => { it.o.position.x -= trainScroll.speed * dt * (it.par || 1); if (it.o.position.x < -it.span / 2) it.o.position.x += it.span; if (it.smoke) { const f = (it.o.position.x + it.span / 2) / it.span; it.o.material.opacity = Math.sin(f * Math.PI) * 0.4; const sc = 3 + (1 - f) * 5; it.o.scale.set(sc, sc, 1); } }); }
    // nearest venue
    let best = null, bd = 1e9; const fwdx = -Math.sin(yaw), fwdz = -Math.cos(yaw);
    venues.forEach(v => { const dx = v.x - P.x, dz = v.z - P.z, d = Math.hypot(dx, dz); if (d < v.r + 1.2) { const facing = (dx * fwdx + dz * fwdz) / (d || 1); const score = d - facing * 0.8; if (score < bd) { bd = score; best = v; } } });
    if (best !== nearVenue) { nearVenue = best; nearCb(best); }
    frameCb(dt);
    renderer.render(scene, camera);
  }
  function tryMove(dx, dz) {
    const nx = P.x + dx, nz = P.z + dz, r = 0.35;
    if (bounds && (nx < bounds.x0 || nx > bounds.x1 || nz < bounds.z0 || nz > bounds.z1)) return;
    for (const c of colliders) if (nx > c.x0 - r && nx < c.x1 + r && nz > c.z0 - r && nz < c.z1 + r) return;
    P.x = nx; P.z = nz;
  }
  // ---------- pass 101: Cairo skyline, Alexandria, and the Pyramids plateau at Giza (1889) ----------
  // Monument sizes: Baedeker, Lower Egypt (1885): Great Pyramid 750 ft side and 451 ft high, rising at 51° 50';
  // entrance about 48 ft up the north face; summit platform; the Sphinx with its face 13 ft 8 in across; the Granite Temple
  // hall 79 ft long with six granite pillars. Other sizes and the plateau layout are general knowledge (see RESEARCH.md).
  function minaret(x, z, h, r, m, capCol) {
    const sh = new THREE.Mesh(geo('minsh', () => new THREE.CylinderGeometry(0.82, 1, 1, 8)), m); sh.scale.set(r, h * 0.55, r); sh.position.set(x, h * 0.275, z); add(sh);
    const s2 = new THREE.Mesh(geo('minsh2', () => new THREE.CylinderGeometry(0.75, 0.82, 1, 8)), m); s2.scale.set(r, h * 0.3, r); s2.position.set(x, h * 0.55 + h * 0.15, z); add(s2);
    for (const fy of [0.55, 0.85]) { const b = new THREE.Mesh(geo('minbal', () => new THREE.CylinderGeometry(1.25, 0.9, 0.5, 10)), m); b.scale.set(r, r, r); b.position.set(x, h * fy, z); add(b); }
    const top = new THREE.Mesh(geo('mintop', () => new THREE.CylinderGeometry(0.5, 0.62, 1, 8)), m); top.scale.set(r, h * 0.1, r); top.position.set(x, h * 0.9, z); add(top);
    const bulb = new THREE.Mesh(geo('minbulb', () => new THREE.SphereGeometry(0.62, 10, 8)), mat('mincap' + capCol, () => M({ color: capCol }))); bulb.scale.set(r, r * 1.3, r); bulb.position.set(x, h * 0.95 + r * 0.4, z); add(bulb);
  }
  function pencilMinaret(x, z, h, r, m) { // Ottoman style, as at the Alabaster Mosque
    const sh = new THREE.Mesh(geo('pmin', () => new THREE.CylinderGeometry(1, 1, 1, 12)), m); sh.scale.set(r, h, r); sh.position.set(x, h / 2, z); add(sh);
    for (const fy of [0.62, 0.82]) { const b = new THREE.Mesh(geo('pminbal', () => new THREE.CylinderGeometry(1.6, 1.1, 0.35, 12)), m); b.scale.set(r, r, r); b.position.set(x, h * fy, z); add(b); }
    const c = new THREE.Mesh(geo('pmincone', () => new THREE.ConeGeometry(1.05, 1, 12)), mat('leadcap', () => M({ color: 0x5a6068, metalness: 0.4, roughness: 0.5 }))); c.scale.set(r, h * 0.16, r); c.position.set(x, h + h * 0.08, z); add(c);
  }
  function cairoSkyline(scale, ox, oz, rot) {
    // Mokattam spur, the Citadel walls, the Alabaster Mosque of Mohammed Ali, and the Mosque of Sultan Hasan below it
    const g = new THREE.Group(); const prev = tgt; tgt = g;
    const rock = mat('mokattam', () => M({ color: 0xb8a07a, roughness: 1, flatShading: true }));
    const spur = new THREE.Mesh(new THREE.CylinderGeometry(70, 120, 34, 7), rock); spur.scale.set(1.8, 1, 0.8); spur.position.set(80, 15, 330); add(spur);
    const cw = mat('citwall', () => M({ map: stoneTex('#c8b48e') }));
    box(170, 14, 6, cw, 80, 39, 290, false); for (let i = 0; i < 6; i++) { const t2 = new THREE.Mesh(new THREE.CylinderGeometry(6, 6.5, 20, 10), cw); t2.position.set(0 + i * 32, 42, 290); add(t2); }
    const alab = mat('alabaster', () => M({ map: plasterTex('#e6e0d2') })), lead = mat('leaddome', () => M({ color: 0x6a7078, metalness: 0.35, roughness: 0.55 }));
    const mx = 100, mz = 320, my = 46; box(48, 22, 48, alab, mx, my + 11, mz, false);
    const dm = new THREE.Mesh(new THREE.SphereGeometry(13, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), lead); dm.position.set(mx, my + 30, mz); add(dm);
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(13, 13, 8, 24), alab); drum.position.set(mx, my + 26, mz); add(drum);
    for (const [dx, dz] of [[17, 0], [-17, 0], [0, 17], [0, -17]]) { const hd = new THREE.Mesh(new THREE.SphereGeometry(8, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), lead); hd.position.set(mx + dx, my + 22, mz + dz); add(hd); }
    for (const [dx, dz] of [[19, 19], [-19, 19], [19, -19], [-19, -19]]) { const sd = new THREE.Mesh(new THREE.SphereGeometry(4.5, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), lead); sd.position.set(mx + dx, my + 22, mz + dz); add(sd); }
    pencilMinaret(mx - 26, mz - 26, 84, 1.6, alab); pencilMinaret(mx + 26, mz - 26, 84, 1.6, alab);
    // courtyard and Louis Philippe's clock tower
    box(46, 12, 46, alab, mx, my + 6, mz - 48, false); { const ct = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.4, 14, 8), mat('clocktw', () => M({ color: 0x9aa088 }))); ct.position.set(mx + 20, my + 19, mz - 66); add(ct); }
    // Sultan Hasan, about 280 ft to the top of its southern minaret
    const sh = mat('hasanstone', () => M({ map: stoneTex('#bca888') }));
    box(70, 36, 130, sh, -20, 18, 260, false); box(74, 3, 134, sh, -20, 37.5, 260, false);
    const hd2 = new THREE.Mesh(new THREE.SphereGeometry(15, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat('hasandome', () => M({ color: 0x8a7a62 }))); hd2.scale.y = 1.25; hd2.position.set(-20, 38, 320); add(hd2);
    minaret(10, 318, 85, 3.2, sh, 0x8a7a62); minaret(-50, 318, 62, 2.6, sh, 0x8a7a62);
    // other domes and minarets across the old city
    const rnd = mulberry32(1889); const ms = mat('minstone', () => M({ map: stoneTex('#c8b898') }));
    for (let i = 0; i < 16; i++) { const x = -260 + rnd() * 520, z = 120 + rnd() * 160; minaret(x, z, 34 + rnd() * 26, 1.6 + rnd() * 0.6, ms, 0xa89878); if (rnd() < 0.5) { const d2 = new THREE.Mesh(geo('smdome', () => new THREE.SphereGeometry(6, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2)), ms); d2.position.set(x + 9, 12, z + 4); add(d2); box(13, 12, 13, ms, x + 9, 6, z + 4, false); } }
    for (let i = 0; i < 60; i++) { const hh = 8 + rnd() * 10; box(10 + rnd() * 14, hh, 10 + rnd() * 14, mat('roofbox' + (i % 3), () => M({ color: ['#d8c8a8', '#c8b898', '#e0d4b8'][i % 3] })), -300 + rnd() * 600, hh / 2, 100 + rnd() * 120, false); }
    tgt = prev; g.scale.setScalar(scale); g.position.set(ox, 0, oz); g.rotation.y = rot || 0; (cityRoot || scene).add(g);
  }
  function farPyramids(cx, cz, s) { // the Giza group seen across the valley
    const pm = mat('farpyr', () => M({ color: 0xc8aa80, roughness: 1, flatShading: true }));
    for (const [dx, dz, b, h] of [[0, 0, 230, 138], [-330, 340, 215, 136], [-570, 740, 105, 62]]) { const p = new THREE.Mesh(new THREE.ConeGeometry(b * 0.7071, h, 4).rotateY(Math.PI / 4), pm); p.scale.setScalar(s); p.position.set(cx + dx * s, h * s / 2, cz + dz * s); add(p); }
  }
  function blockTex(key, base, joint, nb) { // a course of squared limestone blocks, nb blocks per tile
    return canvasTex(key, 256, 48, (g, w, h) => {
      g.fillStyle = base; g.fillRect(0, 0, w, h); const bc = new THREE.Color(base); let x = 0;
      while (x < w) { const bw = w / nb * (0.7 + R() * 0.6); const c = bc.clone().offsetHSL((R() - 0.5) * 0.015, (R() - 0.5) * 0.05, (R() - 0.5) * 0.09); g.fillStyle = '#' + c.getHexString(); g.fillRect(x, 0, bw, h);
        g.fillStyle = 'rgba(255,248,230,0.18)'; g.fillRect(x, 0, bw, 3); g.fillStyle = 'rgba(40,30,20,0.28)'; g.fillRect(x, h - 5, bw, 5);
        if (R() < 0.45) { g.fillStyle = 'rgba(60,45,30,0.22)'; g.beginPath(); const cx2 = x + R() * bw; g.ellipse(cx2, R() * h, 4 + R() * 10, 2 + R() * 5, 0, 0, 7); g.fill(); }
        g.fillStyle = joint; g.fillRect(x, 0, 2, h); x += bw; }
      noise(g, w, h, 0.12);
    });
  }
  function steppedPyramid(o) {
    // course-by-course: a riser and a tread on each side, with UVs in metres so every block keeps its size
    const run = o.courseH / Math.tan(o.slope * Math.PI / 180), n = Math.floor(o.h / o.courseH), rnd = mulberry32(o.seed || 3);
    const P2 = {}; const quad = (key, a, b, c, d, nrm, uvs) => { const q = P2[key] || (P2[key] = { p: [], n: [], u: [] }); for (const [v, uv] of [[a, uvs[0]], [b, uvs[1]], [c, uvs[2]], [a, uvs[0]], [c, uvs[2]], [d, uvs[3]]]) { q.p.push(v[0], v[1], v[2]); q.n.push(nrm[0], nrm[1], nrm[2]); q.u.push(uv[0], uv[1]); } };
    const sides = [[0, -1], [1, 0], [0, 1], [-1, 0]]; const cx = o.cx, cz = o.cz, y0 = o.y0 || 0, TW = o.tile || 6.4;
    let s = o.half, y = y0, k = 0, topY = y0, topHalf = s;
    const facePts = (sx, sz, hs, yy) => { // corners of a side at half-size hs: left and right, seen from outside
      if (sz === -1) return [[cx + hs, yy, cz - hs], [cx - hs, yy, cz - hs]]; if (sz === 1) return [[cx - hs, yy, cz + hs], [cx + hs, yy, cz + hs]];
      if (sx === 1) return [[cx + hs, yy, cz + hs], [cx + hs, yy, cz - hs]]; return [[cx - hs, yy, cz - hs], [cx - hs, yy, cz + hs]]; };
    // casing at the foot (Menkaure's granite)
    if (o.caseBelow) { const hb = o.caseBelow, s2 = s - hb / Math.tan(o.slope * Math.PI / 180); const sl = Math.sin(o.slope * Math.PI / 180), up = Math.cos(o.slope * Math.PI / 180);
      sides.forEach(([sx, sz]) => { const [a, b] = facePts(sx, sz, s + 0.4, y0), [d, c] = facePts(sx, sz, s2 + 0.4, y0 + hb); const L = 2 * s; quad('caseB', a, b, c, d, [sx * sl, up, sz * sl], [[0, 0], [L / 8, 0], [L / 8, hb / 8], [0, hb / 8]]); });
      k = Math.round(hb / o.courseH); y = y0 + k * o.courseH; s = o.half - k * run; }
    for (; k < n; k++) {
      if (o.caseAbove && y >= y0 + o.caseAbove) break;
      const j = (rnd() - 0.5) * run * 0.35, sTop = s - run + j * 0.4; if (sTop < 1.2) break;
      const ch = o.courseH;
      sides.forEach(([sx, sz], si) => {
        const [a, b] = facePts(sx, sz, s, y), [d, c] = facePts(sx, sz, s, y + ch); const L = 2 * s, u0 = (rnd() * 4) | 0;
        quad('riser', a, b, c, d, [sx, 0, sz], [[u0, 0], [u0 + L / TW, 0], [u0 + L / TW, 1], [u0, 1]]);
        const [e, f] = facePts(sx, sz, sTop, y + ch); // tread back edge
        const uvOf = (v) => [v[0] / 5, v[2] / 5];
        quad('tread', d, c, f, e, [0, 1, 0], [uvOf(d), uvOf(c), uvOf(f), uvOf(e)]);
      });
      y += ch; s = sTop; topY = y; topHalf = s;
    }
    if (o.caseAbove && s > 1.2) { // smooth casing kept near the top (Khafre)
      const hRest = o.h - (y - y0), apexHalf = o.apexHalf || 0.8, sl = Math.sin(o.slope * Math.PI / 180), up = Math.cos(o.slope * Math.PI / 180);
      sides.forEach(([sx, sz]) => { const [a, b] = facePts(sx, sz, s + 0.3, y), [d, c] = facePts(sx, sz, apexHalf, y + hRest); quad('caseA', a, b, c, d, [sx * sl, up, sz * sl], [[0, 0], [2 * s / 9, 0], [2 * s / 9, hRest / 9], [0, hRest / 9]]); });
      const [a, b] = facePts(0, -1, apexHalf, y + hRest), [c, d] = facePts(0, 1, apexHalf, y + hRest); quad('caseA', a, b, c, d, [0, 1, 0], [[0, 0], [0.2, 0], [0.2, 0.2], [0, 0.2]]);
      topY = y + hRest; topHalf = apexHalf;
    } else { // summit platform
      const [a, b] = facePts(0, -1, s, y), [c, d] = facePts(0, 1, s, y); quad('tread', a, b, c, d, [0, 1, 0], [[0, 0], [1, 0], [1, 1], [0, 1]]);
    }
    const g = new THREE.Group();
    for (const key in P2) { const q = P2[key]; const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(q.p, 3)); bg.setAttribute('normal', new THREE.Float32BufferAttribute(q.n, 3)); bg.setAttribute('uv', new THREE.Float32BufferAttribute(q.u, 2));
      const m = new THREE.Mesh(bg, o.mats[key]); m.receiveShadow = true; m.castShadow = false; g.add(m); }
    scene.add(g); colliders.push({ x0: cx - o.half - 0.5, x1: cx + o.half + 0.5, z0: cz - o.half - 0.5, z1: cz + o.half + 0.5 });
    return { g, topY, topHalf, run };
  }
  function acacia(x, z, s = 1) { // the lebbek trees of the Pyramids road
    const tm = mat('acbark', () => M({ color: 0x5a4a3a })), lm = mat('acleaf', () => M({ color: 0x5a7a3a, flatShading: true, roughness: 1 }));
    const t = new THREE.Mesh(geo('actrunk', () => new THREE.CylinderGeometry(0.18, 0.3, 4, 6)), tm); t.scale.setScalar(s); t.position.set(x, 2 * s, z); t.castShadow = true; add(t);
    for (let i = 0; i < 4; i++) { const c = new THREE.Mesh(geo('accanopy', () => new THREE.IcosahedronGeometry(1.6, 1)), lm); c.scale.set(1.5 * s, 0.6 * s, 1.4 * s); c.position.set(x + rr(-1.4, 1.4) * s, (4.4 + rr(-0.2, 0.5)) * s, z + rr(-1.4, 1.4) * s); c.castShadow = true; add(c); }
  }
  function mastaba(x, z, w, d, h, m) { const b = new THREE.Mesh(geo('mastaba', () => new THREE.CylinderGeometry(0.62, 0.7071, 1, 4, 1).rotateY(Math.PI / 4)), m); b.scale.set(w, h, d); b.position.set(x, h / 2, z); b.castShadow = true; b.receiveShadow = true; add(b); colliders.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2 }); }
  // pass 102: the Sphinx sculpted from displaced surfaces: eroded rock strata on the body, a modelled face with the nose broken away,
  // the nemes headcloth with its damaged side flaps, and paws cased in later masonry. Dimensions: about 73 m long, about 20 m high,
  // face 13 ft 8 in (4.17 m) across (Baedeker 1885); other proportions general knowledge.
  function vhash(x, y, z) { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; }
  function vnoise(x, y, z) {
    const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), xf = x - xi, yf = y - yi, zf = z - zi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf); const L = (a, b, t) => a + (b - a) * t;
    return L(L(L(vhash(xi, yi, zi), vhash(xi + 1, yi, zi), u), L(vhash(xi, yi + 1, zi), vhash(xi + 1, yi + 1, zi), u), v), L(L(vhash(xi, yi, zi + 1), vhash(xi + 1, yi, zi + 1), u), L(vhash(xi, yi + 1, zi + 1), vhash(xi + 1, yi + 1, zi + 1), u), v), w) * 2 - 1;
  }
  function fbm(x, y, z, o = 4) { let a = 0, f = 1, s = 0.5; for (let i = 0; i < o; i++) { a += vnoise(x * f, y * f, z * f) * s; f *= 2.03; s *= 0.5; } return a; }
  const gauss = (d, w) => Math.exp(-(d * d) / (w * w));
  const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  function rockColors(geo2, fn) { const pa = geo2.attributes.position, cols = new Float32Array(pa.count * 3), c = new THREE.Color(); for (let i = 0; i < pa.count; i++) { fn(c, pa.getX(i), pa.getY(i), pa.getZ(i), i); cols.set([c.r, c.g, c.b], i * 3); } geo2.setAttribute('color', new THREE.BufferAttribute(cols, 3)); }
  function sphinx(x0, y0, z0) {
    const g = new THREE.Group();
    const grain = canvasTex('sphgrain', 128, 128, (c, w, h) => { c.fillStyle = '#e8e4dc'; c.fillRect(0, 0, w, h); for (let i = 0; i < 2600; i++) { const v = 150 + R() * 105 | 0; c.fillStyle = `rgba(${v},${v - 6},${v - 16},${0.25 + R() * 0.4})`; c.fillRect(R() * w, R() * h, 1 + R() * 2.5, 1 + R() * 1.5); } for (let i = 0; i < 40; i++) { c.strokeStyle = 'rgba(90,75,60,0.25)'; c.beginPath(); const x = R() * w, y = R() * h; c.moveTo(x, y); c.lineTo(x + (R() - 0.5) * 30, y + (R() - 0.5) * 8); c.stroke(); } });
    const rockM = mat('sphinxrock2', () => M({ vertexColors: true, roughness: 1, map: grain }));
    const strata = [[2.4, 0.5, 0.3], [3.9, 0.75, 0.36], [5.3, 0.6, 0.28], [6.6, 0.85, 0.34], [7.9, 0.55, 0.28], [9.1, 0.5, 0.26], [10.3, 0.4, 0.22]]; // softer beds the wind has cut back
    const groove = (y) => { let d = 0; for (const [yy, dep, wd] of strata) d += dep * gauss(y - yy, wd); return d; };
    const tone = (c, x, y, z, extra = 0) => { const n = fbm(x * 0.18, y * 0.35, z * 0.18, 3), gv = groove(y);
      c.setRGB(0.84, 0.69, 0.47); if (y < 4) c.lerp(new THREE.Color(0.70, 0.64, 0.54), 0.5 * (1 - y / 4));
      c.multiplyScalar(1 + n * 0.14 - gv * 0.55 + extra); };
    const uvFrom = (geo2) => { const pa = geo2.attributes.position, uv = new Float32Array(pa.count * 2); for (let i = 0; i < pa.count; i++) uv.set([(pa.getX(i) + pa.getZ(i)) / 5, pa.getY(i) / 5], i * 2); geo2.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); };
    const meshOf = (geo2, m) => { geo2.computeVertexNormals(); const ms = new THREE.Mesh(geo2, m); ms.castShadow = true; ms.receiveShadow = true; g.add(ms); return ms; };
    // ---- body: a lion's back as a superellipse arch swept along the length, cut by the strata ----
    const chestF = (x) => x > -3 ? Math.sqrt(Math.max(0, 1 - ((x + 3) / 4.2) ** 2)) : 1;
    const H = (x) => { const f = chestF(x); if (x < -50) return 8.8 * Math.sqrt(Math.max(0, 1 - ((x + 50) / 7.5) ** 2)); return (8.8 + 2.9 * smooth(-46, -4, x) - 0.5 * gauss(x + 26, 9)) * (0.86 + 0.14 * f); };
    const W = (x) => { const base = 6.6 + 1.9 * gauss(x + 44, 7) + 1.3 * gauss(x + 6, 6); return x < -50 ? base * Math.sqrt(Math.max(0.02, 1 - ((x + 50) / 7.6) ** 2)) : base * Math.max(0.03, chestF(x)); };
    { const NU = 160, NV = 56, pos = [], idx = [];
      for (let i = 0; i <= NU; i++) { const x = -57.4 + i / NU * 58.6; const h = H(x), w = W(x);
        for (let j = 0; j <= NV; j++) { const ph = j / NV * Math.PI, cz = Math.cos(ph), cy = Math.sin(ph), e = 0.5;
          let z = w * Math.sign(cz) * Math.abs(cz) ** e, y = h * Math.abs(cy) ** e;
          const nz = z / (w * w + 1e-6), ny = y / (h * h + 1e-6), nl = Math.hypot(nz, ny) || 1; // outward direction
          let d = groove(y) * (0.6 + 0.4 * smooth(-50, -20, x)) + fbm(x * 0.35, y * 0.5, z * 0.35) * 0.35 + vnoise(x * 2.2, y * 2.2, z * 2.2) * 0.06;
          d -= 0.9 * gauss(x + 41, 6) * gauss(y - 3.2, 2.6) * (Math.abs(cz) > 0.3 ? 1 : 0); // the tucked hind leg
          d -= 0.6 * gauss(x + 3, 4) * gauss(y - 6.5, 3.5) * (Math.abs(cz) > 0.3 ? 1 : 0); // shoulders
          const cf = chestF(x); y -= ny / nl * d * cf; z -= nz / nl * d * cf; pos.push(x - Math.max(0, d) * (1 - cf) * 0.28, Math.max(0, y), z); }
      }
      for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) { const a = i * (NV + 1) + j, b = a + NV + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
      const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); bg.setIndex(idx); uvFrom(bg); rockColors(bg, (c, x, y, z) => tone(c, x, y, z)); meshOf(bg, rockM);
      { const core = new THREE.Mesh(new THREE.BoxGeometry(5, 9.4, 8), mat('sphcore', () => M({ color: 0xc8aa7a, roughness: 1 }))); core.position.set(-2.2, 4.7, 0); g.add(core); } }
    // ---- tail curled along the right (south) flank ----
    { const pts = [[-56, 1.0, 3.5], [-54, 1.2, 6.2], [-49, 1.3, 7.9], [-43, 1.6, 8.4], [-38, 2.6, 8.1]].map(p => new THREE.Vector3(p[0], p[1], p[2])); const tg = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.38, 8); uvFrom(tg); rockColors(tg, (c, x, y, z) => tone(c, x, y, z, -0.05)); meshOf(tg, rockM); }
    // ---- forelegs and paws, cased in coursed masonry ----
    { const pawM = mat('pawmasonry', () => M({ roughness: 1, map: blockTex('pawblk', '#cbb48c', 'rgba(70,55,38,0.55)', 3) }));
      for (const sz of [-1, 1]) { const L = 17, bx = new THREE.BoxGeometry(L, 3.4, 3.3, 34, 8, 8); const pa = bx.attributes.position;
        for (let i = 0; i < pa.count; i++) { let x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i); const ny = y / 1.7, nz = z / 1.65; const r = 1 - 0.1 * (Math.abs(ny) ** 4) * (Math.abs(nz) ** 4) * 8; z *= Math.max(0.86, r); y *= Math.max(0.9, 1 - 0.06 * Math.abs(nz) ** 4);
          const toe = x > L / 2 - 1.6 ? 0.12 * Math.abs(Math.sin(z * 2.6)) : 0; const n = vnoise(x * 1.4 + sz * 9, y * 1.4, z * 1.4) * 0.07; pa.setXYZ(i, x - toe, y + n, z + n * Math.sign(z)); }
        const leg = meshOf(bx, pawM); leg.position.set(7.4, 1.7, sz * 3.9); leg.geometry.attributes.uv.array.forEach((v, k, arr) => { arr[k] = k % 2 === 0 ? v * L / 3.2 : v * 3.4 / 0.9; }); }
      // the sand-filled space between the paws, and the granite tablet of Thutmose IV
      const gran = mat('granite2', () => M({ roughness: 0.65, map: canvasTex('granitet2', 64, 64, (c, w, h) => { c.fillStyle = '#8a7068'; c.fillRect(0, 0, w, h); for (let i = 0; i < 700; i++) { c.fillStyle = pick(['#4e3e3a', '#b09a92', '#6e5650', '#cab8b0']); c.fillRect(R() * w, R() * h, 1 + R() * 2, 1 + R() * 2); } }) }));
      const st2 = new THREE.Shape(); st2.moveTo(-1.3, 0); st2.lineTo(1.3, 0); st2.lineTo(1.3, 2.5); st2.absarc(0, 2.5, 1.3, 0, Math.PI, false); st2.lineTo(-1.3, 0);
      const sg = new THREE.ExtrudeGeometry(st2, { depth: 0.7, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 1, curveSegments: 16 }); const pa = sg.attributes.position; for (let i = 0; i < pa.count; i++) { const y = pa.getY(i); if (y > 3.0) pa.setY(i, y - Math.max(0, vnoise(pa.getX(i) * 3, 0, 0) * 0.3)); }
      const stela = meshOf(sg, gran); stela.rotation.y = -Math.PI / 2; stela.position.set(12.6, 0, 0); }
    // ---- neck ----
    { const ng = new THREE.CylinderGeometry(1, 1.55, 1, 28, 8); const pa = ng.attributes.position; for (let i = 0; i < pa.count; i++) { let x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i); const pinch = 1 - 0.18 * gauss(y, 0.3); const n = fbm(x * 2, y * 3, z * 2, 3) * 0.08; pa.setXYZ(i, x * 2.4 * pinch + n, y, z * 2.2 * pinch + n); }
      ng.scale(1, 3.4, 1); ng.translate(-0.8, 12.4, 0); uvFrom(ng); rockColors(ng, (c, x, y, z) => tone(c, x, y, z, 0.02)); meshOf(ng, rockM); }
    // ---- head: a deformed ellipsoid with brow, eyes, the scar of the nose, lips and chin; the nemes band and flat crown ----
    const HX = 0.9, HY = 15.7;
    { const hg = new THREE.SphereGeometry(1, 96, 72); const pa = hg.attributes.position;
      for (let i = 0; i < pa.count; i++) { const px = pa.getX(i), py = pa.getY(i), pz = pa.getZ(i);
        let x = 2.55 * (px > 0 ? Math.pow(px, 0.72) : px), y = 2.75 * py, z = 2.1 * pz * (0.8 + 0.2 * smooth(-1.6, 0.6, y));
        if (px > 0.15) { const fy = y, fz = z, f = smooth(0.15, 0.5, px); let d = 0;
          for (const s of [-1, 1]) { d -= 0.30 * gauss(Math.hypot(fy - 0.55, fz - s * 0.92), 0.4); d += 0.08 * gauss(fy - 0.5, 0.12) * gauss(fz - s * 0.92, 0.35); d += 0.09 * gauss(Math.hypot(fy + 0.15, fz - s * 1.15), 0.5); }
          d += 0.2 * gauss(fy - 0.98, 0.2) * gauss(fz, 1.5); // brow
          d -= 0.18 * gauss(fy - 0.05, 0.42) * gauss(fz, 0.38) + 0.06 * Math.abs(vnoise(fy * 5, fz * 5, 3)) * gauss(fy - 0.05, 0.5) * gauss(fz, 0.45); // nose broken away
          d += 0.12 * gauss(fy + 0.82, 0.1) * gauss(fz, 0.8) - 0.1 * gauss(fy + 0.95, 0.05) * gauss(fz, 0.85) + 0.1 * gauss(fy + 1.08, 0.1) * gauss(fz, 0.7); // lips
          d += 0.14 * gauss(fy + 1.55, 0.25) * gauss(fz, 0.6); // chin
          d += 0.1 * smooth(1.45, 1.6, fy) - 0.06 * gauss(fy - 1.62, 0.05); // the band of the nemes across the forehead
          x += d * f; }
        if (y > 1.5) { const k = smooth(1.5, 1.9, y); x += 0.12 * k * Math.sign(px); z += 0.18 * k * Math.sign(pz); }
        if (y > 2.45) y = 2.45 + (y - 2.45) * 0.25; // flat crown of the headcloth
        const n = fbm(x * 1.6 + 7, y * 1.6, z * 1.6, 3) * 0.07 + vnoise(x * 6, y * 6, z * 6) * 0.015; x += n; z += n * Math.sign(z);
        pa.setXYZ(i, x + HX, y + HY, z); }
      uvFrom(hg); rockColors(hg, (c, x, y, z) => tone(c, x, y, z, 0.06 - 0.12 * gauss(Math.hypot(y - HY - 0.55, Math.abs(z) - 0.92), 0.35))); meshOf(hg, rockM); }
    // ears in front of the headcloth flaps
    for (const s of [-1, 1]) { const eg = new THREE.SphereGeometry(1, 20, 14); eg.scale(0.35, 1.05, 0.7); const pa = eg.attributes.position; for (let i = 0; i < pa.count; i++) { const x = pa.getX(i); if (x > 0.12) pa.setX(i, x - 0.18); } eg.translate(HX - 0.5, HY + 0.35, s * 2.3); uvFrom(eg); rockColors(eg, (c, x, y, z) => tone(c, x, y, z, 0.04)); meshOf(eg, rockM); }
    // the nemes flaps, broken along their edges, and the lappets falling onto the chest
    for (const s of [-1, 1]) {
      const sh = new THREE.Shape(); sh.moveTo(1.9, 1.9); sh.lineTo(2.5, 1.7); sh.lineTo(3.4, -0.4); sh.lineTo(4.0, -3.4); sh.lineTo(2.9, -3.9); sh.lineTo(2.2, -2.2); sh.lineTo(1.9, -0.4); sh.lineTo(1.9, 1.9);
      const wg = new THREE.ExtrudeGeometry(sh, { depth: 1.5, bevelEnabled: false, steps: 2, curveSegments: 4 }); const pa = wg.attributes.position;
      for (let i = 0; i < pa.count; i++) { const zz = pa.getX(i), yy = pa.getY(i), dd = pa.getZ(i); const n = fbm(zz * 1.3 + s * 5, yy * 1.3, dd, 3) * 0.45; pa.setXYZ(i, HX - 0.2 - dd + n * 0.4, HY + yy, s * (zz + n * 0.6)); }
      if (s < 0) { const p3 = pa.array; for (let t = 0; t < p3.length; t += 9) for (let k = 0; k < 3; k++) { const tmp = p3[t + 3 + k]; p3[t + 3 + k] = p3[t + 6 + k]; p3[t + 6 + k] = tmp; } } wg.deleteAttribute('uv'); wg.deleteAttribute('normal'); uvFrom(wg); rockColors(wg, (c, x, y, z) => tone(c, x, y, z, -0.02)); meshOf(wg, rockM);
      const lp = new THREE.BoxGeometry(0.7, 4.6, 1.25, 2, 24, 3); const pb = lp.attributes.position;
      for (let i = 0; i < pb.count; i++) { const x = pb.getX(i), y = pb.getY(i), z = pb.getZ(i); const pleat = 0.018 * Math.sin((y + 3) * 9); const taper = 1 - 0.15 * (0.5 - y / 4.6); const n = fbm(x * 1.6, y * 1.6 + s * 3, z * 1.6, 3) * 0.2; pb.setXYZ(i, x + pleat + n, y, z * taper + n); }
      lp.translate(HX + 0.85, HY - 2.7, s * 2.45); uvFrom(lp); rockColors(lp, (c, x, y, z) => tone(c, x, y, z, -0.03)); meshOf(lp, rockM); }
    // the queue of the headcloth down the back of the neck
    { const qg = new THREE.CylinderGeometry(0.5, 0.8, 4.2, 12, 6); qg.rotateZ(0.55); qg.translate(HX - 2.9, HY - 2.4, 0); uvFrom(qg); rockColors(qg, (c, x, y, z) => tone(c, x, y, z, -0.04)); meshOf(qg, rockM); }
    // ---- sand drifting back against the flanks and the rump since the clearance of 1886 (heaped deeper on the windward north side) ----
    { const sandM2 = mat('sanddrift3', () => M({ roughness: 1, map: (() => { const t = dirtTex('#d6bc8a').clone(); t.needsUpdate = true; t.repeat.set(8, 5); return t; })() }));
      const dg = new THREE.PlaneGeometry(110, 64, 140, 80); dg.rotateX(-Math.PI / 2); dg.translate(-24, 0, 0); const pa = dg.attributes.position;
      for (let i = 0; i < pa.count; i++) { const x = pa.getX(i), z = pa.getZ(i); const xx = Math.max(-57.4, Math.min(1.2, x)); const w = W(xx); const d = Math.hypot(x - xx, Math.max(0, Math.abs(z) - w));
        let h = (z < 0 ? 4.4 : 2.7) * (x < -44 ? 1.4 : 1) * Math.exp(-d / 5.5) * (x > 0 ? Math.exp(-(x) / 2.5) : 1);
        h += 0.35 * fbm(x * 0.12, 0, z * 0.12, 3) + 0.25 + 0.06 * vnoise(x * 1.5, 1, z * 1.5); if (x > 0 && Math.abs(z) < 2.3) h = Math.min(h, 0.5); pa.setY(i, Math.max(0.05, h)); }
      dg.computeVertexNormals(); const d = new THREE.Mesh(dg, sandM2); d.receiveShadow = true; g.add(d); }
    g.position.set(x0, y0, z0); scene.add(g);
    return g;
  }
  function buildGiza(nid, spec) {
    reset(); mode = 'port'; R = mulberry32(hashStr('giza1889'));
    const st = Object.assign({}, STY.cairo, { fog: '#e8dcc0', fogDensity: 0.0011, sky: ['#6f9fcf', '#f2e6c8'] }); weatherRain = 0; SNOWY = false;
    addSky(st); followSun = true; siteSpeed = 2.4;
    cityRoot = new THREE.Group(); scene.add(cityRoot);
    // Sphinx enclosure and Granite Temple: a hollow below the plateau
    const PX0 = 250, PX1 = 420, PZ0 = 395, PZ1 = 545, PY = -11;
    // ground: desert plateau around the hollow, and the green valley beyond the desert edge to the east
        const gp = (x0, x1, z0, z1, m, y = 0) => { const pl = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), m); pl.rotation.x = -Math.PI / 2; pl.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); pl.receiveShadow = true; scene.add(pl); return pl; };
    const sandTile = (x0, x1, z0, z1) => { const t = dirtTex('#d6bc8a').clone(); t.needsUpdate = true; t.repeat.set((x1 - x0) / 16, (z1 - z0) / 16); return gp(x0, x1, z0, z1, M({ map: t, roughness: 1 })); };
    sandTile(-1700, 520, -1700, PZ0); sandTile(-1700, PX0, PZ0, PZ1); sandTile(PX1, 520, PZ0, PZ1); sandTile(-1700, 520, PZ1, 1700);
    { const ft = canvasTex('nilefields', 256, 256, (g2, w, h) => { const cols = ['#5a7a32', '#6a8a3a', '#7a9442', '#4e6e2e', '#8a9a4a', '#a8a060']; for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { g2.fillStyle = pick(cols); g2.fillRect(i * w / 8, j * h / 8, w / 8, h / 8); } g2.strokeStyle = 'rgba(70,90,110,0.5)'; g2.lineWidth = 2; for (let i = 0; i <= 8; i++) { g2.beginPath(); g2.moveTo(i * w / 8, 0); g2.lineTo(i * w / 8, h); g2.stroke(); } noise(g2, w, h, 0.1); }).clone(); ft.needsUpdate = true; ft.repeat.set(9, 24);
      gp(520, 1800, -1700, 1700, M({ map: ft, roughness: 1 }), -0.4); }
    // the edge of the desert: a low scarp of sand down to the fields
    { const scarp = new THREE.Mesh(new THREE.PlaneGeometry(14, 3400), M({ color: 0xc8a878, roughness: 1 })); scarp.rotation.x = -Math.PI / 2; scarp.rotation.y = 0.12; scarp.position.set(522, -0.2, 0); scene.add(scarp); }
    // hollow: floor and sloping sand banks
    { const fl = gp(PX0 + 6, PX1 - 6, PZ0 + 6, PZ1 - 6, M({ map: dirtTex('#ccb084'), roughness: 1 }), PY); fl.material.map = fl.material.map.clone(); fl.material.map.needsUpdate = true; fl.material.map.repeat.set(10, 9);
      const bank = M({ map: dirtTex('#d2b888'), roughness: 1, side: THREE.DoubleSide }); const dep = -PY, ins = 6;
      const mk = (cx, cz, len, rotY) => { const pl = new THREE.Mesh(new THREE.PlaneGeometry(len, Math.hypot(dep, ins)), bank); pl.position.set(cx, PY / 2, cz); pl.rotation.order = 'YXZ'; pl.rotation.y = rotY; pl.rotation.x = -Math.atan2(dep, ins); pl.receiveShadow = true; scene.add(pl); };
      mk((PX0 + PX1) / 2, PZ0 + ins / 2, PX1 - PX0, 0); mk((PX0 + PX1) / 2, PZ1 - ins / 2, PX1 - PX0, Math.PI); mk(PX0 + ins / 2, (PZ0 + PZ1) / 2, PZ1 - PZ0, Math.PI / 2); mk(PX1 - ins / 2, (PZ0 + PZ1) / 2, PZ1 - PZ0, -Math.PI / 2);
      colliders.push({ x0: PX0 - 0.5, x1: PX1 + 0.5, z0: PZ0 - 0.5, z1: PZ1 + 0.5 }); }
    // the pyramids, course by course
    const riserK = mat('riserkhufu', () => M({ roughness: 1, map: blockTex('khufublk', '#dcc39a', 'rgba(60,45,28,0.6)', 4) }));
    const treadK = mat('treadkhufu', () => M({ roughness: 1, map: canvasTex('khufutread', 128, 128, (g2, w, h) => { g2.fillStyle = '#dcc496'; g2.fillRect(0, 0, w, h); noise(g2, w, h, 0.22); for (let i = 0; i < 40; i++) { g2.fillStyle = 'rgba(90,70,45,0.25)'; g2.fillRect(R() * w, R() * h, 2 + R() * 6, 2 + R() * 4); } }) }));
    const riserG = mat('riserkhafre', () => M({ roughness: 1, map: blockTex('khafreblk', '#d6bb90', 'rgba(60,45,28,0.6)', 5) }));
    const caseA = mat('casingtop', () => M({ roughness: 0.85, map: canvasTex('casingt', 128, 128, (g2, w, h) => { g2.fillStyle = '#ddd0b2'; g2.fillRect(0, 0, w, h); for (let i = 0; i < 26; i++) { g2.fillStyle = 'rgba(120,95,60,0.18)'; g2.fillRect(R() * w, 0, 1 + R() * 3, h); } noise(g2, w, h, 0.08); }) }));
    const caseB = mat('granitecase', () => M({ roughness: 0.6, map: canvasTex('granitecase', 128, 128, (g2, w, h) => { g2.fillStyle = '#8a5a4a'; g2.fillRect(0, 0, w, h); for (let i = 0; i < 1400; i++) { g2.fillStyle = pick(['#3a2a28', '#b89080', '#6a4038', '#d0b8a8']); g2.fillRect(R() * w, R() * h, 1 + R() * 2, 1 + R() * 2); } g2.strokeStyle = 'rgba(30,20,15,0.5)'; for (let y = 0; y < h; y += 32) { g2.beginPath(); g2.moveTo(0, y); g2.lineTo(w, y); g2.stroke(); } }) }));
    const khufu = steppedPyramid({ cx: 0, cz: 0, half: 114.3, h: 137.5, courseH: 0.92, slope: 51.83, seed: 1, mats: { riser: riserK, tread: treadK } });
    steppedPyramid({ cx: -328, cz: 344, half: 107.6, h: 136.4, courseH: 0.9, slope: 53.1, seed: 2, caseAbove: 100, apexHalf: 0.9, mats: { riser: riserG, tread: treadK, caseA } });
    steppedPyramid({ cx: -569, cz: 743, half: 51.7, h: 61, courseH: 0.85, slope: 51.3, seed: 4, caseBelow: 9, mats: { riser: riserK, tread: treadK, caseB } });
    // the three small pyramids east of the Great Pyramid, ruined
    [[-48, 25], [-6, 24], [44, 21]].forEach(([qz, hq], i) => steppedPyramid({ cx: 160, cz: qz, half: 23 - i, h: hq, courseH: 0.85, slope: 51.8, seed: 10 + i, mats: { riser: riserK, tread: treadK } }));
    // the entrance on the north face, about 48 ft up, with its gable of great slabs, and the forced passage below it
    { const ye = 14.6, zf = -(114.3 - ye / 0.92 * khufu.run) - 0.4; const dk = mat('passagedark', () => M({ color: 0x14100c, roughness: 1 })), lime = mat('gable', () => M({ map: stoneTex('#c8b088') }));
      box(1.05, 1.2, 3, dk, 0, ye + 0.6, zf + 1.2, false); box(2.6, 0.9, 2.2, lime, 0, ye + 1.7, zf + 0.6, true);
      for (const sx of [-1, 1]) { const gs = box(3.6, 0.9, 1.6, lime, sx * 1.15, ye + 3.2, zf + 0.5, true); gs.rotation.z = -sx * 0.62; }
      box(2.2, 2.2, 2.5, dk, -9, 7.5, -(114.3 - 7.5 / 0.92 * khufu.run) + 0.9, false);
      // a slope of rubble up to the entrance
      const rub = mat('rubble', () => M({ color: 0xcdb48a, roughness: 1, flatShading: true }));
      { const cg = new THREE.ConeGeometry(18, 11, 14, 5); const pa = cg.attributes.position; for (let i = 0; i < pa.count; i++) { if (pa.getY(i) > 5.4) continue; pa.setX(i, pa.getX(i) * (0.85 + R() * 0.3)); pa.setZ(i, pa.getZ(i) * (0.85 + R() * 0.3)); pa.setY(i, pa.getY(i) + (R() - 0.5) * 1.2); } cg.computeVertexNormals(); const rm = new THREE.Mesh(cg, rub); rm.scale.set(1.3, 1, 0.75); rm.position.set(0, 5.2, zf - 2); rm.receiveShadow = true; scene.add(rm); }
      for (let i = 0; i < 40; i++) { const b = new THREE.Mesh(geo('rblock', () => new THREE.BoxGeometry(1.4, 0.9, 1.1)), riserK); b.position.set(rr(-24, 24), 0.45, rr(zf - 18, zf - 2)); b.rotation.set(rr(-0.3, 0.3), R() * 3, rr(-0.3, 0.3)); b.castShadow = true; scene.add(b); }
      colliders.push({ x0: -20, x1: 20, z0: zf - 15, z1: zf }); }
    // tombs of the courtiers in rows west and east of the Great Pyramid
    { const mm = mat('mastabam', () => M({ map: stoneTex('#c4aa80') })); for (let r2 = 0; r2 < 5; r2++) for (let c2 = 0; c2 < 6; c2++) if (R() < 0.8) mastaba(-210 - c2 * 34, -150 + r2 * 46, rr(18, 26), rr(9, 12), rr(3, 6), mm);
      for (let r2 = 0; r2 < 3; r2++) for (let c2 = 0; c2 < 3; c2++) if (R() < 0.8) mastaba(215 + c2 * 34, -60 + r2 * 40, rr(18, 24), rr(9, 11), rr(3, 5), mm); }
    // causeway from the second pyramid down toward the Sphinx
    { const cm = mat('causeway', () => M({ map: stoneTex('#bca27a') })); const ax = -220, az = 344, bx = PX0 - 4, bz = 470; const L = Math.hypot(bx - ax, bz - az); const cw = box(L, 1.2, 5, cm, (ax + bx) / 2, 0.4, (az + bz) / 2, true, false); cw.rotation.y = -Math.atan2(bz - az, bx - ax); }
    // the Sphinx in its hollow, and the Granite Temple beside it
    sphinx(352, PY, 455);
    { const gran = mat('templegran', () => M({ roughness: 0.75, map: canvasTex('tgran', 64, 64, (c, w, h) => { c.fillStyle = '#8a6a60'; c.fillRect(0, 0, w, h); for (let i = 0; i < 500; i++) { c.fillStyle = pick(['#3a2a28', '#b89a90', '#5a4040']); c.fillRect(R() * w, R() * h, 1 + R() * 2, 1 + R() * 2); } c.strokeStyle = 'rgba(20,15,10,0.6)'; c.strokeRect(1, 1, w - 2, h - 2); }) })), alab = mat('templefloor', () => M({ map: plasterTex('#ece6da') }));
      const tx = 345, tz = 510, wh = 9; for (const [w, d, ox, oz] of [[44, 3, 0, -21], [44, 3, 0, 21], [3, 42, -21, 0], [3, 42, 21, 0]]) box(w, wh, d, gran, tx + ox, PY + wh / 2, tz + oz, true, false);
      box(38, 0.3, 38, alab, tx, PY + 0.15, tz, false);
      for (let i = 0; i < 6; i++) { box(1.05, 4.6, 1.05, gran, tx - 6, PY + 2.3, tz - 12 + i * 4.8, true, false); } box(1.3, 0.9, 26, gran, tx - 6, PY + 5.05, tz, true, false);
      box(4, 6, 24, gran, tx + 6, PY + 3, tz, true, false); }
    // Mena House, opened as an hotel in 1886, at the foot of the road
    const stC = STY.cairo; for (const [hx, hw, hd, hf, op] of [[-340, 36, 16, 2, { door: true, sign: 'MENA HOUSE HOTEL' }], [-312, 14, 12, 3, {}], [-368, 14, 12, 2, {}]]) { building(stC, hx, -632, hw, hd, hf, Object.assign({ rot: Math.PI }, op)); colliders.pop(); colliders.push({ x0: hx - hw / 2, x1: hx + hw / 2, z0: -632 - hd / 2, z1: -632 + hd / 2 }); }
    for (let i = 0; i < 10; i++) palm(rr(-380, -296), rr(-615, -590)); for (let i = 0; i < 6; i++) palm(rr(-400, -280), rr(-675, -650));
    // the Pyramids road: Eugenie's avenue of trees out toward Cairo, and the walled final ascent
    const roadM = M({ map: dirtTex('#c8b088'), roughness: 1 });
    const strip = (ax, az, bx, bz, w) => { const L = Math.hypot(bx - ax, bz - az); const pl = new THREE.Mesh(new THREE.PlaneGeometry(L, w), roadM); pl.rotation.x = -Math.PI / 2; pl.rotation.z = Math.atan2(-(bz - az), bx - ax); pl.position.set((ax + bx) / 2, 0.04, (az + bz) / 2); pl.receiveShadow = true; scene.add(pl); };
    strip(-150, -250, -230, -560, 8); strip(-230, -560, -260, -700, 8); strip(-260, -700, 900, -760, 8);
    { const wm = mat('roadwall', () => M({ map: plasterTex('#d4c4a0') })); const L = Math.hypot(80, 310), ang = Math.atan2(-310, -80); for (const off of [-4.6, 4.6]) { const ox = Math.cos(ang + Math.PI / 2) * off, oz = Math.sin(ang + Math.PI / 2) * off; const w = box(L * 0.55, 2, 0.6, wm, -170 + ox, 1, -330 + oz, true, false); w.rotation.y = -ang; } }
    for (let x = -240; x < 880; x += 18) { const zr = -700 - (x + 260) * 0.0517; acacia(x, zr - 9, rr(0.9, 1.15)); acacia(x + 9, zr + 9, rr(0.9, 1.15)); }
    // carriages at the stand, donkeys and their boys, camels kneeling for the tourists
    for (let i = 0; i < 3; i++) { const v = vehicle(stC, 'carriage'); v.g.position.set(-158 + i * 5.5, 0, -262 - i * 1.5); v.g.rotation.y = 0.2; }
    for (let i = 0; i < 5; i++) { const d = quadruped('donkey'); d.g.position.set(-132 + i * 2.2, 0, -248 + rr(-1, 1)); d.g.rotation.y = rr(-0.4, 0.4); scene.add(d.g); const b = person(-132 + i * 2.2 + 0.8, -246.6, stC, { kind: 'robe', hat: 'skullcap' }); b.g.rotation.y = Math.PI; idlers.push(b); }
    for (let i = 0; i < 4; i++) { const c = quadruped('camel'); c.g.position.set(-110 + i * 5, 0, -214 + rr(-2, 2)); c.g.rotation.y = rr(0, 6); scene.add(c.g); const h = person(-110 + i * 5 + 1.5, -213, stC, { kind: 'robe', hat: 'keffiyeh', noLoad: true }); h.g.rotation.y = rr(0, 6); idlers.push(h); }
    // a camel train crossing the desert to the west
    { const train = []; for (let j = 0; j < 7; j++) { const c = quadruped('camel'); scene.add(c.g); train.push(c); } const drv = person(0, 0, stC, { kind: 'robe', hat: 'keffiyeh', noLoad: true }); tickers.push(t => { const x0 = -1100 + ((t * 1.6) % 1500); train.forEach((c, j) => { c.g.position.set(x0 - j * 4.4, 0, -420); c.g.rotation.y = Math.PI / 2; c.legs && c.legs.forEach((l, q) => l.rotation.z = Math.sin(t * 3 + q * 1.7 + j) * 0.3); }); drv.g.position.set(x0 + 3, 0, -421.5); drv.g.rotation.y = Math.PI / 2; }); }
    // Bedouin guides waiting at the head of the road, tourists, a photographer at his tripod, dealers in antikas
    for (let i = 0; i < 9; i++) { const p = person(-138 + rr(-6, 6), -236 + rr(-5, 5), stC, { kind: 'robe', hat: 'keffiyeh', noLoad: true }); p.g.rotation.y = Math.PI * 0.85 + rr(-0.6, 0.6); idlers.push(p); }
    for (let i = 0; i < 16; i++) { const tour = R() < 0.5; const a = [rr(-150, -40), rr(-240, -140)], b = [rr(-90, 110), rr(-150, -126)]; const p = person(a[0], a[1], stC, tour ? { kind: R() < 0.5 ? 'woman' : 'man', hat: R() < 0.5 ? 'topi' : undefined } : { kind: 'robe', hat: 'keffiyeh', noLoad: true }); npcs.push(Object.assign(p, { path: [a, b], seg: 0, t: R(), speed: 0.8 + R() * 0.5, phase: R() * 6 })); }
    for (let i = 0; i < 8; i++) { const zz = rr(-135, -125); const a = [rr(-110, 110), zz], b = [rr(-110, 110), zz + rr(-3, 3)]; walker(stC, [a, b]); }
    { const tp = new THREE.Group(); const wd = mat('tripod', () => M({ color: 0x5a3e22 })); for (let k = 0; k < 3; k++) { const l = new THREE.Mesh(geo('tripodleg', () => new THREE.CylinderGeometry(0.025, 0.03, 1.5, 5)), wd); const a = k * 2.1; l.position.set(Math.cos(a) * 0.3, 0.72, Math.sin(a) * 0.3); l.rotation.set(Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35); tp.add(l); } const cam = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.3, 0.32), mat('camwood', () => M({ color: 0x6a4a2a }))); cam.position.y = 1.5; tp.add(cam); const cloth = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.6, 0.55), mat('darkcloth', () => M({ color: 0x141414 }))); cloth.position.set(0, 1.45, 0.38); tp.add(cloth); tp.position.set(-40, 0, -150); tp.rotation.y = Math.PI * 0.95; scene.add(tp); const ph = person(-40, -149.3, stC, { kind: 'man', hat: 'none' }); ph.g.rotation.y = Math.PI; ph.body.rotation.x = 0.5; idlers.push(ph); }
    vendor(stC, -118, -196, Math.PI); vendor(stC, 60, -128, Math.PI); vendor(stC, 300, 386, 0);
    // tourists hauled up the north-east edge by their Bedouins
    { const climbers = []; for (let gI = 0; gI < 5; gI++) { const grp = [person(0, 0, stC, { kind: R() < 0.5 ? 'woman' : 'man', hat: 'topi' }), person(0, 0, stC, { kind: 'robe', hat: 'keffiyeh', noLoad: true }), person(0, 0, stC, { kind: 'robe', hat: 'turban', noLoad: true })]; climbers.push({ grp, ph: gI / 5 }); }
      tickers.push(t => { climbers.forEach(c => { const f = ((t * 0.0016) + c.ph) % 1, y = f * khufu.topY, hs = 114.3 - y / 0.92 * khufu.run; c.grp.forEach((p, i) => { const yy = Math.max(0, y + (i === 1 ? 0.92 : i === 2 ? -0.92 : 0)); const hs2 = 114.3 - yy / 0.92 * khufu.run - 0.6; p.g.position.set(hs2 - 2.5 - i * 0.7, yy, -hs2 + 2.5 + i * 0.4); p.g.rotation.y = -Math.PI * 0.75; p.body.rotation.x = -0.35; if (p.armL) { p.armL.rotation.x = -2.2 + Math.sin(t * 3 + i) * 0.3; } }); }); }); }
    // kites wheeling over the plateau
    for (let i = 0; i < 6; i++) { const b = bird(0x3a2e24, 2.2); critters.push({ type: 'gull', o: b, cx: rr(-200, 200), cz: rr(-200, 300), r: rr(40, 90), h: rr(40, 110), sp: (R() < 0.5 ? 1 : -1) * rr(0.05, 0.12), ph: R() * 6 }); }
    // the Nile valley: palm groves and mud villages below the desert edge, and Cairo on the horizon
    for (let i = 0; i < 70; i++) palm(rr(560, 1400), rr(-900, 900), rr(0.9, 1.3));
    { const hut = mat('mudhut', () => M({ color: 0xa88a62, roughness: 1 })); for (let i = 0; i < 40; i++) { const hx = rr(540, 640), hz = rr(380, 600); box(rr(4, 8), rr(2.6, 4), rr(4, 8), hut, hx, 1.5, hz, true, false); } }
    { FAR = 0.5; cairoSkyline(0.6, 1350, -600, Math.PI / 2); FAR = 0; }
    // low dunes to the west and south
    { const dm = mat('dune', () => M({ color: 0xd8bc88, roughness: 1 })); for (let i = 0; i < 50; i++) { const dn = new THREE.Mesh(geo('duneg', () => new THREE.SphereGeometry(1, 16, 6, 0, Math.PI * 2, 0, Math.PI / 2)), dm); const x = R() < 0.5 ? rr(-1500, -700) : rr(-900, 400), z = x < -700 ? rr(-1200, 1300) : rr(950, 1500); dn.scale.set(rr(40, 120), rr(6, 22), rr(30, 90)); dn.position.set(x, -1, z); scene.add(dn); } }
    mergeStatic(cityRoot); cityRoot = null;
    // venues
    const vpos = { climb: [104, -118.5], interior: [0, -121.5], sphinx: [352, PZ0 - 3], temple: [345, PZ1 + 3], hotel: [-340, -622.6], market: [-118, -197.6] };
    (spec.venues || []).forEach(v => { const p = vpos[v.key]; if (!p) return; venues.push({ key: v.key, label: v.label, x: p[0], z: p[1], r: 2.8 }); venueMarker(p[0], 2.8, p[1]); });
    (spec.people || []).forEach((pp, i) => { const px = -128 + i * 6, pz = -228; const p = person(px, pz, stC, i === 1 ? { kind: 'robe', hat: 'keffiyeh', noLoad: true } : {}); p.g.rotation.y = Math.PI; idlers.push(p); venues.push({ key: pp.key, label: i === 1 ? 'A Bedouin sheikh' : pp.label, x: px, z: pz, r: 1.6 }); });
    if (spec.boardLabel) { venues.push({ key: 'board', label: spec.boardLabel, x: -150, z: -252, r: 3.2 }); venueMarker(-150, 2.6, -252); }
    scene.userData.summit = { y: khufu.topY, half: khufu.topHalf };
    bounds = { x0: -900, x1: 700, z0: -820, z1: 1000 };
    P.x = -146; P.z = -238; P.y = 1.65; yaw = -2.59; pitch = 0.08; if (spec.startAt) { P.x = spec.startAt.x; P.z = spec.startAt.z; yaw = spec.startAt.yaw; }
    setTime(spec.hour, st); scene.userData.st = st; scene.userData.styleKey = 'cairo';
    running = true;
  }
  function toSummit() {
    const sm = scene && scene.userData.summit; if (!sm) return;
    summitSave = { x: P.x, z: P.z, bounds, venues: venues.slice() };
    P.x = 0; P.z = 0; P.y = sm.y + 1.65; yaw = Math.PI * 0.8; pitch = -0.12; const h = sm.half - 0.7; bounds = { x0: -h, x1: h, z0: -h, z1: h };
    venues.length = 0; venues.push({ key: 'descend', label: 'Climb down', x: h - 0.6, z: -h + 0.6, r: 1.6 }); venueMarker(h - 0.6, sm.y + 1.3, -h + 0.6);
    const stC = STY.cairo; [[h - 1.2, h - 2.0, 'keffiyeh'], [-h + 1.4, h - 1.0, 'turban'], [-h + 1.2, -h + 2.2, 'fez']].forEach(([x, z, hat], i) => { const p = person(x, z, stC, { kind: 'robe', hat, noLoad: true }); p.g.position.y = sm.y; p.g.rotation.y = rr(0, 6); p.summit = true; idlers.push(p); });
    const lb = mat('summitblk', () => M({ map: stoneTex('#c4a87c') })); for (const [bx, bz] of [[-1.5, -h + 1.4], [1.8, -h + 1.6], [h - 1.4, 0.5], [-h + 1.4, -0.8], [0.6, h - 1.4]]) { const b = box(rr(1, 1.8), rr(0.6, 1), rr(0.9, 1.4), lb, bx, sm.y + 0.4, bz, true, false); b.rotation.y = rr(-0.4, 0.4); }
  }
  function fromSummit() {
    if (!summitSave) return; P.x = summitSave.x; P.z = summitSave.z - 2; P.y = 1.65; bounds = summitSave.bounds; venues.length = 0; summitSave.venues.forEach(v => venues.push(v)); summitSave = null; yaw = 0; pitch = 0.1;
  }
  return {
    init, buildPort, toSummit, fromSummit, buildDeck, buildTrain, buildSaloon, buildCabin, releaseLock,
    stop() { running = false; releaseLock(); },
    isRunning: () => running,
    setTime(h) { if (scene && sun) setTime(h, scene.userData.st); },
    setSea(s) { seaState = s; },
    onNear(f) { nearCb = f; }, onInteract(f) { interactCb = f; }, onFrame(f) { frameCb = f; },
    interactNear() { if (nearVenue) interactCb(nearVenue); },
    debugPick(nx, ny) { const rc = new THREE.Raycaster(); rc.setFromCamera(new THREE.Vector2(nx, ny), camera); const h = rc.intersectObjects(scene.children, true)[0]; if (!h) return null; const o = h.object, g = o.geometry; g.computeBoundingBox(); const bb = g.boundingBox; return { type: o.type, parent: o.parent && o.parent.type, dist: h.distance.toFixed(1), point: h.point.toArray().map(v => v.toFixed(1)), size: [bb.max.x - bb.min.x, bb.max.y - bb.min.y, bb.max.z - bb.min.z].map(v => v.toFixed(2)), color: o.material.color && o.material.color.getHexString(), map: !!o.material.map, geo: g.type, params: g.parameters }; },
    debugInfo() { return { calls: renderer.info.render.calls, tris: renderer.info.render.triangles, geos: renderer.info.memory.geometries, tex: renderer.info.memory.textures, progs: renderer.info.programs.length, lights: (() => { let n = 0; scene.traverse(o => { if (o.isLight) n++; }); return n; })(), meshes: (() => { let n = 0; scene.traverse(o => { if (o.isMesh || o.isSprite) n++; }); return n; })() }; },
    debugNaN() { const out = []; scene.traverse(o => { const g = o.geometry; if (!g || !g.attributes || !g.attributes.position) return; const a = g.attributes.position.array; for (let i = 0; i < a.length; i++) if (!isFinite(a[i])) { out.push((o.type) + ":" + (g.type) + ":" + a.length + ":" + (o.material && o.material.map ? "map" : "") + ":" + (o.material && o.material.color ? o.material.color.getHexString() : "")); break; } }); return out; },
    debugLineup(fam) { const st = Object.assign({}, STY[scene.userData.styleKey] || STY.english, { fam }); const kinds = ['man', 'woman', 'robe', 'wrap', 'tunic', 'kimono', 'sailor', 'officer']; kinds.forEach((k, i) => { const p = person(P.x + 3.2, P.z - 2.8 + i * 0.8, st, { kind: k }); p.g.rotation.y = -Math.PI / 2; idlers.push(p); }); yaw = -Math.PI / 2; pitch = -0.12; },
    debugPolice() { ["english", "hongkong", "portsaid", "japan", "colonial"].forEach((sk, i) => { policeman(STY.english, sk, P.x + 3.4, P.z - 2.4 + i * 1.2); const n = npcs[npcs.length - 1]; n.speed = 0; n.g.rotation.y = -Math.PI / 2; }); newsboy(STY.english, P.x + 2.6, P.z + 3.6); yaw = -Math.PI / 2; pitch = -0.1; },
    debugPorters() { const fams = ["straits", "egypt", "western", "japan"]; fams.forEach((f, i) => { const st = Object.assign({}, STY.english, { fam: f }); porter(st, [[P.x + 3.4, P.z - 2.4 + i * 1.6], [P.x + 3.4, P.z - 2.4 + i * 1.6 + 0.001]]); const n = npcs[npcs.length - 1]; n.speed = 0; child(st, [[P.x + 2.6, P.z - 1.6 + i * 1.6], [P.x + 2.6, P.z - 1.6 + i * 1.6 + 0.001]]); npcs[npcs.length - 1].speed = 0; }); yaw = -Math.PI / 2; pitch = -0.12; },
    buildOffice, officeKind: () => officeKind,
    quality: () => QUALITY, setQuality(q) { QUALITY = q; try { localStorage.setItem('bly-quality', q); } catch (e) { } if (renderer) { renderer.setPixelRatio(q === 'low' ? 1 : Math.min(2, window.devicePixelRatio || 1)); if (sun) { sun.shadow.mapSize.set(q === 'low' ? 1024 : 2048, q === 'low' ? 1024 : 2048); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } } } },
    debugCam(x, z, yw, pt, y) { P.x = x; P.z = z; yaw = yw; pitch = pt || 0; if (y != null) P.y = y; },
    get mode() { return mode; },
  };
})();
