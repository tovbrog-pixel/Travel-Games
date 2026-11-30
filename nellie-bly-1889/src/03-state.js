// ===== STATE, CLOCK, MONEY =====
const H = 3600e3;
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function hashStr(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function seeded(key) { return mulberry32(hashStr(key + '|' + S.seed))(); }
let rng = mulberry32(12345);
const rand = () => rng();

// local ISO (port time) -> UTC ms
function localToUTC(iso, tz) {
  const [d, t] = iso.split('T'); const [y, m, dd] = d.split('-').map(Number); const [hh, mm] = (t || '00:00').split(':').map(Number);
  return Date.UTC(y, m - 1, dd, hh, mm) - tz * H;
}
function localParts(utc, tz) { const d = new Date(utc + tz * H); return { y: d.getUTCFullYear(), m: d.getUTCMonth(), d: d.getUTCDate(), h: d.getUTCHours(), mi: d.getUTCMinutes(), dow: d.getUTCDay() }; }
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
function fmtTime(utc, tz) { const p = localParts(utc, tz); const ap = p.h < 12 ? 'a.m.' : 'p.m.'; const h12 = ((p.h + 11) % 12) + 1; return `${h12}:${String(p.mi).padStart(2, '0')} ${ap}`; }
function fmtDate(utc, tz) { const p = localParts(utc, tz); return `${DAYS[p.dow]} ${MONTHS[p.m]} ${p.d}`; }
function fmtDateTime(utc, tz) { return fmtDate(utc, tz) + ', ' + fmtTime(utc, tz); }
function fmtDur(ms) { const tot = Math.max(0, Math.round(ms / 60000)); const d = Math.floor(tot / 1440), h = Math.floor((tot % 1440) / 60), m = tot % 60; return d ? `${d}d ${h}h` : (h ? `${h}h ${m}m` : `${m}m`); }
function fmtElapsed(ms) { const tot = Math.max(0, Math.round(ms / 60000)); const d = Math.floor(tot / 1440), h = Math.floor((tot % 1440) / 60), m = tot % 60; return `${d} days, ${h} hours, ${m} minutes`; }
function fmtGBP(x) { const neg = x < 0; x = Math.abs(x); const l = Math.floor(x + 1e-9); let s = Math.round((x - l) * 20 * 12); let sh = Math.floor(s / 12), d = s % 12; if (sh >= 20) { sh -= 20; } return (neg ? '-' : '') + `£${l} ${sh}s ${d}d`; }
function fmtLocal(gbp, cur) { const c = CURRENCY[cur]; if (cur === 'gbp') return fmtGBP(gbp); const v = gbp * c.perGBP; return c.sym + (v < 10 ? v.toFixed(2) : Math.round(v)); }

const START_UTC = localToUTC('1889-11-14T09:40', -5);
const START_WEST = localToUTC('1889-11-14T18:00', -5);
const READERS_GUESS_MS = (75 * 24 + 10) * H; // design: median reader guess, 75d 10h

const MODES = {
  mail: { name: 'Mail Route', dir: 'east', pledgeDays: 75, desc: 'Bly\'s route with the alternatives priced and shown. Reliable information and hints.', hints: true, rumors: 0.9 },
  globe: { name: 'Globe Circler', dir: 'east', pledgeDays: 75, desc: 'All branch points open. Agents and rumors can be wrong. You set your own pledge.', hints: false, rumors: 0.6, setPledge: true },
  bisland: { name: 'Bisland Westbound', dir: 'west', pledgeDays: 72, desc: 'Race west for Cosmopolitan. Bly is already on her way east. Beat 72 days.', hints: false, rumors: 0.6 },
  tour: { name: 'Grand Tour', dir: 'east', pledgeDays: 0, desc: 'No deadline. Take the side trips and gather stories; you are scored on what you file.', hints: true, rumors: 0.9 },
};

let S = null;
function newState(mode, pledgeDays, seed) {
  const m = MODES[mode];
  const west = m.dir === 'west';
  return {
    v: 3, mode, dir: m.dir, seed: seed || Math.floor(Math.random() * 1e9), pledgeDays: pledgeDays || m.pledgeDays,
    start: west ? START_WEST : START_UTC, clock: (west ? START_WEST : START_UTC) - 1.5 * H,
    node: 'newyork', prevNode: null, bag: BLY_BAG.slice(), extra: [],
    cashGBP: 200, cashUSD: 150, credit: 170, read: 50, pledge: 100, health: 100,
    stories: [], filed: 0, mailQueue: [], ticket: null, lastArrival: null, visited: { newyork: true },
    eventsSeen: {}, flags: {}, log: [], revealed: west, legsTaken: [], circled: false, photos: 0, done: false, frontPages: [],
  };
}
function hasItem(id) { return S && (S.bag.includes(id) || S.extra.includes(id)); }
function node() { return NODES[S.node]; }
function localNow() { return fmtDateTime(S.clock, node().tz); }
function elapsed() { return S.clock - S.start; }
function save() { try { localStorage.setItem('bly1889', JSON.stringify(S)); } catch (e) { } }
function loadSave() { try { const j = localStorage.getItem('bly1889'); if (!j) return null; const o = JSON.parse(j); return o && o.v === 3 ? o : null; } catch (e) { return null; } }
function clearSave() { try { localStorage.removeItem('bly1889'); } catch (e) { } }
function logEv(t) { S.log.push({ t: S.clock, node: S.node, text: t }); if (S.log.length > 200) S.log.shift(); }

// ----- Departures -----
function legsFrom(nid) {
  return LEGS.filter(l => l.from === nid && (l.dir === S.dir || l.dir === 'any'));
}
function jitterH(key) { return S.mode === 'mail' ? 0 : (seeded(key) - 0.5) * 3; } // small shifts, +/-1.5h
function departures(leg, fromUTC, horizonH) {
  const tz = NODES[leg.from].tz, out = [], to = fromUTC + horizonH * H, sc = leg.sched;
  // joining legs stay off the board while the player's own ship of that line is still in port
  if (leg.join && S.lastArrival && S.lastArrival.node === leg.from && S.lastArrival.ship === leg.ship && fromUTC - S.lastArrival.utc < 72 * H) return out;
  const push = (u, tag) => { if (u >= fromUTC - 60000 && u <= to) out.push({ utc: u, leg: leg.id, tag }); };
  if (sc.fixed) sc.fixed.forEach((iso, i) => push(localToUTC(iso, tz) + (i ? jitterH(leg.id + i) : jitterH(leg.id + 'f')) * H, 'scheduled'));
  if (sc.every) { let u = localToUTC(sc.every.start, tz); while (u < fromUTC - 60000) u += sc.every.days * 24 * H; let k = 0; while (u <= to && k < 20) { push(u + jitterH(leg.id + 'e' + k) * H, 'scheduled'); u += sc.every.days * 24 * H; k++; } }
  if (sc.daily) { const p = localParts(fromUTC, tz); const day0 = Date.UTC(p.y, p.m, p.d) - tz * H; for (let d = 0; d <= Math.ceil(horizonH / 24) + 1; d++) sc.daily.forEach(h => push(day0 + d * 24 * H + h * H, 'daily')); }
  if (sc.weekly) { const p = localParts(fromUTC, tz); const day0 = Date.UTC(p.y, p.m, p.d) - tz * H; for (let d = 0; d <= Math.ceil(horizonH / 24) + 7; d++) { const pp = localParts(day0 + d * 24 * H + 12 * H, tz); if (pp.dow === sc.weekly.dow) push(day0 + d * 24 * H + sc.weekly.h * H, 'weekly'); } }
  if (sc.connect && S.lastArrival && S.lastArrival.node === leg.from && S.lastArrival.ship === sc.connect.ship) {
    const st = sc.connect.stop; const r = seeded('stop' + leg.id + S.lastArrival.utc);
    push(S.lastArrival.utc + (st[0] + (st[1] - st[0]) * r) * H, 'your ship');
  }
  if (sc.demand) push(fromUTC + sc.demand.lead * H, 'on demand');
  // Holding for the player: Havre ship waits if confirmed by telegraph
  if (leg.id === 'w_champagne' && S.flags.havrewaits) out.forEach(o => { if (o.utc < fromUTC + 3 * H) o.utc = fromUTC + 3 * H; o.tag = 'holding for you'; });
  out.sort((a, b) => a.utc - b.utc);
  // de-duplicate within 20 minutes
  return out.filter((o, i) => i === 0 || o.utc - out[i - 1].utc > 20 * 60000);
}
function allDepartures() {
  const list = [];
  legsFrom(S.node).forEach(leg => departures(leg, S.clock, leg.sched.weekly ? 24 * 9 : 24 * 15).slice(0, 2).forEach(d => list.push(d)));
  list.sort((a, b) => a.utc - b.utc);
  return list;
}
function legById(id) { return LEGS.find(l => l.id === id); }
function tri(min, mode, max, r) { const c = (mode - min) / (max - min); return r < c ? min + Math.sqrt(r * (max - min) * (mode - min)) : max - Math.sqrt((1 - r) * (max - min) * (max - mode)); }
function sampleDur(leg, dep) { const r = seeded('dur' + leg.id + dep); return tri(leg.dur[0], leg.dur[1], leg.dur[2], r); }
function legFare(leg) {
  if (leg.charter) return S.mode === 'globe' || S.mode === 'bisland' ? leg.cashGlobe || 0 : 0;
  if (S.ticket && leg.ship && S.ticket.ship === leg.ship) return 0;
  return leg.fare;
}

// ----- Money -----
function cashTotalGBP() { return S.cashGBP + S.cashUSD / GBP_USD * usdFactor(); }
function usdFactor() { const r = node().region; return (r === 'india') ? 0.4 : (r === 'straits' || r === 'china' || r === 'japan') ? 0.75 : 1; }
function canPay(gbp, isFare) { return (isFare ? S.credit : 0) + S.cashGBP + S.cashUSD / GBP_USD * usdFactor() >= gbp - 1e-6; }
function pay(gbp, isFare) {
  let left = gbp; const notes = [];
  if (isFare && S.credit > 0) { const c = Math.min(S.credit, left); S.credit -= c; left -= c; if (c > 0) notes.push(`${fmtGBP(c)} from ${S.mode === 'bisland' ? 'the Cosmopolitan' : 'the World'}'s letter of credit`); }
  if (left > 0 && S.cashGBP > 0) { const c = Math.min(S.cashGBP, left); S.cashGBP -= c; left -= c; notes.push(`${fmtGBP(c)} in English gold and notes`); }
  if (left > 0 && S.cashUSD > 0) { const f = usdFactor(); const needUSD = left * GBP_USD / f; const c = Math.min(S.cashUSD, needUSD); S.cashUSD -= c; left -= c * f / GBP_USD; notes.push(`$${c.toFixed(2)} in American money` + (f < 1 ? ` (taken at ${Math.round((1 - f) * 100)}% discount)` : '')); }
  return { ok: left <= 1e-6, notes };
}

// ----- Effects -----
function applyFx(fx) {
  const out = [];
  if (!fx) return out;
  if (fx.hours) { if (S.trip) { S.trip.arrive += fx.hours * H; out.push((fx.hours > 0 ? 'Delay ' : 'Time gained ') + fmtDur(Math.abs(fx.hours) * H)); } else { S.clock += Math.max(0, fx.hours) * H; out.push('Lost ' + fmtDur(fx.hours * H)); } }
  if (fx.gbp) { if (fx.gbp < 0) pay(-fx.gbp, false); else S.cashGBP += fx.gbp; out.push((fx.gbp < 0 ? 'Spent ' : 'Gained ') + fmtGBP(Math.abs(fx.gbp))); }
  if (fx.read) { S.read = Math.max(0, Math.min(100, S.read + fx.read)); out.push(`Readership ${fx.read > 0 ? '+' : ''}${fx.read}`); }
  if (fx.pledge) { S.pledge = Math.max(0, Math.min(100, S.pledge + fx.pledge)); out.push(`Pledge ${fx.pledge > 0 ? '+' : ''}${fx.pledge}`); }
  if (fx.health) { let h = fx.health; if (h < 0 && hasItem('remedy') && S.trip && S.trip.mode === 'ship') h = Math.round(h * 0.6); if (h < 0 && hasItem('slippers')) h = Math.round(h * 0.9); S.health = Math.max(5, Math.min(100, S.health + h)); out.push(`Strength ${h > 0 ? '+' : ''}${h}`); }
  if (fx.story) { addStory(fx.story[0], fx.story[1]); out.push(`Story gathered: "${fx.story[0]}"`); }
  if (fx.item) { const id = fx.item.slice(1); if (fx.item[0] === '+') { if (!S.extra.includes(id)) S.extra.push(id); } else { S.bag = S.bag.filter(x => x !== id); S.extra = S.extra.filter(x => x !== id); } }
  if (fx.flag) S.flags[fx.flag] = true;
  if (fx.divert && S.trip) { S.trip.to = fx.divert; out.push('Changed course for ' + NODES[fx.divert].name); }
  return out;
}
function addStory(t, q) { if (S.stories.find(x => x.t === t)) return; const bonus = hasItem('notebooks') ? 1 : 0; S.stories.push({ t, q: Math.min(4, q + bonus), filed: false, where: S.node, when: S.clock }); }

// ----- Rival ghost -----
function rivalPath() { return S.mode === 'bisland' ? BLY_PATH : BISLAND_PATH; }
function rivalName() { return S.mode === 'bisland' ? 'Nellie Bly' : 'Elizabeth Bisland'; }
function rivalAt(utc) {
  const P = rivalPath().map(([n, iso]) => ({ n, u: localToUTC(iso, NODES[n].tz) }));
  if (utc <= P[0].u) return { lat: NODES[P[0].n].lat, lon: NODES[P[0].n].lon, at: P[0].n, frac: 0, done: false };
  for (let i = 0; i < P.length - 1; i++) {
    if (utc >= P[i].u && utc < P[i + 1].u) {
      const a = NODES[P[i].n], b = NODES[P[i + 1].n], f = (utc - P[i].u) / (P[i + 1].u - P[i].u);
      let dl = b.lon - a.lon; if (dl > 180) dl -= 360; if (dl < -180) dl += 360;
      return { lat: a.lat + (b.lat - a.lat) * f, lon: a.lon + dl * f, at: f < 0.05 ? P[i].n : (f > 0.95 ? P[i + 1].n : null), from: P[i].n, to: P[i + 1].n, frac: i / (P.length - 1), done: false };
    }
  }
  const L = P[P.length - 1]; return { lat: NODES[L.n].lat, lon: NODES[L.n].lon, at: L.n, done: true, finishUTC: L.u };
}
function rivalFinishUTC() { const P = rivalPath(); const L = P[P.length - 1]; return localToUTC(L[1], NODES[L[0]].tz); }
