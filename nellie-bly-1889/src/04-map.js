// ===== MAP: a chromolithograph globe-circler's chart =====
const LANDS = [
  { c: '#e9c9b8', p: [[-168, 66], [-162, 70], [-140, 70], [-125, 71], [-110, 73], [-95, 72], [-85, 70], [-80, 64], [-90, 60], [-94, 58], [-85, 55], [-80, 52], [-78, 58], [-70, 60], [-64, 60], [-60, 55], [-56, 52], [-60, 47], [-66, 45], [-70, 42], [-74, 40.5], [-76, 37], [-76, 35], [-81, 31], [-80, 26], [-82, 27], [-84, 30], [-90, 29], [-95, 29], [-97, 26], [-97, 21], [-94, 18], [-90, 21], [-87, 21], [-88, 16], [-84, 15], [-83, 10], [-79, 9], [-80, 7.5], [-83, 8], [-86, 12], [-92, 14], [-96, 16], [-105, 20], [-106, 23], [-110, 24], [-112, 29], [-114, 31], [-117, 32.5], [-120, 34.5], [-123, 38], [-124, 42], [-124, 47], [-123, 49], [-128, 51], [-131, 55], [-135, 58], [-140, 60], [-147, 61], [-152, 59], [-158, 56], [-162, 55], [-158, 58], [-162, 60], [-165, 62], [-165, 65]] },
  { c: '#e9c9b8', p: [[-73, 78], [-60, 82], [-30, 83], [-20, 80], [-20, 72], [-25, 68], [-35, 65], [-43, 60], [-50, 64], [-55, 70], [-60, 76]] },
  { c: '#d8dfae', p: [[-80, 9], [-75, 11], [-72, 12], [-63, 11], [-60, 8], [-52, 5], [-50, 0], [-44, -2], [-35, -6], [-35, -9], [-39, -15], [-40, -22], [-48, -26], [-53, -34], [-58, -38], [-62, -40], [-65, -45], [-68, -50], [-70, -53], [-74, -52], [-74, -46], [-73, -38], [-71, -30], [-71, -18], [-76, -14], [-81, -6], [-80, -1], [-78, 2], [-77, 7]] },
  { c: '#f0dca0', p: [[-9, 43], [-9, 37], [-6, 36], [-2, 37], [0, 39], [3, 42], [4, 43], [7, 43.5], [9, 44], [12, 42], [16, 38], [16, 40], [18.5, 40], [16, 42], [13, 44], [13, 45.5], [16, 43], [19, 42], [20, 40], [23, 37], [24, 40], [26, 41], [29, 41], [28, 44], [30, 46], [35, 45], [38, 47], [40, 43], [42, 41], [30, 50], [40, 55], [45, 60], [40, 66], [33, 69], [25, 71], [15, 68], [12, 65], [5, 62], [5, 58], [8, 58], [11, 59], [12, 56], [10, 55], [8, 54], [8, 57], [4, 52], [2, 51], [-2, 48], [-4, 48], [-1, 46], [-2, 43.5]] },
  { c: '#f0dca0', p: [[-5.5, 50], [1.4, 51.2], [1.8, 52.8], [0, 53.5], [-2, 55.5], [-2, 57.5], [-4, 58.6], [-6, 58], [-5, 55.3], [-3, 54.5], [-4.5, 53.3], [-5, 52], [-3, 51.4]] },
  { c: '#f0dca0', p: [[-6, 52], [-6, 54], [-7.5, 55.3], [-10, 54], [-10, 51.5], [-8, 51.5]] },
  { c: '#f0dca0', p: [[-24, 64], [-22, 66.5], [-14, 66], [-14, 64.5]] },
  { c: '#ecd3a0', p: [[-17, 21], [-13, 27], [-10, 30], [-6, 35.8], [0, 35.8], [10, 37], [11, 33], [20, 31], [25, 32], [32, 31.5], [34, 28], [37, 22], [39, 16], [43, 12], [51, 12], [48, 8], [42, -1], [40, -10], [40, -15], [35, -20], [35, -25], [32, -29], [28, -33], [20, -35], [18, -32], [15, -27], [12, -17], [13, -12], [9, -1], [9, 4], [6, 4.5], [0, 5.5], [-8, 4.5], [-13, 8], [-17, 14]] },
  { c: '#ecd3a0', p: [[44, -25], [47, -25], [50, -15], [49, -12], [44, -16]] },
  { c: '#d6c9de', p: [[34, 28], [35, 31.5], [36, 34], [44, 30], [48, 29.5], [51, 26], [56, 26], [58, 23], [59, 22], [55, 17], [52, 16], [45, 13], [43, 12.7], [40, 18], [37, 22]] },
  { c: '#d6c9de', p: [[26, 41], [36, 36], [36, 34], [44, 30], [48, 30], [50, 30], [57, 26], [62, 25], [67, 24], [70, 21], [73, 16], [76, 9], [78, 8], [80, 13], [80, 16], [87, 21], [90, 22], [92, 22], [94, 17], [97, 16], [98, 9], [100, 6], [103, 1.3], [104, 2], [103, 5], [101, 7], [100, 13], [102, 12], [105, 9], [109, 12], [108, 16], [107, 20], [110, 21], [114, 22], [117, 23], [120, 26], [122, 30], [121, 32], [120, 35], [122, 37], [119, 38], [121, 40.5], [124, 40], [126, 37], [127, 35], [129, 35], [129, 38], [128, 40], [130, 42], [135, 44], [140, 48], [141, 53], [137, 54], [135, 57], [143, 59], [155, 60], [156, 57], [160, 61], [163, 64], [171, 64], [178, 65], [180, 67], [180, 70], [160, 70], [145, 72], [130, 72], [113, 74], [100, 77], [90, 76], [80, 73], [70, 73], [67, 69], [60, 69], [55, 68], [45, 68], [40, 66], [45, 60], [40, 55], [30, 50], [42, 41], [40, 43], [38, 47], [35, 45], [30, 46], [28, 44], [29, 41]] },
  { c: '#c8dcc4', p: [[130, 31], [131.5, 33.5], [133, 34], [135, 33.5], [136, 34.5], [139, 35], [140, 35.6], [141, 38], [142, 40], [141.5, 41.5], [140, 40.5], [140, 38], [139, 37.5], [137, 37], [136, 36], [133, 35.5], [131, 34.5], [130, 33.5]] },
  { c: '#c8dcc4', p: [[140, 42], [141, 45.5], [145, 44], [143, 42]] },
  { c: '#d6c9de', p: [[79.8, 6], [80.2, 9.8], [81.8, 7.5], [81.2, 6.1]] },
  { c: '#c8dcc4', p: [[95, 5.5], [98, 4], [104, -2], [106, -6], [102, -4], [96, 2]] },
  { c: '#c8dcc4', p: [[109, 1], [111, 2], [115, 5], [119, 6], [118, 1], [116, -4], [111, -3], [109, -1]] },
  { c: '#c8dcc4', p: [[105.5, -6], [114, -7], [114, -8.5], [106, -7]] },
  { c: '#c8dcc4', p: [[120, 18], [122, 18], [124, 13], [126, 8], [125, 6], [122, 7], [120, 14]] },
  { c: '#c8dcc4', p: [[131, -1], [141, -2.5], [150, -10], [143, -9], [138, -8], [132, -4]] },
  { c: '#f2d2b4', p: [[114, -22], [122, -18], [130, -12], [137, -12], [136, -15], [141, -17], [142, -11], [146, -19], [153, -25], [153, -29], [150, -37], [141, -38], [138, -35], [135, -35], [131, -31.5], [124, -34], [116, -35], [115, -32]] },
  { c: '#f2d2b4', p: [[172, -34], [178, -38], [174, -41.5], [167, -46], [171, -44], [174, -39]] },
  { c: '#e9c9b8', p: [[-85, 22], [-80, 23], [-74, 20], [-78, 20]] },
];
const OCEAN_LABELS = [['NORTH  ATLANTIC  OCEAN', -42, 33], ['NORTH  PACIFIC  OCEAN', -155, 28], ['INDIAN  OCEAN', 75, -15], ['SOUTH  ATLANTIC', -20, -25], ['MEDITERRANEAN', 18, 35.5], ['ARABIAN  SEA', 63, 13], ['CHINA  SEA', 113, 13]];
const LON0 = -170, LAT_T = 72, LAT_B = -46;
function proj(lon, lat, W, Hh) { const x = (((lon - LON0) % 360 + 360) % 360) / 360 * W; const y = (LAT_T - lat) / (LAT_T - LAT_B) * Hh; return [x, y]; }

function drawMap(cv, opt = {}) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const W = cv.clientWidth, Hh = cv.clientHeight; if (!W || !Hh) return;
  if (cv.width !== Math.round(W * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(Hh * dpr); }
  const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
  // ocean
  const og = g.createLinearGradient(0, 0, 0, Hh); og.addColorStop(0, '#b9cfc6'); og.addColorStop(1, '#a6c1b8');
  g.fillStyle = og; g.fillRect(0, 0, W, Hh);
  // engraved horizontal hatching
  g.strokeStyle = 'rgba(40,70,70,0.07)'; g.lineWidth = 1; for (let y = 0; y < Hh; y += 3) { g.beginPath(); g.moveTo(0, y + 0.5); g.lineTo(W, y + 0.5); g.stroke(); }
  // graticule
  g.strokeStyle = 'rgba(60,50,40,0.22)'; g.lineWidth = 0.6; g.setLineDash([2, 3]);
  for (let lon = -180; lon < 180; lon += 30) { const [x] = proj(lon, 0, W, Hh); g.beginPath(); g.moveTo(x, 0); g.lineTo(x, Hh); g.stroke(); }
  for (let lat = -30; lat <= 60; lat += 30) { const [, y] = proj(0, lat, W, Hh); g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
  g.setLineDash([]);
  const [, eqy] = proj(0, 0, W, Hh); g.strokeStyle = 'rgba(140,40,30,0.35)'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, eqy); g.lineTo(W, eqy); g.stroke();
  // lands: water-lining then fill
  const path = (poly) => { g.beginPath(); poly.forEach(([lo, la], i) => { const [x, y] = proj(lo, la, W, Hh); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.closePath(); };
  for (let k = 4; k >= 1; k--) { g.strokeStyle = `rgba(50,90,95,${0.05 + 0.03 * (5 - k)})`; g.lineWidth = k * 3.2; LANDS.forEach(L => { path(L.p); g.stroke(); }); }
  LANDS.forEach(L => { path(L.p); g.fillStyle = L.c; g.fill(); });
  g.strokeStyle = '#5a4630'; g.lineWidth = 0.9; LANDS.forEach(L => { path(L.p); g.stroke(); });
  // ocean labels
  g.fillStyle = 'rgba(40,60,70,0.55)'; g.font = `italic ${Math.max(9, W / 110)}px "IM Fell English", Georgia, serif`; g.textAlign = 'center';
  OCEAN_LABELS.forEach(([t, lo, la]) => { const [x, y] = proj(lo, la, W, Hh); g.fillText(t, x, y); });
  // all routes, faint
  const seg = (a, b, style) => {
    let [x1, y1] = proj(a.lon, a.lat, W, Hh), [x2, y2] = proj(b.lon, b.lat, W, Hh);
    g.strokeStyle = style.c; g.lineWidth = style.w; g.setLineDash(style.d || []);
    const line = (ax, ay, bx, by) => { g.beginPath(); g.moveTo(ax, ay); const mx = (ax + bx) / 2, my = (ay + by) / 2 - Math.min(30, Math.abs(bx - ax) * 0.08); g.quadraticCurveTo(mx, my, bx, by); g.stroke(); };
    if (Math.abs(x2 - x1) > W / 2) { if (x1 > x2) { line(x1, y1, x2 + W, y2); line(x1 - W, y1, x2, y2); } else { line(x1, y1, x2 - W, y2); line(x1 + W, y1, x2, y2); } }
    else line(x1, y1, x2, y2);
    g.setLineDash([]);
  };
  const seen = new Set();
  LEGS.forEach(l => { if (!(l.dir === S.dir || l.dir === 'any')) return; const k = [l.from, l.to].sort().join('-'); if (seen.has(k)) return; seen.add(k); seg(NODES[l.from], NODES[l.to], { c: l.hist ? 'rgba(90,40,30,0.45)' : 'rgba(60,50,40,0.28)', w: l.hist ? 1.2 : 0.9, d: l.mode === 'rail' ? [1, 3] : [5, 4] }); });
  // taken route
  S.legsTaken.forEach(t => seg(NODES[t.from], NODES[t.to], { c: '#b0201a', w: 2.6 }));
  // ports
  const nodesShown = new Set(); LEGS.forEach(l => { if (l.dir === S.dir || l.dir === 'any') { nodesShown.add(l.from); nodesShown.add(l.to); } });
  g.textAlign = 'left';
  nodesShown.forEach(id => {
    const n = NODES[id], [x, y] = proj(n.lon, n.lat, W, Hh); const here = id === S.node && !S.trip;
    g.beginPath(); g.arc(x, y, here ? 4.5 : 2.8, 0, 7); g.fillStyle = S.visited[id] ? '#b0201a' : '#fdf6e3'; g.fill(); g.lineWidth = 1; g.strokeStyle = '#3b2a1a'; g.stroke();
    if (W > 520) { g.font = `${here ? 'bold ' : ''}${Math.max(9, W / 125)}px "Old Standard TT", Georgia, serif`; g.fillStyle = '#2b1d10'; const lx = id === 'calais' || id === 'boulogne' || id === 'havre' || id === 'paris' || id === 'amiens' ? (W > 900 ? x + 5 : null) : x + 5; if (lx !== null && !(['boulogne', 'amiens', 'havre', 'liverpool', 'queenstown', 'suez'].includes(id) && W < 1100) && !(id === 'giza' && !here)) g.fillText(n.name, lx, y - 4); }
  });
  // pass 98: the night side of the world shaded on the chart, with the terminator moving as the clock runs
  { const d = new Date(S.clock), doy = (Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - Date.UTC(d.getUTCFullYear(), 0, 0)) / 864e5, decl = -23.44 * Math.cos(2 * Math.PI * (doy + 10) / 365) * Math.PI / 180, subLon = 180 - ((d.getUTCHours() + d.getUTCMinutes() / 60) / 24) * 360;
    g.save(); g.beginPath(); const stepPx = 4; let first = true; for (let px = 0; px <= W; px += stepPx) { const lon = px / W * 360 + LON0, H2 = (lon - subLon) * Math.PI / 180; const lat = Math.atan(-Math.cos(H2) / Math.tan(decl)) * 180 / Math.PI; const y = (LAT_T - lat) / (LAT_T - LAT_B) * Hh; first ? g.moveTo(px, y) : g.lineTo(px, y); first = false; }
    const darkTop = decl < 0; g.lineTo(W, darkTop ? 0 : Hh); g.lineTo(0, darkTop ? 0 : Hh); g.closePath(); g.fillStyle = 'rgba(20,30,60,0.16)'; g.fill(); g.strokeStyle = 'rgba(20,30,60,0.25)'; g.lineWidth = 1; g.stroke(); g.restore();
    const [sx, sy] = proj(((subLon + 540) % 360) - 180, decl * 180 / Math.PI, W, Hh); g.save(); g.translate(sx, sy); g.fillStyle = 'rgba(230,170,40,0.85)'; g.beginPath(); g.arc(0, 0, 4, 0, 7); g.fill(); g.strokeStyle = 'rgba(200,140,30,0.8)'; g.lineWidth = 1; for (let k = 0; k < 8; k++) { g.rotate(Math.PI / 4); g.beginPath(); g.moveTo(6, 0); g.lineTo(9, 0); g.stroke(); } g.restore(); }
  // rival
  if (S.revealed) {
    const r = rivalAt(S.clock), [x, y] = proj(r.lon, r.lat, W, Hh);
    g.save(); g.translate(x, y); g.fillStyle = 'rgba(30,60,140,0.9)'; g.beginPath(); g.moveTo(0, -7); g.lineTo(5, 4); g.lineTo(-5, 4); g.closePath(); g.fill(); g.restore();
    g.font = `italic ${Math.max(9, W / 120)}px "Old Standard TT", Georgia, serif`; g.fillStyle = '#1e3c8c'; g.fillText(rivalName().split(' ').pop(), x + 7, y + 10);
  }
  // player
  let pl = NODES[S.node];
  if (S.trip) { const f = Math.max(0, Math.min(1, (S.clock - S.trip.dep) / (S.trip.arrive - S.trip.dep))); const a = NODES[S.trip.from], b = NODES[S.trip.to]; let dl = b.lon - a.lon; if (dl > 180) dl -= 360; if (dl < -180) dl += 360; pl = { lat: a.lat + (b.lat - a.lat) * f, lon: a.lon + dl * f }; }
  if (S.trip) { const a = NODES[S.trip.from]; let dl = pl.lon - a.lon; if (dl > 180) dl -= 360; if (dl < -180) dl += 360; const [x, y] = proj(pl.lon, pl.lat, W, Hh); g.save(); g.strokeStyle = 'rgba(176,32,26,0.55)'; g.lineWidth = 2; g.setLineDash([3, 3]); g.beginPath(); for (let k = 0; k <= 12; k++) { const f = k / 12; const [qx, qy] = proj(a.lon + dl * f, a.lat + (pl.lat - a.lat) * f, W, Hh); if (Math.abs(qx - x) > W / 2) continue; k ? g.lineTo(qx, qy) : g.moveTo(qx, qy); } g.stroke(); g.restore(); const pulse = 7 + (performance.now() / 120 % 8); g.beginPath(); g.arc(x, y, pulse, 0, 7); g.strokeStyle = `rgba(176,32,26,${0.5 - (pulse - 7) / 16})`; g.lineWidth = 1.2; g.stroke(); } // pass 98: the track so far on this leg, and a pulse ring on the moving ship
  { const [x, y] = proj(pl.lon, pl.lat, W, Hh); g.beginPath(); g.arc(x, y, 7, 0, 7); g.fillStyle = 'rgba(176,32,26,0.25)'; g.fill(); g.beginPath(); g.arc(x, y, 3.5, 0, 7); g.fillStyle = '#b0201a'; g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 1.2; g.stroke(); }
  // cartouche
  if (W > 420) {
    const cw = Math.min(250, W * 0.3), ch = 46, cx = 10, cy = Hh - ch - 10;
    g.fillStyle = 'rgba(253,246,227,0.92)'; g.strokeStyle = '#5a4630'; g.lineWidth = 1; g.fillRect(cx, cy, cw, ch); g.strokeRect(cx + 3, cy + 3, cw - 6, ch - 6);
    g.fillStyle = '#2b1d10'; g.textAlign = 'center'; g.font = `bold ${Math.min(14, cw / 17)}px "Old Standard TT", Georgia, serif`; g.fillText('THE GLOBE CIRCLER\'S CHART', cx + cw / 2, cy + 20);
    g.font = `italic ${Math.min(11, cw / 22)}px "IM Fell English", Georgia, serif`; g.fillText(S.mode === 'bisland' ? 'Westward for the Cosmopolitan, 1889-90' : 'Eastward for the New York World, 1889-90', cx + cw / 2, cy + 36);
  }
  // compass rose
  { const rx = W - 34, ry = 34, r = 18; g.save(); g.translate(rx, ry); g.strokeStyle = '#5a4630'; g.fillStyle = '#5a4630'; g.lineWidth = 0.8; g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); for (let i = 0; i < 4; i++) { g.rotate(Math.PI / 2); g.beginPath(); g.moveTo(0, -r - 4); g.lineTo(3, 0); g.lineTo(-3, 0); g.closePath(); g.fill(); } g.restore(); g.font = 'bold 9px Georgia'; g.textAlign = 'center'; g.fillText('N', rx, ry - r - 6); }
}
