// ===== GAME FLOW AND INTERFACE =====
const $ = (s) => document.querySelector(s);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const esc = (t) => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let DEBUG_SHIP = null, DEBUG_SNOW = null, DEBUG_RAIN = null, DEBUG_SPEED = 1; let view = 'title', paused = false, ff = null, hudTimer = 0, lightTimer = 0, timeScalePort = 60; // 1 real second = 60 game seconds in port

// ---------- views ----------
function setView(v) {
  view = v; document.body.dataset.view = v;
  $('#mapview').hidden = !(v === 'map' || v === 'chart');
  $('#view3d').hidden = !(v === 'port3d' || v === 'travel');
  $('#travelbar').hidden = !(v === 'travel' || v === 'chart');
  $('#portbar').hidden = v !== 'port3d';
  $('#hud').hidden = v === 'title' || v === 'pack' || v === 'end';
  if (v === 'map' || v === 'chart') { requestAnimationFrame(() => drawMap($('#mapcv'))); }
  if (v !== 'port3d' && v !== 'travel') W3.releaseLock();
  $('#prompt').hidden = true;
  updateHUD();
}

// ---------- HUD ----------
function curTZ() {
  if (shore) return NODES[shore.id].tz;
  if (!S.trip) return node().tz;
  return tripTZ(S.trip, S.clock);
}
function tripTZ(t, utc) {
  const a = NODES[t.from].tz, b = NODES[t.to].tz; let d = b - a; if (d > 12) d -= 24; if (d < -12) d += 24;
  const f = Math.max(0, Math.min(1, (utc - t.dep) / (t.arrive - t.dep))); let z = a + d * f; if (z > 12) z -= 24; if (z < -12) z += 24; return z;
}
function updateHUD() {
  if (!S) return;
  const tz = curTZ();
  $('#h-place').textContent = shore ? 'Ashore at ' + NODES[shore.id].name : S.trip ? (S.trip.mode === 'ship' ? 'At sea' : 'By rail') + ', for ' + NODES[S.trip.to].name : node().name;
  $('#h-time').textContent = fmtDateTime(S.clock, tz) + (S.trip ? ' (local)' : '');
  $('#h-elapsed').textContent = 'Day ' + (Math.floor(elapsed() / (24 * H)) + 1) + ' · ' + fmtDur(elapsed());
  $('#m-purse').textContent = fmtGBP(S.cashGBP) + ' + $' + S.cashUSD.toFixed(0);
  $('#m-credit').textContent = fmtGBP(S.credit);
  $('#m-read').style.width = S.read + '%'; $('#m-read-v').textContent = Math.round(S.read);
  $('#m-pledge').style.width = S.pledge + '%'; $('#m-pledge-v').textContent = Math.round(S.pledge);
  $('#m-health').style.width = S.health + '%'; $('#m-health-v').textContent = Math.round(S.health);
  const unf = S.stories.filter(s => !s.filed).length; $('#b-file').textContent = 'Telegraph' + (unf ? ` (${unf})` : '');
  const tk = $('#h-ticket');
  if (S.ticket && S.ticket.leg && !S.trip) { const L = legById(S.ticket.leg); const left = S.ticket.utc - S.clock; tk.hidden = false; tk.innerHTML = `<b>${esc(L.carrier)}</b> to ${esc(NODES[L.to].name)} · ${left > 0 ? 'sails in ' + fmtDur(left) : 'sailing now'}`; tk.classList.toggle('urgent', left < 1.5 * H); }
  else tk.hidden = true;
  if (shore) shoreBar(); else if (S.trip) updateTravelBar();
}
function updateTravelBar() {
  const t = S.trip, L = legById(t.leg); const f = Math.max(0, Math.min(1, (S.clock - t.dep) / (t.arrive - t.dep)));
  $('#tb-leg').innerHTML = `<b>${esc(L.carrier)}</b><span>${esc(NODES[t.from].name)} → ${esc(NODES[t.to].name)}</span>`;
  $('#tb-fill').style.width = (f * 100).toFixed(1) + '%';
  $('#tb-eta').textContent = 'Arrives ' + fmtDateTime(t.arrive, NODES[t.to].tz) + ' · ' + fmtDur(t.arrive - S.clock) + ' to go';
  $('#tb-ff').textContent = ff ? 'Stop' : (L.mode === 'ship' ? 'Steam ahead' : 'Run ahead');
  const rk = S.routine && S.routine[t.mode]; const rb = $('#tb-rt'); rb.hidden = !rk; if (rk) rb.textContent = 'Daily routine: ' + NOON_LABEL[rk] + ' ✕';
}

// ---------- modal ----------
function modal(html, opts = {}) {
  const m = $('#modal'); m.innerHTML = ''; const card = el('div', 'card ' + (opts.cls || ''), html); m.appendChild(card); m.hidden = false; paused = true; W3.releaseLock();
  const close = () => { m.hidden = true; m.innerHTML = ''; paused = false; if (opts.onClose) opts.onClose(); };
  card.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', close));
  const first = card.querySelector('button'); if (first) setTimeout(() => first.focus(), 30);
  return { card, close };
}
function choiceModal(title, text, choices, opts = {}) {
  const html = `<div class="kicker">${esc(opts.kicker || 'Dispatch')}</div><h2>${esc(title)}</h2><p>${esc(text)}</p>${opts.src ? `<p class="src">Source: ${esc(opts.src)}</p>` : ''}<div class="choices"></div><div class="result" hidden></div>`;
  const md = modal(html, { cls: opts.cls }); const box = md.card.querySelector('.choices');
  choices.forEach(c => { if (c.req && !c.req(S)) return; const b = el('button', 'choice', esc(c.label)); b.addEventListener('click', () => {
    let text = '', fx = c.fx;
    if (c.roll) { let p = c.roll.p; if (hasItem('rabbitfoot')) p += 0.1; const ok = rand() < p; text = ok ? c.roll.ok.text : c.roll.bad.text; fx = ok ? c.roll.ok.fx : c.roll.bad.fx; }
    if (c.run) { const r = c.run(); if (r) { text = r.text || text; fx = r.fx || fx; } }
    const res = applyFx(fx);
    box.hidden = true; const rd = md.card.querySelector('.result'); rd.hidden = false;
    rd.innerHTML = (text ? `<p>${esc(text)}</p>` : '') + (res.length ? `<ul class="fx">${res.map(r => `<li>${esc(r)}</li>`).join('')}</ul>` : '') + `<button class="primary" data-close>Continue</button>`;
    rd.querySelector('[data-close]').addEventListener('click', () => { md.close(); if (opts.after) opts.after(c); });
    rd.querySelector('button').focus(); updateHUD(); save();
  }); box.appendChild(b); });
  return md;
}
function toast(t) { const d = el('div', 'toast', esc(t)); $('#toasts').appendChild(d); setTimeout(() => d.classList.add('out'), 3200); setTimeout(() => d.remove(), 4000); }

// ---------- front pages ----------
function frontPage(headline, deck, body, opts = {}) {
  const tz = opts.tz != null ? opts.tz : -5;
  const html = `<div class="paper"><div class="mast"><span>${S.mode === 'bisland' ? 'COSMOPOLITAN' : 'THE WORLD.'}</span><small>NEW YORK, ${esc(fmtDate(S.clock, tz).toUpperCase())}, 18${String(localParts(S.clock, tz).y).slice(2)} · PRICE TWO CENTS</small></div>
    <h1>${esc(headline)}</h1><h3>${esc(deck)}</h3><div class="cols">${body.map(p => `<p>${esc(p)}</p>`).join('')}</div>${opts.extra || ''}<div class="pfoot"><button class="primary" data-close>${esc(opts.btn || 'Continue')}</button></div></div>`;
  S.frontPages.push({ t: S.clock, h: headline });
  return modal(html, { cls: 'fp', onClose: opts.onClose });
}

// ---------- title & packing ----------
function showTitle() {
  setView('title'); const sv = loadSave();
  const t = $('#title'); t.hidden = false;
  t.innerHTML = `<div class="tmast"><div class="rule"></div><div class="tw">THE WORLD.</div><div class="rule"></div><div class="tsub">EXTRA · NEW YORK, THURSDAY, NOVEMBER 14, 1889</div></div>
  <h1 class="ttl">Seventy-Two Days</h1><p class="tdeck">Nellie Bly races the clock, and a rival she has not heard of, around the globe. Timetables, fares and delays come from the records of 1889 wherever a record survives.</p>
  <div class="modes">${Object.entries(MODES).map(([k, m]) => `<button class="mode" data-mode="${k}"><b>${esc(m.name)}</b><span>${esc(m.desc)}</span></button>`).join('')}</div>
  <div class="pledgebox" hidden><label>Your pledge: <b id="pv">75</b> days</label><input id="pledge" type="range" min="60" max="90" value="75"><button class="primary" id="pgo">Pack your bag</button></div>
  ${sv ? `<div class="cont"><button class="primary" id="cont">Continue: ${esc(MODES[sv.mode].name)}, day ${Math.floor((sv.clock - sv.start) / (24 * H)) + 1}, ${esc(NODES[sv.node].name)}</button><button id="wipe">Discard save</button></div>` : ''}
  <p class="credit">A game by Tov Binyamin Brog · WASD or arrows to walk, mouse to look, E to act, M for the chart</p>`;
  t.querySelectorAll('.mode').forEach(b => b.addEventListener('click', () => {
    const k = b.dataset.mode; if (MODES[k].setPledge) { t.querySelector('.pledgebox').hidden = false; t.querySelector('#pgo').onclick = () => packScreen(k, +$('#pledge').value); $('#pledge').oninput = e => $('#pv').textContent = e.target.value; }
    else packScreen(k, MODES[k].pledgeDays);
  }));
  if (sv) { $('#cont').onclick = () => { S = sv; rng = mulberry32(S.seed ^ 77); t.hidden = true; resume(); }; $('#wipe').onclick = () => { clearSave(); showTitle(); }; }
}
function packScreen(mode, pledgeDays) {
  setView('pack'); const t = $('#title'); let bag = BLY_BAG.slice();
  const render = () => {
    const used = bag.reduce((a, k) => a + ITEMS[k].size, 0);
    t.innerHTML = `<h2 class="ph">Pack one hand-bag</h2><p class="tdeck">Bly carried a single bag, the dress she wore and an ulster. Her money hung in a chamois bag around her neck. The bag holds 12 spaces.</p>
    <div class="cells">${Array.from({ length: 12 }, (_, i) => `<i class="${i < used ? 'on' : ''}"></i>`).join('')}<span>${used} of 12</span></div>
    <div class="items">${Object.entries(ITEMS).filter(([k]) => !['monkey'].includes(k)).map(([k, it]) => `<label class="item ${bag.includes(k) ? 'in' : ''}"><input type="checkbox" data-k="${k}" ${bag.includes(k) ? 'checked' : ''}><b>${esc(it.name)}</b><em>${it.size} space${it.size > 1 ? 's' : ''}${it.bly ? ' · in Bly\'s bag' : ''}</em><span>${esc(it.desc)}</span></label>`).join('')}</div>
    <div class="packgo"><button id="blybag">Bly's own bag</button><button class="primary" id="go" ${used > 12 ? 'disabled' : ''}>${used > 12 ? 'Too full' : 'Sail from Hoboken'}</button></div>`;
    t.querySelectorAll('input[type=checkbox]').forEach(c => c.addEventListener('change', () => { const k = c.dataset.k; if (c.checked) bag.push(k); else bag = bag.filter(x => x !== k); render(); }));
    $('#blybag').onclick = () => { bag = BLY_BAG.slice(); render(); };
    $('#go').onclick = () => { S = newState(mode, pledgeDays); rng = mulberry32(S.seed ^ 77); S.bag = bag; t.hidden = true; openingPage(); };
  };
  render();
}
function openingPage() {
  const west = S.mode === 'bisland';
  setView('map');
  frontPage(west ? 'COSMOPOLITAN SENDS MISS BISLAND WEST' : 'AROUND THE WORLD IN SEVENTY-FIVE DAYS',
    west ? 'She leaves this evening by the fast mail for San Francisco, to beat the World\'s girl going the other way.' : 'Nellie Bly sails this morning on the Augusta Victoria to beat the record of Phileas Fogg.',
    west ? ['Miss Elizabeth Bisland of the Cosmopolitan was given only hours to prepare. She carries one trunk and a great deal of nerve.', 'Miss Bly of the World sailed eastward at 9:40 this morning. Readers may follow both women in these columns.', `Your pledge: ${S.pledgeDays} days. Beat Miss Bly to New York.`]
      : ['Miss Bly carries a single hand-bag and £200 in English gold and notes. The World\'s letter of credit will pay her fares.', `Readers are invited to guess her time to the second. The median guess so far is ${fmtElapsed(READERS_GUESS_MS)}.`, S.mode === 'tour' ? 'In this Grand Tour there is no deadline. Gather the best stories you can.' : `Her pledge: ${S.pledgeDays} days.`],
    { btn: 'To the sailing board', onClose: () => { const first = allDepartures().find(d => legById(d.leg).hist); if (first) { const L = legById(first.leg); const c0 = S.credit; pay(L.fare, true); S.ticket = { leg: L.id, utc: first.utc, ship: L.ship || null, paid: true, paidCredit: c0 - S.credit, paidCash: 0 }; toast('Your passage is booked on the ' + L.carrier.split(',')[0] + '.'); } arriveScreen(true); } });
}

// ---------- the sailing board ----------
function arriveScreen(first) { setView('map'); renderBoard(); save(); }
function renderBoard() {
  const b = $('#board'); const n = node(); const pf = PORT_FEATURES[S.node] || { venues: [] };
  if (S.node === 'hongkong' && !S.revealed && S.dir === 'east') { setTimeout(revealRival, 200); }
  const deps = allDepartures();
  let html = `<div class="bhead"><h2>${esc(n.name)}</h2><div class="bsub">${esc(n.sub || '')} · ${esc(localNow())}</div></div>`;
  if (S.ticket && S.ticket.leg) {
    const L = legById(S.ticket.leg); const left = S.ticket.utc - S.clock;
    html += `<div class="tkt"><div>Your passage</div><b>${esc(L.carrier)}</b> to ${esc(NODES[L.to].name)}<br>Departs ${esc(fmtDateTime(S.ticket.utc, n.tz))} · ${left > 0 ? 'in ' + fmtDur(left) : '<b>now</b>'}<div class="row"><button class="primary" id="aboard">${left > 15 * 60000 ? 'Wait and go aboard' : 'Go aboard'}</button><button id="cancel">Cancel booking</button></div></div>`;
  }
  html += `<h3>Departures</h3><div class="deps">`;
  if (!deps.length) html += `<p class="none">No departures in the next two weeks. Wait at the hotel, or reconsider your route.</p>`;
  deps.forEach((d, i) => {
    const L = legById(d.leg); const fare = legFare(L); const tz = NODES[L.to].tz;
    const etaLo = d.utc + L.dur[0] * H, etaHi = d.utc + L.dur[2] * H;
    const hint = MODES[S.mode].hints && L.hist ? '<span class="hist">Bly\'s route</span>' : '';
    const booked = S.ticket && S.ticket.leg === d.leg && Math.abs(S.ticket.utc - d.utc) < 60000;
    html += `<div class="dep ${booked ? 'booked' : ''}" data-i="${i}"><div class="when"><b>${esc(fmtTime(d.utc, n.tz))}</b><span>${esc(fmtDate(d.utc, n.tz))}</span><em>${esc(d.tag)}</em></div>
      <div class="what"><b>${esc(NODES[L.to].name)}</b> ${hint}<span>${esc(L.carrier)}</span><span class="eta">${L.mode === 'ship' ? 'Steams' : 'Runs'} ${fmtDur(L.dur[0] * H)} to ${fmtDur(L.dur[2] * H)} · arrives ${esc(fmtDate(etaLo, tz))}${fmtDate(etaLo, tz) !== fmtDate(etaHi, tz) ? ' to ' + esc(fmtDate(etaHi, tz)) : ''}</span>
      ${L.risks.length ? `<span class="risks">${L.risks.map(r => `<i>${esc(r)}</i>`).join('')}</span>` : ''}<span class="src" title="${esc(L.src)}">Source: ${esc(L.src)}</span></div>
      <div class="price">${L.charter ? `<b>Charter</b><span>Pledge −${L.charter}${fare ? ', ' + fmtGBP(fare) : ''}</span>` : fare ? `<b>${fmtGBP(fare)}</b><span>${n.cur !== 'gbp' ? esc(fmtLocal(fare, n.cur)) : 'first class'}</span>` : `<b>Through</b><span>ticket held</span>`}
      ${booked ? '<em>Booked</em>' : `<button class="book" data-i="${i}">Book</button>`}</div></div>`;
  });
  html += `</div><h3>In port</h3><div class="acts">
    <button id="walk" class="primary">Walk the ${S.node === 'giza' ? 'plateau' : n.style === 'american' || STREET_TOWNS.includes(S.node) ? 'streets' : 'port'} (3D)</button>
    <button id="tele">Telegraph office</button><button id="rest">Rest at the hotel (6h)</button><button id="wait1">Wait an hour</button>
    ${pf.excursion ? `<button id="exc">${esc(pf.excursion.name)} (${pf.excursion.hours}h)</button>` : ''}
    ${S.node === 'amiens' && !S.flags.verne ? '<button id="verne" class="primary">Call on M. Verne</button>' : ''}
    ${MARKET[S.node] ? '<button id="mkt">Market</button>' : ''}
    ${S.cashUSD > 1 && n.region !== 'india' ? '<button id="chg">Money changer</button>' : ''}
    <button id="funds">Cable the World for funds</button></div>
    <div class="rivalnote">${S.revealed ? rivalLine() : ''}</div>`;
  b.innerHTML = html;
  b.querySelectorAll('.book').forEach(bt => bt.addEventListener('click', () => book(deps[+bt.dataset.i])));
  const on = (id, f) => { const e = b.querySelector('#' + id); if (e) e.onclick = f; };
  on('aboard', goAboard); on('cancel', () => { if (S.ticket && S.ticket.paid) { S.credit += S.ticket.paidCredit || 0; S.cashGBP += S.ticket.paidCash || 0; } S.ticket = S.ticket && S.ticket.ship ? { ship: S.ticket.ship } : null; renderBoard(); updateHUD(); });
  on('walk', enterPort3D); on('tele', telegraphOffice); on('rest', () => rest(6)); on('wait1', () => passTime(1)); on('exc', excursion); on('verne', verneVisit); on('mkt', market); on('chg', moneyChanger); on('funds', cableFunds);
  updateHUD(); drawMap($('#mapcv'));
}
function rivalLine() {
  const r = rivalAt(S.clock); const nm = rivalName();
  if (r.done) return `<b>${esc(nm)}</b> has reached New York.`;
  if (r.at) return `<b>${esc(nm)}</b> is reported at ${esc(NODES[r.at].name)}.`;
  return `<b>${esc(nm)}</b> is between ${esc(NODES[r.from].name)} and ${esc(NODES[r.to].name)}.`;
}
function book(d) {
  const L = legById(d.leg); const fare = legFare(L);
  if (L.advance && d.utc - S.clock < L.advance * H && S.mode !== 'mail' && !S.flags['adv' + d.utc]) {
    const p = 0.45 + (hasItem('letters') ? 0.3 : 0) + (S.read - 50) / 120;
    choiceModal('Tickets 24 hours ahead', 'The mail train sells its few berths a day in advance, and this one leaves sooner than that. The agent can wire for a cancellation.', [
      { label: 'Ask him to wire (2s)', run: () => { pay(0.1, false); const ok = rand() < p; S.flags['adv' + d.utc] = ok; return { text: ok ? 'A berth comes free. You may book it.' : 'No berths. The next mail runs in a week.' }; } },
      { label: 'Leave it', fx: {} }], { kicker: 'Booking office', src: 'Bly, ch. V', after: () => renderBoard() });
    return;
  }
  if (!canPay(fare, true)) { modal(`<h2>Not enough money</h2><p>The fare is ${fmtGBP(fare)}. You hold ${fmtGBP(S.cashGBP)}, $${S.cashUSD.toFixed(2)} and ${fmtGBP(S.credit)} of credit. Cable the World for funds.</p><button class="primary" data-close>Close</button>`); return; }
  if (S.ticket && S.ticket.leg && S.ticket.paid) { S.credit += S.ticket.paidCredit || 0; S.cashGBP += S.ticket.paidCash || 0; }
  const c0 = S.credit, g0 = S.cashGBP; const r = pay(fare, true);
  S.ticket = { leg: L.id, utc: d.utc, ship: L.ship || null, paid: fare > 0, paidCredit: c0 - S.credit, paidCash: g0 - S.cashGBP };
  if (L.charter) { applyFx({ pledge: -L.charter }); toast('A chartered special. Rival papers will notice.'); }
  logEv(`Booked ${L.carrier} to ${NODES[L.to].name}`);
  if (r.notes.length) toast('Paid ' + r.notes.join(', '));
  renderBoard(); save();
}
function passTime(h) { S.clock += h * H; checkTicketMissed(); renderBoard(); }
function rest(h) { S.clock += h * H; S.health = Math.min(100, S.health + (hasItem('gown') ? 32 : 24)); pay(0.25, false); checkTicketMissed(); toast(`Rested ${h} hours.`); renderBoard(); }
function checkTicketMissed() {
  if (S.ticket && S.ticket.leg && S.clock > S.ticket.utc + 5 * 60000) {
    const L = legById(S.ticket.leg);
    modal(`<div class="kicker">The quay</div><h2>Your ${L.mode === 'ship' ? 'ship has sailed' : 'train has gone'}</h2><p>The ${esc(L.carrier)} left without you. The fare is forfeit.</p><button class="primary" data-close>Back to the board</button>`, { onClose: () => renderBoard() });
    logEv(`Missed the ${L.carrier}`); S.ticket = null; S.read = Math.max(0, S.read - 3);
  }
}
function goAboard() {
  if (!S.ticket || !S.ticket.leg) return;
  if (S.clock > S.ticket.utc + 5 * 60000) { checkTicketMissed(); return; }
  if (S.ticket.utc > S.clock) S.clock = S.ticket.utc;
  startTrip(legById(S.ticket.leg), S.ticket.utc);
}

// ---------- venues ----------
function telegraphOffice() {
  const n = node(); const rate = n.cable; const unf = S.stories.filter(s => !s.filed);
  const words = [[20, 'Brief', 1.4], [60, 'Full', 2.6], [120, 'Column', 3.4]];
  let html = `<div class="kicker">Telegraph office, ${esc(n.name)}</div><h2>File with ${S.mode === 'bisland' ? 'the Cosmopolitan' : 'the World'}</h2><p>Cable rate to New York: ${fmtGBP(rate)} a word${n.cur !== 'gbp' ? ' (' + esc(fmtLocal(rate, n.cur)) + ')' : ''}. A letter by mail costs pennies and reaches New York in about four weeks.</p><p class="src">Rates: proxies from 1890s cable tariffs (Scientific American; Hansard 1899). See RESEARCH.md.</p>`;
  if (!unf.length) html += `<p class="none">You have no unfiled stories. Gather them in port and at sea.</p><button class="primary" data-close>Close</button>`;
  else {
    html += `<div class="stories">${unf.map((s, i) => `<label class="story"><input type="checkbox" data-i="${i}" checked><b>${esc(s.t)}</b><em>${'★'.repeat(s.q)} · from ${esc(NODES[s.where].name)}</em></label>`).join('')}</div>
    <div class="wordsel">${words.map(([w, nm], i) => `<label><input type="radio" name="w" value="${i}" ${i === 1 ? 'checked' : ''}> ${nm}, ${w} words</label>`).join('')}</div>
    <div class="cost" id="tcost"></div><div class="row"><button class="primary" id="send">Cable it</button>${hasItem('inkstand') ? '<button id="mail">Send by mail instead</button>' : ''}<button data-close>Close</button></div>`;
  }
  const md = modal(html); const c = md.card;
  const sel = () => { const ix = [...c.querySelectorAll('.story input')].filter(x => x.checked).map(x => unf[+x.dataset.i]); const wi = +(c.querySelector('input[name=w]:checked') || { value: 1 }).value; return { ix, wi }; };
  const upd = () => { if (!unf.length) return; const { ix, wi } = sel(); const cost = ix.length * words[wi][0] * rate; c.querySelector('#tcost').innerHTML = `${ix.length} stor${ix.length === 1 ? 'y' : 'ies'} · cost <b>${fmtGBP(cost)}</b>${n.cur !== 'gbp' ? ' (' + esc(fmtLocal(cost, n.cur)) + ')' : ''}`; };
  c.querySelectorAll('input').forEach(i => i.addEventListener('change', upd)); upd();
  const send = c.querySelector('#send'); if (send) send.onclick = () => {
    const { ix, wi } = sel(); if (!ix.length) return; const cost = ix.length * words[wi][0] * rate;
    if (!canPay(cost)) { toast('Not enough money for that many words.'); return; }
    pay(cost, false); let gain = 0; ix.forEach(s => { s.filed = true; gain += s.q * words[wi][2]; S.filed++; }); gain = Math.round(gain);
    S.read = Math.min(100, S.read + gain); S.clock += 0.5 * H; logEv(`Cabled ${ix.length} stories`);
    md.close(); toast(`Cabled. Readership +${gain}.`); refresh();
  };
  const mail = c.querySelector('#mail'); if (mail) mail.onclick = () => {
    const { ix } = sel(); if (!ix.length) return; pay(0.02 * ix.length, false);
    ix.forEach(s => { s.filed = true; S.filed++; S.mailQueue.push({ due: S.clock + 26 * 24 * H, gain: Math.round(s.q * 2.0), t: s.t }); });
    md.close(); toast('Letters posted. They will reach New York in about four weeks.'); refresh();
  };
}
function processMail() { const due = S.mailQueue.filter(m => m.due <= S.clock); if (!due.length) return; S.mailQueue = S.mailQueue.filter(m => m.due > S.clock); const g = due.reduce((a, m) => a + m.gain, 0); S.read = Math.min(100, S.read + g); toast(`Your letters appeared in print. Readership +${g}.`); }
function cableFunds() {
  const n = node(); const cost = 12 * n.cable;
  choiceModal('Cable the World for funds', `A twelve-word cable costs ${fmtGBP(cost)}. The reply, with a draft on a local bank, will take about half a day.`, [
    { label: 'Send the cable', run: () => { pay(cost, false); S.clock += 12 * H; const k = (S.flags.funds || 0) + 1; S.flags.funds = k; const amt = k > 2 ? 15 : 40; S.cashGBP += amt; return { text: k > 2 ? 'The reply is curt, and the draft is small.' : 'The money comes through.', fx: { read: -2, gbp: 0 } }; } },
    { label: 'Not yet', fx: {} }], { kicker: 'Telegraph office', after: refresh });
}
function excursion() {
  const ex = PORT_FEATURES[S.node].excursion; let h = ex.hours * (hasItem('guide') ? 0.75 : 1);
  const warn = S.ticket && S.ticket.leg && S.ticket.utc < S.clock + h * H ? ` Your passage sails in ${fmtDur(S.ticket.utc - S.clock)}. You would miss it.` : '';
  choiceModal(ex.name, `The trip takes about ${Math.round(h)} hours.${warn}`, [
    { label: 'Go', run: () => { S.clock += h * H; addStory(ex.story[0], ex.story[1]); S.health = Math.max(5, S.health - 6); if (hasItem('camera')) S.photos++; return { text: `You return with notes for "${ex.story[0]}".` }; } },
    { label: 'Stay in town', fx: {} }], { kicker: 'Excursion', after: () => { checkTicketMissed(); refresh(); } });
}
function verneVisit() {
  S.flags.verne = true;
  choiceModal('M. and Mme. Verne', 'The Vernes meet you at the station and drive you to their house. A white Angora cat sleeps by the fire. In his bare little study, Verne marks your route and Fogg\'s on a map in blue pencil, and says he will applaud with both hands if you do it in seventy-nine days. There is wine and a biscuit for a toast. The Calais train will not wait.',
    [{ label: 'Stay for the toast', fx: { hours: 0, story: ['An evening with Jules Verne', 3], read: 4 }, run: () => { S.clock += 2.5 * H; } }, { label: 'Make your excuses early', run: () => { S.clock += 1 * H; }, fx: { story: ['A brief call on Jules Verne', 2] } }],
    { kicker: 'Amiens', src: 'Bly, ch. IV; Wikipedia', after: refresh });
}
function market() {
  const n = node(); const goods = MARKET[S.node] || [];
  const md = modal(`<div class="kicker">Market, ${esc(n.name)}</div><h2>Buy something</h2><div class="goods">${goods.map(([nm, p, id], i) => `<div class="good"><b>${esc(nm)}</b><span>${fmtGBP(p)}${n.cur !== 'gbp' ? ' · ' + esc(fmtLocal(p, n.cur)) : ''}</span>${hasItem(id) ? '<em>Bought</em>' : `<button data-i="${i}">Buy</button>`}</div>`).join('')}</div><button data-close>Close</button>`);
  md.card.querySelectorAll('button[data-i]').forEach(b => b.onclick = () => { const [nm, p, id] = goods[+b.dataset.i]; if (!canPay(p)) { toast('Not enough money.'); return; } pay(p, false); S.extra.push(id); if (id === 'monkey') addStory('A monkey from Singapore', 2); if (id === 'oysters' && rand() < 0.4) { addStory('Pearls in a rupee basket of oysters', 2); toast('There are pearls inside!'); } else toast('Bought: ' + nm); md.close(); refresh(); });
}
function moneyChanger() {
  const f = usdFactor(); const fee = 0.05;
  choiceModal('Money changer', `He will take your American money at ${Math.round(f * (1 - fee) * 100)}% of its gold value. You hold $${S.cashUSD.toFixed(2)}. In Colombo, Bly found American money taken only at a 60% discount; in Penang, American gold was refused.`, [
    { label: 'Change it all to sterling', run: () => { const g = S.cashUSD / GBP_USD * f * (1 - fee); S.cashGBP += g; S.cashUSD = 0; return { text: `You receive ${fmtGBP(g)}.` }; } }, { label: 'Keep it', fx: {} }], { kicker: 'Exchange', src: 'Bly, Colombo and Penang chapters', after: refresh });
}
function refresh() { if (view === 'map') renderBoard(); updateHUD(); save(); }

// NPC talk
const TALK = {
  europe: ['"The Indian Mail is a fine train, but book ahead or you will watch it go."', '"The Channel is beastly in November. Eat something dry."'],
  egypt: ['"Coal heavers work all night here. Mind the dust on your dress."', '"Ride a donkey, madam! This one is named for Mr. Gladstone!"'],
  red: ['"Toss a coin, lady! I dive for it!"', '"Aden is a cinder. Nothing grows, but the tanks hold rain for years."'],
  india: ['"The new P&O Oriental is very fast. Worth waiting for, they say."', '"Jinricksha, madam? Very quick to the Grand Oriental."'],
  straits: ['"Thirty cents to the ship, lady. Very cheap." (The legal fare is ten.)', '"A monkey for the voyage? He is very clever."'],
  china: ['"Another lady passed through three days ago, racing around the world."', '"Canton for Christmas? The steamer goes up tonight."'],
  japan: ['"Kamakura is a short trip by rail and rickshaw. The Daibutsu is very large."', '"The Oceanic sails on the seventh. She is fast when the weather is kind."'],
  us: ['"Is it Nellie Bly? God bless you, miss!"', '"Snow in the Sierra again. They say the line is shut."'],
  levant: ['"The road to Jerusalem goes up through Ramleh. You will be there by evening."', '"Olive wood, very fine, from the Mount of Olives."'],
};
function npcTalk(v) {
  const n = node(); const lines = TALK[n.region] || TALK.europe; const line = lines[Math.floor(rand() * lines.length)];
  const deps = allDepartures(); let rumor = '';
  if (deps.length && v.key === 'npc_rumor') {
    const d = deps[Math.floor(rand() * deps.length)]; const L = legById(d.leg); const rel = MODES[S.mode].rumors + (hasItem('letters') ? 0.1 : 0);
    const truthful = rand() < rel; const shown = truthful ? d.utc : d.utc + (rand() < 0.5 ? -1 : 1) * (8 + Math.floor(rand() * 20)) * H;
    rumor = `"The ${L.carrier.split(',')[0]} for ${NODES[L.to].name}? I heard she leaves ${fmtDateTime(shown, n.tz)}."`;
  }
  const pf = PORT_FEATURES[S.node]; const st = pf && pf.stories && pf.stories.find(s => !S.stories.find(x => x.t === s[0]));
  const html = `<div class="kicker">${esc(v.label)}</div><p class="talk">${esc(line)}</p>${rumor ? `<p class="talk">${esc(rumor)}</p><p class="src">Rumors can be wrong. The agency board shows the true schedule.</p>` : ''}${st ? `<p>You note a story: <b>${esc(st[0])}</b>.</p>` : ''}<button class="primary" data-close>Thank them</button>`;
  if (st) addStory(st[0], st[1]);
  modal(html, { onClose: () => updateHUD() });
}

// ---------- 3D port ----------
const STREET_TOWNS = ['amiens', 'paris', 'chicago', 'montreal', 'jerusalem', 'cairo']; // inland places: a station platform in place of the quay
const VENUE_SIGNS = {
  agency: (n) => n.region === 'us' ? 'RAILROAD & STEAMSHIP TICKETS' : n.region === 'europe' ? (S.node === 'london' ? 'P. & O. STEAM NAVIGATION Co.' : 'BUREAU DES VOYAGEURS') : 'STEAMSHIP AGENCY',
  telegraph: () => 'TELEGRAPH', hotel: (n) => S.node === 'colombo' ? 'GRAND ORIENTAL HOTEL' : S.node === 'yokohama' ? 'GRAND HOTEL' : S.node === 'cairo' ? 'SHEPHEARD\'S HOTEL' : S.node === 'giza' ? 'MENA HOUSE HOTEL' : 'HOTEL', market: (n) => S.node === 'cairo' ? 'KHAN EL-KHALILI' : S.node === 'giza' ? 'ANTIKAS' : n.region === 'egypt' || n.region === 'red' || n.region === 'levant' ? 'BAZAAR' : 'MARKET',
  legation: () => 'AMERICAN LEGATION', casino: () => 'CASINO', donkeys: () => 'DONKEYS FOR HIRE', monkey: () => 'BIRDS & MONKEYS', excursion: () => 'EXCURSIONS', oo: () => 'OCCIDENTAL & ORIENTAL S.S. Co.', verne: () => 'MAISON VERNE', landmark: () => 'JAFFA GATE', station: () => 'RAILWAY STATION', quay: () => 'TO THE STEAMERS',
  citadel: () => 'TO THE CITADEL', museum: () => 'BULAK MUSEUM', mosque: () => 'SULTAN HASAN', climb: () => 'ASCENT', interior: () => 'ENTRANCE', sphinx: () => 'THE SPHINX', temple: () => 'GRANITE TEMPLE',
};
const VENUE_LABEL = { agency: 'Booking office: the sailing board', telegraph: 'Telegraph office', hotel: 'Hotel: rest', market: 'Market', legation: 'American Legation', casino: 'The casino', donkeys: 'Donkey stand', monkey: 'Monkey seller', excursion: 'Excursion office', oo: 'O&O steamship office', verne: 'Call on M. Verne', landmark: 'The Old City', station: 'Railway station', quay: 'Quay',
  citadel: 'Ride up to the Citadel', museum: 'The Bulak Museum', mosque: 'Mosque of Sultan Hasan', climb: 'Climb the Great Pyramid', interior: 'Enter the Great Pyramid', sphinx: 'The Sphinx', temple: 'The Granite Temple', descend: 'Climb down', donkeys: 'Donkey stand' };
let portWx = null, officeFrom = null;
function enterPort3D(opts) {
  const n = node(); const pf = PORT_FEATURES[S.node] || { venues: ['agency', 'telegraph'] };
  const station = STREET_TOWNS.includes(S.node);
  const venues = pf.venues.filter(k => k !== 'quay' && k !== 'station').map(k => ({ key: k, sign: VENUE_SIGNS[k] ? VENUE_SIGNS[k](n) : k.toUpperCase(), label: VENUE_LABEL[k] || k }));
  if (pf.venues.includes('station') && !station) venues.push({ key: 'station', sign: 'RAILWAY STATION', label: 'Railway station: the board' });
  const shipCarrier = S.ticket && S.ticket.leg && legById(S.ticket.leg).mode === 'ship' ? legById(S.ticket.leg).carrier : (LEGS.find(l => l.from === S.node && l.mode === 'ship' && (l.dir === S.dir || l.dir === 'any')) || {}).carrier;
  const hour = localParts(S.clock, n.tz);
  setView('port3d');
  W3.buildPort(S.node, {
    venues, ship: station ? null : (DEBUG_SHIP || shipCarrier), station, site: S.node === 'giza' ? 'giza' : null, hour: hour.h + hour.mi / 60, rain: DEBUG_RAIN != null ? DEBUG_RAIN : portRain(n), snow: DEBUG_SNOW != null ? DEBUG_SNOW : portSnow(), startAt: opts && opts.startAt,
    boardLabel: S.node === 'giza' ? 'Carriage stand: back to Cairo' : station ? 'Platform: board your train' : (S.ticket && S.ticket.leg ? 'Gangway: go aboard' : 'Quay: the departures'),
    people: [{ key: 'npc_rumor', label: 'A talkative traveler' }, { key: 'npc_local', label: 'A local' }, { key: 'npc_porter', label: 'A porter' }],
  });
  $('#portbar').innerHTML = `<span>${esc(n.name)}: walk with WASD, look with the mouse (click to lock), press <b>E</b> at a red marker.</span><button id="toboard">Sailing board (M)</button>`;
  $('#toboard').onclick = () => leavePort3D();
}
// ---------- Cairo and Giza (Baedeker, Lower Egypt, 2nd ed. 1885, R. 3-4) ----------
function siteTime(h) { S.clock += h * H; checkTicketMissed(); const p = localParts(S.clock, node().tz); W3.setTime(p.h + p.mi / 60); updateHUD(); }
function portbarFor(extra) { const n = node(); $('#portbar').innerHTML = `<span>${esc(extra || (n.name + ': walk with WASD, look with the mouse (click to lock), press <b>E</b> at a red marker.'))}</span><button id="toboard">Sailing board (M)</button>`; $('#toboard').onclick = () => leavePort3D(); }
function cairoNow() { return localParts(S.clock, node().tz); }
const BAED = 'Baedeker, Lower Egypt, 2nd ed. (1885)';
function cairoDonkeys() {
  choiceModal('Donkeys for hire', 'The donkey boys crowd round, each praising his own animal. Tell one of them "Antikat" and he will take you to the museum. Drivers and runners shout "riglak!" (your foot) and "shemalak!" (your left) as they push through the Muski.',
    [{ label: 'Hire a donkey for an hour (1 fr.)', fx: { health: 3, story: ['A donkey through the Muski', 1] }, run: () => { pay(0.04, false); siteTime(1); } },
     { label: 'Take one for the forenoon (2½ fr.)', fx: { health: 5, story: ['A donkey through the Muski', 1] }, run: () => { pay(0.1, false); siteTime(4); } },
     { label: 'Walk', fx: {} }], { kicker: 'Cairo', src: BAED + ', R. 3' });
}
function cairoCitadel() {
  choiceModal('The Citadel', 'Salaheddin began the Citadel in 1166, with stone said to come from the small pyramids at Giza. Inside stands the Alabaster Mosque of Mohammed Ali, finished under Sa\'id Pasha in 1857, and a clock tower sent by Louis Philippe. From the parapet the whole city lies below, and far off to the west stand the Pyramids.',
    [{ label: 'Ride up and look out from the parapet', fx: { story: ['From the Citadel: the city and the Pyramids', 3] }, run: () => { siteTime(2.5); if (hasItem('camera')) S.photos++; } },
     { label: 'Not today', fx: {} }], { kicker: 'Cairo', src: BAED + ', R. 3' });
}
function bulakMuseum() {
  const p = cairoNow(), h = p.h + p.mi / 60, open = p.dow !== 5 && ((h >= 8 && h < 12) || (h >= 13 && h < 16));
  if (!open) return choiceModal('The Bulak Museum', p.dow === 5 ? 'The museum is shut on Fridays.' : 'The doors are shut. In winter the museum opens from 8 to 12 and from 1 to 4.', [{ label: 'Come back later', fx: {} }], { kicker: 'Cairo', src: BAED + ', R. 3' });
  choiceModal('The Bulak Museum', 'Mariette\'s museum by the river at Bulak. Admission is free. Among the treasures are the statues of King Chephren found in a well beside the Sphinx.',
    [{ label: 'Spend two hours in the galleries', fx: { story: ['The Bulak Museum', 2] }, run: () => { siteTime(2); } }, { label: 'Leave it', fx: {} }], { kicker: 'Cairo', src: BAED + ', R. 3-4' });
}
function sultanHasan() {
  const p = cairoNow();
  if (p.dow === 5) return choiceModal('Mosque of Sultan Hasan', 'Fridays are unsuitable for visiting the mosques.', [{ label: 'Come back another day', fx: {} }], { kicker: 'Cairo', src: BAED + ', R. 3' });
  choiceModal('Mosque of Sultan Hasan', 'Begun in 1356 and finished in three years. Its southern minaret, about 280 feet, is the tallest in Cairo, and the gateway rises about 66 feet. Visitors need a permission through their consulate; the consular kawwas who escorts you expects about 5 fr. Straw shoes go over your boots at the door.',
    [{ label: 'Go with the kawwas (5 fr. and 1 piastre for the shoes)', fx: { story: ['Mosque of Sultan Hasan', 2] }, run: () => { pay(0.21, false); siteTime(1.5); } }, { label: 'Not today', fx: {} }], { kicker: 'Cairo', src: BAED + ', R. 3' });
}
function pyramidClimb() {
  choiceModal('The ascent of the Great Pyramid', 'Two Bedouins take your hands and a third pushes from behind. The blocks are mostly more than three feet high. The guides say ten to fifteen minutes to the top; in the heat it takes nearly twice that, with rests on the way. The Great Pyramid stands 451 feet high now, 31 feet short of its first height.',
    [{ label: 'Climb with the Bedouins', fx: { story: ['From the top of the Great Pyramid', 3], health: -10 }, run: () => { pay(0.16, false); siteTime(1); if (hasItem('camera')) S.photos++; S.flags.summit = true; } },
     { label: 'Stay on the sand', fx: {} }], { kicker: 'Giza', src: BAED + ', R. 4', after: (c) => { if (S.flags.summit) { S.flags.summit = false; W3.toSummit(); portbarFor('The summit of the Great Pyramid: look around with the mouse; dealers in sham antiquities follow you even here. Press E at the marker to climb down.'); } } });
}
function pyramidInterior() {
  choiceModal('Inside the Great Pyramid', 'The entrance is about 48 feet up the north face. One guide goes with each visitor. The passages are low, narrow and slippery, and the air is stifling. The Great Hall climbs 155 feet and is 28 feet high. In the King\'s Chamber, lined with granite, stands an empty and broken granite sarcophagus.',
    [{ label: 'Go in with a candle and a guide', run: () => { pay(0.06, false); siteTime(1); const faint = S.health < 30 && rand() < 0.5; if (faint) { siteTime(1); return { text: 'Halfway up the Great Hall the air turns your head. The guide gets you out to the light, and you sit an hour before you can stand.', fx: { story: ['Inside the Great Pyramid', 2], health: -8 } }; } return { text: 'You come out blinking, covered in dust, with notes on the King\'s Chamber.', fx: { story: ['Inside the Great Pyramid', 3], health: -6 } }; } },
     { label: 'Not for me', fx: {} }], { kicker: 'Giza', src: BAED + ', R. 4' });
}
function sphinxVisit() {
  choiceModal('The Sphinx', 'Maspero\'s workmen dug the Sphinx out in 1886, and the desert wind is already filling the trench again. Most visitors before then saw only the head, the neck and a little of the back. The face measures 13 feet 8 inches across. Between the paws stands the granite tablet of Thutmose IV.',
    [{ label: 'Walk round it with a guide', fx: { story: ['The Sphinx, dug out of the sand', 3] }, run: () => { pay(0.06, false); siteTime(1); if (hasItem('camera')) S.photos++; } }, { label: 'Look from here', fx: {} }], { kicker: 'Giza', src: BAED + ', R. 4; Renan in the press, 1886' });
}
function graniteTemple() {
  choiceModal('The Granite Temple', 'Mariette found this temple south-east of the Sphinx in 1853. It is built of granite and alabaster. The main hall runs 79 feet, with six granite pillars cut in one piece. The statues of Chephren found in its well are now at Bulak.',
    [{ label: 'Go down into the hall', fx: { story: ['The Granite Temple', 2] }, run: () => { siteTime(0.75); } }, { label: 'Not now', fx: {} }], { kicker: 'Giza', src: BAED + ', R. 4' });
}
function portSnow() { const m = new Date(S.clock).getUTCMonth(); if (!['newyork', 'chicago'].includes(S.node) || !(m === 11 || m <= 1)) return false; const k = 'snow:' + S.node + ':' + Math.floor(S.clock / (6 * H)); if (!portWx || portWx.ks !== k) { portWx = Object.assign(portWx || {}, { ks: k, s: rand() < 0.5 }); } return portWx.s; } // design choice: winter snow in the northern American cities
function portRain(n) { const k = S.node + ':' + Math.floor(S.clock / (6 * H)); if (!portWx || portWx.k !== k) portWx = { k, r: n.style === 'english' && rand() < 0.4 ? 0.6 : 0 }; return portWx.r; }
function enterOffice(kind, v) { officeFrom = { x: v.x, z: v.z }; const n = node(); const hour = localParts(S.clock, n.tz); W3.buildOffice({ kind, node: S.node, style: n.style, hour: hour.h + hour.mi / 60 }); $('#portbar').innerHTML = `<span>${esc(kind === 'telegraph' ? 'The telegraph office' : 'The steamship booking hall')}, ${esc(n.name)}: press <b>E</b> at the counter, or at the door to go back out.</span><button id="toboard">Sailing board (M)</button>`; $('#toboard').onclick = () => leavePort3D(); }
function leavePort3D() { if (shore) return shoreReboard(); W3.stop(); setView('map'); renderBoard(); }
function onVenue(v) {
  if (paused) return;
  if (shore) return shoreVenue(v);
  const k = v.key;
  if (k === 'board' || k === 'station' || k === 'quay') { if (k === 'board' && S.ticket && S.ticket.leg && S.ticket.utc - S.clock < 3 * H) { W3.stop(); goAboard(); return; } leavePort3D(); return; }
  if (k === 'officecounter') { if (W3.officeKind() === 'telegraph') return telegraphOffice(); leavePort3D(); return; }
  if (k === 'officedoor') { const f = officeFrom; enterPort3D({ startAt: f ? { x: f.x, z: f.z - 2.2, yaw: 0 } : null }); return; }
  if (k === 'telegraph') return enterOffice('telegraph', v);
  if (k === 'agency') return enterOffice('agency', v);
  if (k === 'hotel') return choiceModal('The hotel', 'A room, a bath and a bed that does not roll.', [{ label: 'Rest six hours', run: () => { rest(6); } }, { label: 'Take tea and go on', fx: { health: 4 }, run: () => { pay(0.05, false); S.clock += 0.5 * H; } }], { kicker: VENUE_SIGNS.hotel(node()) });
  if (k === 'market') return market();
  if (k === 'excursion') return excursion();
  if (k === 'verne') return verneVisit();
  if (k === 'legation') return choiceModal('The American Legation', 'The secretary issues your passport on the spot. He records your eyes as green; you do not argue.', [{ label: 'Thank him', fx: { story: ['A passport in a hurry: eyes recorded as green', 2] }, run: () => { S.clock += 0.75 * H; } }], { kicker: 'London', src: 'Bly, ch. III' });
  if (k === 'casino') return choiceModal('The casino at Port Said', 'Passengers crowd the tables while the ship coals.', [{ label: 'Stake a pound', roll: { p: 0.45, ok: { text: 'You win two.', fx: { gbp: 2, story: ['A night at the casino', 1] } }, bad: { text: 'The house keeps it.', fx: { gbp: -1, story: ['A night at the casino', 1] } } } }, { label: 'Watch the gamblers', fx: { story: ['Gamblers at Port Said', 1] } }], { kicker: 'Port Said', src: 'Bly, Port Said chapter' });
  if (k === 'donkeys' && S.node === 'cairo') return cairoDonkeys();
  if (k === 'citadel') return cairoCitadel();
  if (k === 'museum') return bulakMuseum();
  if (k === 'mosque') return sultanHasan();
  if (k === 'climb') return pyramidClimb();
  if (k === 'interior') return pyramidInterior();
  if (k === 'sphinx') return sphinxVisit();
  if (k === 'temple') return graniteTemple();
  if (k === 'descend') { W3.fromSummit(); portbarFor(); return; }
  if (k === 'donkeys') return choiceModal('Donkeys for hire', 'The donkey boys have named their animals for politicians. Bly\'s favorite was a donkey named Gladstone.', [{ label: 'Ride Gladstone through the town', fx: { story: ['Donkeys named for politicians', 2], health: 3 }, run: () => { pay(0.1, false); S.clock += 1 * H; } }, { label: 'Walk', fx: {} }], { kicker: 'Port Said', src: 'Bly; Mental Floss' });
  if (k === 'monkey') return market();
  if (k === 'oo') { if (!S.revealed && S.dir === 'east') return revealRival(); leavePort3D(); return; }
  if (k === 'landmark') return choiceModal('Inside the Jaffa Gate', 'Stone streets climb between domes and arches. Pilgrims of three faiths crowd the lanes.', [{ label: 'Walk the Old City', fx: { story: ['Inside the Jaffa Gate', 3] }, run: () => { S.clock += 3 * H; if (hasItem('camera')) S.photos += 2; } }], { kicker: 'Jerusalem', src: 'Gillis visited Jerusalem in 1890 (Around the World in Seven Months)' });
  if (k.startsWith('npc')) return npcTalk(v);
}

// ---------- travel ----------
function seaFor(leg, month) {
  const id = leg.id; const winter = month === 10 || month === 11 || month <= 1;
  if (/av|etruria|bourgogne|bothnia|w_etruria|champagne|ems/.test(id)) return winter ? 0.55 : 0.35;
  if (/oceanic2|cpr2|w_oceanic|w_cpr$/.test(id)) return 0.5;
  if (/canal|w_brit3/.test(id)) return 0.02;
  if (/redsea|w_brit2/.test(id)) return 0.12;
  if (/oriental3|lloyd3|sghk/.test(id)) return 0.45;
  return 0.25;
}
function startTrip(leg, dep) {
  const dur = sampleDur(leg, dep) * (S.health < 30 ? 1.02 : 1);
  S.trip = { leg: leg.id, from: leg.from, to: leg.to, mode: leg.mode === 'road' ? 'rail' : leg.mode, dep, arrive: dep + dur * H, events: [], ship: leg.ship || null };
  S.ticket = null;
  // choose events
  const when = leg.mode === 'ship' ? 'sea' : 'rail'; const region = NODES[leg.from].region;
  const pool = EVENTS.filter(e => !e.fixAt && e.when === when && (!e.once || !S.eventsSeen[e.id]) && (!e.req || e.req(S)) && (e.where.length === 0 || e.where.includes(leg.id) || e.where.includes(region)));
  const maxN = dur > 200 ? 4 : dur > 60 ? 3 : dur > 20 ? 2 : 1; const chosen = [];
  pool.sort(() => rand() - 0.5).forEach(e => { if (chosen.length < maxN && rand() < e.chance * (e.where.length ? 1 : 0.7)) chosen.push(e.id); });
  if (leg.winterRisk === 'sierra') { const mo = localParts(dep, NODES[leg.from].tz).m; if ((mo === 0 || mo === 11 || mo === 1) && rand() < 0.75) chosen.unshift('_sierra'); }
  chosen.forEach((id, i) => { const E = EVENTS.find(e => e.id === id); S.trip.events.push({ id, at: E && E.pos != null ? dep + dur * H * E.pos : dep + dur * H * ((i + 1) / (chosen.length + 1)) * (0.75 + rand() * 0.4), done: false }); });
  // New Year's Eve aboard: pinned to 11 p.m. on December 31, local time at the port of departure
  EVENTS.filter(e => e.fixAt === 'newyear' && e.when === when && e.where.includes(leg.id) && (!e.once || !S.eventsSeen[e.id]) && (!e.req || e.req(S))).forEach(e => {
    const tz = NODES[leg.from].tz, p = localParts(dep, tz); const ny = Date.UTC(p.y + 1, 0, 1) - tz * H - H;
    if (ny > dep + H && ny < dep + dur * H - H) S.trip.events.push({ id: e.id, at: ny, done: false });
  });
  S.trip.events.sort((a, b) => a.at - b.at);
  S.trip.stops = (STOPS[leg.id] || []).map(st => ({ id: st.id, at: dep + dur * H * st.at, done: false }));
  S.trip.noon = dur >= 20 ? noonAfter(S.trip, dep + 2 * H) : null; // the noon run card: trips of a day or more
  logEv(`Departed on the ${leg.carrier}`);
  enterTravelScene(); save();
}
function enterTravelScene() {
  const t = S.trip, L = legById(t.leg); const p = localParts(S.clock, curTZ()); const hour = p.h + p.mi / 60; const reg = NODES[t.from].region, reg2 = NODES[t.to].region;
  setView('travel');
  if (t.mode === 'ship') {
    const warm = ['egypt', 'red', 'india', 'straits', 'china'].includes(reg) || ['red', 'india', 'straits'].includes(reg2);
    const wx = (t.events || []).find(e => e.done && /^(gale|storm|monsoon)$/.test(e.id) && S.clock - e.at < 30 * H); const sea0 = seaFor(L, p.m);
    W3.buildDeck({ carrier: L.carrier, sea: wx ? Math.max(0.75, sea0) : sea0, hour, warm, canal: /canal|w_brit3/.test(L.id), storm: !!wx, funnels: /av|oceanic|bothnia|britannia|victoria/.test(L.id) ? 2 : 1,
      sky: warm ? ['#5f97c8', '#e8e4d0'] : ['#7f97ab', '#cfd4d2'], fog: warm ? '#d8dcd4' : '#b4bcc0', landFar: /redsea|w_brit2/.test(L.id) ? '#a8805a' : /canal/.test(L.id) ? null : null,
      people: [{ key: 'npc_rumor', label: 'A fellow passenger' }, { key: 'npc_local', label: 'A ship\'s officer' }] });
  } else {
    const mo = p.m; const winter = mo === 11 || mo <= 1;
    const id = L.id; const terrain = /indianmail|parismail|w_mail/.test(id) ? 'alps' : id === 'indiarail' ? 'india' : /santafe|special/.test(id) ? 'desert' : /cprail/.test(id) ? 'canada' : /overland|fastmail/.test(id) ? 'prairie' : /jafjer|jerjaf/.test(id) ? 'levant' : EGYPT_RAIL.test(id) ? 'delta' : 'farm'; const style = id === 'indiarail' ? 'india' : /ldnboul|ldncal|sotonldn|livldn|havparis|boulamiens|boulcal|amcal|w_dover|w_ldnsoton|w_ldnqtown|w_parishavre|jafjer|jerjaf/.test(id) || EGYPT_RAIL.test(id) ? 'euro' : 'pullman';
    W3.buildTrain({ carrier: L.carrier, terrain, style, region: reg, hour, snow: winter && reg === 'us' && !/santafe|special/.test(L.id), desert: /santafe|special/.test(L.id), mountains: /indianmail|parismail|w_mail|cprail|overland|w_cprail|w_fastmail/.test(L.id), speed: /special/.test(L.id) ? 30 : 18, plush: /special/.test(L.id) ? 0x2a3a5a : 0x6a1e22 });
  }
  $('#travelbar').hidden = false; updateTravelBar(); updateHUD();
}
const EGYPT_RAIL = /^(pscairo|cairops|cairosuez|suezcairo|alexcairo_x|alexcairo|cairoalex|cairogiza|gizacairo)$/;
function toggleFF() {
  if (!S.trip) return;
  if (ff) { ff = null; updateTravelBar(); return; }
  ff = { target: nextInterrupt(S.trip, true) };
  updateTravelBar();
}
// the next moment the voyage stops for the player: an event, a port of call or the noon card
function nextInterrupt(t, skipRoutine) {
  const ev = t.events.find(e => !e.done), st = (t.stops || []).find(x => !x.done);
  let m = Math.min(ev ? ev.at : Infinity, st ? st.at : Infinity, t.arrive);
  if (t.noon != null && t.noon < t.arrive - 8 * H && !(skipRoutine && S.routine && S.routine[t.mode])) m = Math.min(m, t.noon);
  return m;
}
function travelTick(dt) {
  const t = S.trip; if (!t) return;
  const rate = (ff ? 8 * H : 4 * 60000) * DEBUG_SPEED; // fast: 8 game hours per second; walking: 4 game minutes per second
  let nc = S.clock + dt * rate; const next = t.events.find(e => !e.done), st = (t.stops || []).find(x => !x.done);
  if (t.noon != null && t.noon < S.clock - 0.5 * H) t.noon = noonAfter(t, S.clock); // slept or went ashore through noon: wait for tomorrow's
  const due = [];
  if (next) due.push([next.at, () => fireTripEvent(next)]);
  if (st) due.push([st.at, () => fireStop(st)]);
  if (t.noon != null && t.noon < t.arrive - 8 * H) due.push([t.noon, () => fireNoon()]);
  due.sort((a, b) => a[0] - b[0]);
  if (due.length && nc >= due[0][0] && due[0][0] < t.arrive) { S.clock = Math.max(S.clock, due[0][0]); const keep = ff; ff = null; if (due[0][1]() === 'keep' && keep) ff = keep; return; }
  if (nc >= t.arrive) { S.clock = t.arrive; ff = null; arrive(); return; }
  if (ff && nc >= ff.target) ff = null;
  S.clock = nc;
}
function fireTripEvent(ev) {
  ev.done = true; S.eventsSeen[ev.id] = true;
  if (ev.id === '_sierra') return sierraEvent();
  const E = EVENTS.find(e => e.id === ev.id); if (!E) return;
  choiceModal(E.title, E.text, E.choices, { kicker: S.trip.mode === 'ship' ? 'At sea' : 'On the line', src: E.src, after: () => { updateTravelBar(); } });
}
// ---------- the daily noon card ----------
// Bly checked the ship's noon run every day on the Pacific (ch. XVI). The card shows the day's run and asks how to spend the day.
// Miles are computed: great-circle distance between the ports, times a route factor, spread over the leg's running time.
const NOON_LABEL = { write: 'Write up notes', rest: 'Rest', mix: 'Mix with passengers', sport: 'Deck games and concerts', sleep: 'Sleep', talk: 'Talk with passengers', steno: 'Dictate to the stenographer' };
function noonAfter(t, utc) { const tz = tripTZ(t, utc); const loc = utc + tz * H; let n = Math.floor(loc / (24 * H)) * 24 * H + 12 * H; if (n <= loc) n += 24 * H; return n - tz * H; }
function legMiles(t) {
  const a = NODES[t.from], b = NODES[t.to], r = Math.PI / 180;
  const c = Math.sin(a.lat * r) * Math.sin(b.lat * r) + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.cos((b.lon - a.lon) * r);
  const gc = Math.acos(Math.max(-1, Math.min(1, c))) * 3440; // nautical miles
  return t.mode === 'ship' ? gc * 1.08 : gc * 1.151 * 1.3; // ships: nautical miles by the sea road; rail: statute miles by the line (route factors are estimates)
}
function noonOptions(t) {
  const L = legById(t.leg);
  if (t.mode === 'ship') return ['write', 'rest', 'mix', 'sport'];
  return /special/.test(L.id) ? ['steno', 'write', 'sleep', 'talk'] : ['write', 'sleep', 'talk'];
}
function noonAct(key) {
  const t = S.trip, L = legById(t.leg); const ship = t.mode === 'ship';
  const better = (n) => { const unf = S.stories.filter(x => !x.filed && x.q < 4).sort((a, b) => b.q - a.q).slice(0, n); unf.forEach(x => x.q++); return unf; };
  if (key === 'write') { const u = better(1); if (u.length) return { text: `You work up your notes on "${u[0].t}". It reads better now.`, fx: { health: -1 } }; return { text: 'You fill pages with sketches of the people aboard.', fx: { health: -1, story: [ship ? `Sketches from the ${L.carrier}` : `Notes from the ${L.carrier}`, 1] } }; }
  if (key === 'steno') { const u = better(2); return { text: u.length ? `You dictate until 4 a.m. and the stenographer keeps up. ${u.map(x => '"' + x.t + '"').join(' and ')} improve.` : 'You dictate until 4 a.m. The stenographer fills a notebook.', fx: { health: -4, read: 1, story: u.length ? null : ['Dictated on the special', 2] } }; }
  if (key === 'rest' || key === 'sleep') return { text: ship ? 'You spend the day in a deck chair with a rug over your knees.' : 'You sleep through the morning with the blind down.', fx: { health: hasItem('gown') ? 8 : 6 } };
  if (key === 'sport') return rand() < 0.35 ? { text: 'You keep score at the cricket and stay for the evening concert.', fx: { health: 3, story: ['Cricket and quoits on deck', 1] } } : { text: 'Quoits in the morning, songs in the evening.', fx: { health: 3 } };
  // mix / talk: a passenger's story you have not heard yet
  const pool = ship ? ['Talk at the captain\'s table', 'Stories from the smoking room', 'A fellow passenger\'s tale', 'Gossip on the promenade deck'] : ['Talk in the smoking car', 'A drummer\'s stories', 'A fellow traveler\'s tale'];
  const fresh = pool.find(x => !S.stories.find(y => y.t === x));
  if (fresh && rand() < 0.55) return { text: 'Someone tells you a story worth printing.', fx: { read: 1, story: [fresh, 2] } };
  return { text: 'Pleasant company, but nothing you can print.', fx: { health: 1 } };
}
function fireNoon() {
  const t = S.trip, L = legById(t.leg); S.routine = S.routine || {};
  const total = legMiles(t), durH = (t.arrive - t.dep) / H; const sinceH = Math.min(24, (S.clock - t.dep) / H);
  const r = seeded('noon' + t.leg + Math.round(S.clock / H)); const run = Math.round(total / durH * sinceH * (0.94 + r * 0.12));
  const togo = Math.max(0, Math.round(total * (1 - (S.clock - t.dep) / (t.arrive - t.dep)))); const day = Math.floor((S.clock - t.dep) / (24 * H)) + 1;
  t.noon = noonAfter(t, S.clock + H);
  const head = t.mode === 'ship' ? `Noon run: ${run} miles` : `Noon, day ${day} on the line`;
  const rk = S.routine[t.mode];
  if (rk && noonOptions(t).includes(rk)) { const res = noonAct(rk); const out = applyFx(res.fx); toast(`${head}. ${NOON_LABEL[rk]}: ${out.join(', ') || res.text}`); updateHUD(); save(); return 'keep'; }
  const text = t.mode === 'ship' ? `The officer posts the day's run by the companionway: ${run} miles since yesterday noon, about ${togo} to go to ${NODES[t.to].name}. How will you spend the day?` : `The conductor says you made ${run} miles since yesterday noon, about ${togo} to go to ${NODES[t.to].name}. How will you spend the day?`;
  const md = choiceModal(head, text, noonOptions(t).map(k => ({ label: NOON_LABEL[k], run: () => { const keep = md.card.querySelector('#keepday'); if (keep && keep.checked) S.routine[t.mode] = k; return noonAct(k); } })),
    { kicker: (t.mode === 'ship' ? 'At sea' : 'On the line') + ', day ' + day, src: t.mode === 'ship' ? 'Bly checked the noon run daily (ch. XVI); miles computed from distance and schedule' : 'Miles computed from distance and schedule', after: () => updateTravelBar() });
  const lab = el('label', 'keepday', `<input type="checkbox" id="keepday"> Make this my daily routine ${t.mode === 'ship' ? 'at sea' : 'on trains'} (cancel from the travel bar)`);
  md.card.querySelector('.choices').before(lab);
}

// ---------- stops inside a leg ----------
let shore = null; // { id, sails, warned, missed } while the player walks a port of call
function fireStop(st) {
  st.done = true; const t = S.trip, L = legById(t.leg); const def = (STOPS[t.leg] || []).find(x => x.id === st.id) || {}; const info = STOP_INFO[st.id];
  if (!info) return;
  if (def.kind !== 'shore') { choiceModal(info.title, info.text, info.choices, { kicker: info.kicker, src: info.src, after: () => updateTravelBar() }); return; }
  const n = NODES[st.id]; const sails = st.at + def.stay * H;
  const text = `${def.text} The ship sails at ${fmtTime(sails, n.tz)} local time, ${fmtDur(sails - S.clock)} from now, and she will not wait.`;
  let go = false;
  choiceModal(`${n.name}: ${fmtDur(sails - S.clock)} in port`, text, [
    { label: 'Go ashore', run: () => { go = true; return { text: `Be back at the gangway by ${fmtTime(sails, n.tz)}. Listen for the whistle.` }; } },
    { label: 'Stay aboard and rest', fx: { health: 4 } },
    { label: 'Stay aboard and write', run: () => noonAct('write') },
  ], { kicker: 'Port of call', src: def.src, after: () => { if (go) enterShore(st, sails); else { S.clock = Math.max(S.clock, sails); updateTravelBar(); } } });
}
function enterShore(st, sails) {
  const t = S.trip, L = legById(t.leg), info = STOP_INFO[st.id], n = NODES[st.id];
  shore = { id: st.id, sails, warned: 0, missed: false };
  t.events.filter(e => !e.done && e.at < sails + 10 * 60000).forEach((e, i) => { e.at = sails + (10 + i) * 60000; }); // nothing happens aboard while you are ashore
  W3.stop(); const p = localParts(S.clock, n.tz);
  setView('port3d');
  W3.buildPort(st.id, { venues: info.venues.map(v => ({ key: v.key, sign: v.sign, label: v.label })), ship: L.carrier, station: false, hour: p.h + p.mi / 60, rain: 0, snow: false,
    boardLabel: 'Gangway: back aboard', people: [{ key: 'shore_boat', label: 'A boatman' }, { key: 'shore_local', label: 'A local' }] });
  $('#portbar').innerHTML = `<span id="shoretxt"></span><button id="toboard">Back aboard (M)</button>`;
  $('#toboard').onclick = () => shoreReboard(); shoreBar(); logEv(`Went ashore at ${n.name}`);
}
function shoreBar() {
  const el2 = $('#shoretxt'); if (!el2 || !shore) return; const n = NODES[shore.id]; const left = shore.sails - S.clock;
  el2.innerHTML = `${esc(n.name)}: <b>all aboard at ${fmtTime(shore.sails, n.tz)}</b> (${left > 0 ? fmtDur(left) : 'now'}). Walk with WASD, press <b>E</b> at a red marker.`;
  el2.classList.toggle('urgent', left < 30 * 60000);
}
function shoreTick() {
  const left = shore.sails - S.clock;
  if (shore.warned < 1 && left < 30 * 60000) { shore.warned = 1; toast('The ship\'s whistle: all aboard in thirty minutes.'); }
  if (shore.warned < 2 && left < 10 * 60000) { shore.warned = 2; toast('Two blasts on the whistle: ten minutes. The boatmen are calling.'); }
  if (!shore.missed && left < -5 * 60000) { shore.missed = true; shoreMissed(); }
}
function shoreVenue(v) {
  const info = STOP_INFO[shore.id], n = NODES[shore.id]; const k = v.key; const sv = info.venues.find(x => x.key === k);
  const until = () => `The ship sails at ${fmtTime(shore.sails, n.tz)}; it is now ${fmtTime(S.clock, n.tz)}.`;
  if (k === 'board') return shoreReboard();
  if (k === 'shore_sight') return choiceModal(sv.title, sv.text + ' ' + until(), sv.choices.map(c => Object.assign({}, c, { run: () => { S.clock += c.hours * H; } })).concat([{ label: 'Not now', fx: {} }]), { kicker: n.name, src: sv.src });
  if (k === 'shore_cafe') return choiceModal(sv.label, 'Coffee, a newspaper a few days old, and a chair that stays still. ' + until(), [{ label: 'Coffee and the papers (30 m)', fx: { health: 3, gbp: -0.05 }, run: () => { S.clock += 0.5 * H; } }, { label: 'Not now', fx: {} }], { kicker: n.name });
  if (k === 'shore_boat') return choiceModal('A boatman', 'He will row you out to the ship for a shilling, whenever you like. ' + until(), [{ label: 'Row me out now', fx: { gbp: -0.05 }, run: () => { shore.boat = true; } }, { label: 'Later', fx: {} }], { kicker: n.name, after: () => { if (shore && shore.boat) shoreReboard(); } });
  if (k === 'shore_local') return choiceModal('A local', 'He points you up the hill to the sights and tells you the steamers always leave on time. "Listen for the whistle," he says.', [{ label: 'Thank him', fx: {} }], { kicker: n.name });
}
function shoreReboard() {
  if (!shore) return; const n = NODES[shore.id]; logEv(`Back aboard at ${n.name}`); shore = null; W3.stop(); enterTravelScene();
  toast(`Back aboard. The ship sails from ${n.name} on time.`);
}
function shoreMissed() {
  const n = NODES[shore.id], L = legById(S.trip.leg); W3.stop();
  choiceModal('The ship has sailed', `You reach the water at ${fmtTime(S.clock, n.tz)} and see the ${L.carrier} standing out to sea.`, [
    { label: 'Hire a boat and chase her (£2)', roll: { p: 0.6, ok: { text: 'Four oarsmen catch her in the roads. A rope ladder comes down, and the passengers cheer you aboard.', fx: { gbp: -2, health: -4, read: 1, story: [`Chasing the steamer out of ${n.name}`, 2] } }, bad: { text: 'She outruns the boat. You follow by the next mail steamer and lose most of two days.', fx: { gbp: -2, hours: 40 } } } },
    { label: 'Wire ahead and follow by the next steamer', fx: { gbp: -0.5, hours: 40 } },
  ], { kicker: n.name, src: 'Boat fare, odds and delay are design estimates', after: () => { shore = null; enterTravelScene(); } });
}
function sierraEvent() {
  choiceModal('The Sierra is shut', 'Blizzards, avalanches and derailments have closed the mountain line for days. Bly\'s special went south around the blockade, via the Mojave and Arizona.', [
    { label: 'Wait for the plows', run: () => { const d = 48 + rand() * 120; S.trip.arrive += d * H; return { text: `The line reopens after ${Math.round(d / 24)} days.` }; } },
    { label: 'Turn back and reroute south', run: () => { S.trip.arrive += 22 * H; return { text: 'You lose most of a day backtracking, then run south by the Santa Fe.' }; }, fx: { gbp: -3 } },
  ], { kicker: 'On the line', src: 'Tahoetopia: Sierra closed seven days, January 1890' });
}
function arrive() {
  const t = S.trip, L = legById(t.leg);
  S.lastArrival = { node: t.to, utc: t.arrive, ship: t.ship }; S.legsTaken.push({ from: t.from, to: t.to, leg: t.leg });
  S.prevNode = S.node; S.node = t.to; S.visited[t.to] = true; S.trip = null;
  S.ticket = t.ship ? { ship: t.ship } : null; W3.stop(); ff = null;
  if (['hongkong', 'yokohama', 'vancouver', 'colombo', 'singapore'].includes(S.node)) S.circled = true;
  logEv(`Arrived at ${node().name}`); processMail();
  if (S.node === 'newyork' && S.circled) { setView('map'); renderBoard(); return finish(); }
  arriveScreen();
  // arrival set pieces
  if (S.node === 'sanfrancisco' && S.prevNode === 'yokohama') setTimeout(() => choiceModal('The quarantine doctor', 'A tug brings the doctor out. He will not let you land until he has looked at your tongue.', [{ label: 'Show him your tongue', fx: { story: ['The quarantine doctor and my tongue', 1] }, run: () => { S.clock += 1 * H; } }], { kicker: 'San Francisco', src: 'Bly, Pacific chapter', after: refresh }), 300);
  if (S.node === 'brindisi' && S.dir === 'east' && S.prevNode && (S.prevNode === 'calais' || S.prevNode === 'paris')) setTimeout(brindisiSprint, 300);
  if (S.node === 'colombo' && S.dir === 'east' && !S.flags.colombo) { S.flags.colombo = true; setTimeout(() => modal(`<div class="kicker">Colombo</div><h2>The Oriental is not here</h2><p>The Victoria goes on to Australia. The new P&O Oriental for China sails in about five days. Bly fumed at the delay. You may wait, or look for another ship on the board.</p><p class="src">Source: Bly, Colombo chapter</p><button class="primary" data-close>To the board</button>`), 300); }
  if (S.node === 'sanfrancisco' && S.dir === 'west' && !S.flags.sfheld) { S.flags.sfheld = true; setTimeout(() => modal(`<div class="kicker">San Francisco</div><h2>The Oceanic will not hurry</h2><p>The arrangements to speed the steamer's departure have fallen through. She sails on her own schedule.</p><p class="src">Source: In Seven Stages</p><button class="primary" data-close>To the board</button>`), 300); }
}
function brindisiSprint() {
  const v = departures(legById('victoria1'), S.clock, 48)[0]; if (!v) return; const margin = (v.utc - S.clock) / H; if (margin > 6 || margin < 0) return;
  choiceModal('The Brindisi sprint', `The mail train has come in. The Victoria sails at ${fmtTime(v.utc, node().tz)}, ${fmtDur(v.utc - S.clock)} from now. The cable office is across the dark town, and its operator is asleep.`, [
    { label: 'Run to the cable office first', roll: { p: Math.min(0.9, 0.35 + margin * 0.3), ok: { text: 'You wake the operator, file, and run with a guard through the dark streets. You reach the ship as the boat is leaving.', fx: { read: 4, story: ['Waking the cable operator at 2 a.m.', 3] } }, bad: { text: 'The operator takes too long. You reach the quay to see the Victoria\'s lights going out to sea.', fx: { read: 2, story: ['Waking the cable operator at 2 a.m.', 2], flag: 'missedvictoria' } } } },
    { label: 'Go straight aboard', fx: {} },
  ], { kicker: 'Brindisi', src: 'Bly, ch. VI', after: (c) => {
    if (S.flags.missedvictoria) { S.flags.missedvictoria = false; S.clock = v.utc + 10 * 60000; renderBoard(); return; }
    // auto-book the Victoria
    const L = legById('victoria1'); const fare = legFare(L); if (canPay(fare, true)) { const c0 = S.credit, g0 = S.cashGBP; pay(fare, true); S.ticket = { leg: L.id, utc: v.utc, ship: L.ship, paid: true, paidCredit: c0 - S.credit, paidCash: g0 - S.cashGBP }; }
    if (c.label.startsWith('Run')) S.clock = Math.max(S.clock, v.utc - 2 * 60000); renderBoard();
  } });
}
function revealRival() {
  if (S.revealed) return; S.revealed = true; const r = rivalAt(S.clock);
  frontPage('ANOTHER WOMAN RACES THE WORLD\'S GIRL', 'Miss Elizabeth Bisland of the Cosmopolitan left New York westward the same day, and passed through Hong Kong days ago.',
    ['At the steamship office the clerk asked if you were the Nellie Bly who was racing around the world. You said you were racing Time. "I don\'t think that\'s her name," he answered.', `Miss Bisland is now reported ${r.at ? 'at ' + NODES[r.at].name : 'between ' + NODES[r.from].name + ' and ' + NODES[r.to].name}.`, '"I promised to do the trip in seventy-five days, and I will do it," you tell him.'],
    { tz: node().tz, onClose: () => renderBoard() });
}

// ---------- finish ----------
function finish() {
  S.done = true; const el_ = elapsed(); const rivalU = rivalFinishUTC(); const beatRival = S.clock < rivalU;
  const pledgeMs = S.pledgeDays * 24 * H; const madePledge = S.mode === 'tour' || el_ <= pledgeMs;
  const beatGuess = el_ <= READERS_GUESS_MS; const storyQ = S.stories.filter(s => s.filed).reduce((a, s) => a + s.q, 0);
  const score = Math.round((S.mode === 'tour' ? storyQ * 12 + S.photos * 8 : (madePledge ? 400 : 150) + (beatRival ? 200 : 0) + (beatGuess ? 50 : 0) + Math.max(0, (pledgeMs - el_) / H) * 2) + S.read * 3 + S.pledge * 2 + storyQ * 4);
  const head = S.mode === 'tour' ? 'THE GLOBE CIRCLER COMES HOME' : madePledge ? (beatRival ? 'FATHER TIME OUTDONE!' : 'HOME, BUT SECOND') : 'LATE, BUT HOME';
  const tz = -5;
  frontPage(head, `${S.mode === 'bisland' ? 'Miss Bisland' : 'Miss Bly'} completes the circuit of the globe in ${fmtElapsed(el_)}.`,
    [madePledge ? (S.mode === 'tour' ? 'The Grand Tour is done.' : `The pledge of ${S.pledgeDays} days is kept.`) : `The pledge of ${S.pledgeDays} days is broken by ${fmtDur(el_ - pledgeMs)}.`,
      `${rivalName()} ${beatRival ? 'is still on the way, or arrived after' : 'arrived first, at ' + fmtDateTime(rivalU, tz)}.`,
      `The readers' median guess was ${fmtElapsed(READERS_GUESS_MS)}; ${beatGuess ? 'you beat it' : 'you missed it'}.`,
      `Stories filed: ${S.filed}. Readership ${Math.round(S.read)}. Pledge kept at ${Math.round(S.pledge)}${S.pledge < 60 ? '; rival papers make much of your charters' : ''}.`,
      `For comparison: Bly took 72 days, 6 hours, 11 minutes. Bisland took 76½ days. George Francis Train went around in 67 days in 1890.`],
    { tz, btn: 'See the trip ledger', extra: `<div class="score">Score <b>${score}</b></div>`, onClose: () => endScreen(score) });
  clearSave();
}
function endScreen(score) {
  setView('end'); const t = $('#title'); t.hidden = false;
  t.innerHTML = `<h2 class="ph">The trip ledger</h2><p class="tdeck">${esc(MODES[S.mode].name)} · ${fmtElapsed(elapsed())} · score ${score}</p>
  <ol class="ledger">${S.log.map(l => `<li><b>${esc(fmtDate(l.t, NODES[l.node].tz))}</b> ${esc(NODES[l.node].name)}: ${esc(l.text)}</li>`).join('')}</ol>
  <h3>Stories</h3><ul class="ledger">${S.stories.map(s => `<li>${s.filed ? '✓' : '–'} ${esc(s.t)} ${'★'.repeat(s.q)}</li>`).join('')}</ul>
  <div class="packgo"><button class="primary" id="again">Play again</button></div>`;
  $('#again').onclick = () => showTitle();
}

// ---------- bag & stories panels ----------
function bagPanel() {
  const all = [...S.bag, ...S.extra]; const extraNames = { monkey: 'A monkey from Singapore', pugaree: 'Sun hat with pugaree', kimono: 'Kimono', oysters: 'Basket of oysters', feathers: 'Ostrich feathers', rabbitfoot: 'Left hind foot of a rabbit', olivewood: 'Olive-wood box', chocolate: 'Chocolate', shawl: 'Bombay shawl', tea: 'Tea sample', guidebook: 'Exposition guidebook', photo: 'Photograph proof', fan: 'Silk fan', keffiyeh: 'Silk keffiyeh', dawayeh: 'Copper ink-bottle', fez: 'Red fez', attar: 'Attar of roses', scarab: 'Scarab (probably made last week)', alexphoto: 'Photographs of Alexandria' };
  modal(`<div class="kicker">Your hand-bag</div><h2>What you carry</h2><ul class="bag">${all.map(k => `<li><b>${esc(ITEMS[k] ? ITEMS[k].name : extraNames[k] || k)}</b>${ITEMS[k] ? `<span>${esc(ITEMS[k].desc)}</span>` : ''}</li>`).join('')}</ul><p>English money: ${fmtGBP(S.cashGBP)} · American money: $${S.cashUSD.toFixed(2)} · World letter of credit: ${fmtGBP(S.credit)}${S.photos ? ' · photographs: ' + S.photos : ''}</p><button class="primary" data-close>Close</button>`);
}
function helpPanel() {
  modal(`<div class="kicker">How to play</div><h2>Around the world against the clock</h2><ul class="help">
  <li><b>The sailing board</b> lists every real departure from your port, with fares, travel time ranges and risks. Book one, then go aboard.</li>
  <li><b>Ports</b> can be walked in 3D: WASD or arrows to move, mouse to look (click to lock the pointer, Esc to free it), Shift to hurry, <b>E</b> at a red marker.</li>
  <li><b>At sea or on the line</b>, use Steam ahead to skip forward. Events stop the clock and ask for a decision.</li>
  <li><b>Each day at noon</b> on a long leg, the noon card posts the day's run and asks how you spend the day: write, rest or mix with the passengers. Tick the box to make a choice your routine; the travel bar shows it, and a click cancels it.</li>
  <li><b>Ports of call</b>: the P&O mail steamer calls at Gibraltar and Malta. Go ashore and walk the town, but be back at the gangway before she sails. Trains halt at junctions such as Ogden and Winnipeg.</li>
  <li><b>Telegraph</b> your stories home. Readership opens doors; cables cost money by the word.</li>
  <li><b>The pledge</b> meter falls when you charter trains or bribe your way through. Rival papers notice.</li>
  <li><b>Money</b>: English gold and notes work everywhere. American money loses value in the East. The World's letter of credit pays fares.</li>
  <li><b>M</b> toggles the chart. The game saves itself in this browser.</li>
  <li><b>Graphics</b>: High suits a gaming laptop; Low halves the crowds and the shadow detail for slower machines. Press <b>G</b> to switch. Ports rebuild with the new setting on your next visit.</li></ul><button id="gq">Graphics: ${W3.quality() === 'low' ? 'Low' : 'High'}</button> <button class="primary" data-close>Close</button>`);
  $('#gq').onclick = () => { toggleQuality(); $('#gq').textContent = 'Graphics: ' + (W3.quality() === 'low' ? 'Low' : 'High'); };
}
function toggleQuality() { W3.setQuality(W3.quality() === 'low' ? 'high' : 'low'); toast('Graphics: ' + (W3.quality() === 'low' ? 'Low' : 'High')); }

// ---------- frame and resume ----------
function frame(dt) {
  if (paused || !S) return;
  if (view === 'port3d' && shore) { S.clock += dt * timeScalePort * 1000; shoreTick(); }
  else if (view === 'port3d') { S.clock += dt * timeScalePort * 1000; if (S.ticket && S.ticket.leg && S.clock > S.ticket.utc + 5 * 60000) { W3.stop(); setView('map'); renderBoard(); checkTicketMissed(); return; } }
  if (view === 'travel' || view === 'chart') travelTick(dt);
  hudTimer += dt; lightTimer += dt;
  if (hudTimer > 0.25) { hudTimer = 0; updateHUD(); if (view === 'chart') drawMap($('#mapcv')); }
  if (lightTimer > 1.5 && (view === 'port3d' || view === 'travel')) { lightTimer = 0; const p = localParts(S.clock, curTZ()); W3.setTime(p.h + p.mi / 60); }
}
let chartRAF = null;
function chartLoop(ts) { if (view !== 'chart') { chartRAF = null; return; } const now = performance.now(); const dt = Math.min(0.05, (now - (chartLoop.last || now)) / 1000); chartLoop.last = now; frame(dt); chartRAF = requestAnimationFrame(chartLoop); }
function resume() {
  if (S.trip) { enterTravelScene(); } else arriveScreen();
}
function toggleChart() {
  if (view === 'port3d') { leavePort3D(); return; }
  if (view === 'map' && !S.trip) { enterPort3D(); return; }
  if (view === 'travel') { W3.stop(); setView('chart'); $('#board').innerHTML = `<div class="bhead"><h2>${S.trip.mode === 'ship' ? 'At sea' : 'On the line'}</h2><div class="bsub">${esc(legById(S.trip.leg).carrier)}</div></div><div class="rivalnote">${S.revealed ? rivalLine() : ''}</div><div class="acts"><button class="primary" id="backdeck">Back to the ${S.trip.mode === 'ship' ? 'deck' : 'compartment'}</button></div>`; $('#backdeck').onclick = () => enterTravelScene(); chartLoop.last = performance.now(); if (!chartRAF) chartRAF = requestAnimationFrame(chartLoop); return; }
  if (view === 'chart') { enterTravelScene(); }
}

function boot() {
  W3.init($('#view3d'));
  W3.onFrame(frame);
  W3.onNear(v => { const p = $('#prompt'); if (v && (view === 'port3d' || view === 'travel')) { p.hidden = false; p.innerHTML = `<b>E</b> ${esc(v.label)}`; } else p.hidden = true; });
  W3.onInteract(v => { if (view === 'travel' && v.key === 'saloon') { W3.buildSaloon({ carrier: legById(S.trip.leg).carrier, sea: 0.2 }); return; } if (view === 'travel' && v.key === 'deckdoor') { enterTravelScene(); return; } if (view === 'travel' && v.key === 'cabin') { W3.buildCabin({ sea: 0.25 }); return; } if (view === 'travel' && v.key === 'rest') { S.health = Math.min(100, S.health + (hasItem('gown') ? 12 : 8)); S.clock = Math.min(S.trip.arrive - 60000, S.clock + 4 * H); const nx = nextInterrupt(S.trip); if (S.clock > nx) S.clock = nx - 60000; toast('You rest four hours in your berth.'); updateHUD(); return; } if (view === 'travel' && v.key.startsWith('npc')) return npcTalk(v); if (view === 'port3d') onVenue(v); });
  $('#prompt').addEventListener('click', () => W3.interactNear());
  $('#b-map').onclick = toggleChart; $('#b-bag').onclick = bagPanel; $('#b-file').onclick = telegraphOffice; $('#b-help').onclick = helpPanel;
  $('#tb-ff').onclick = toggleFF; $('#tb-chart').onclick = toggleChart; $('#tb-rt').onclick = () => { if (S.trip && S.routine) { delete S.routine[S.trip.mode]; toast('Daily routine cancelled. The noon card will ask again.'); updateTravelBar(); save(); } };
  window.addEventListener('keydown', e => {
    if (!S || view === 'title' || view === 'pack' || view === 'end') return;
    if (!$('#modal').hidden) { if (e.code === 'Escape') { const c = $('#modal [data-close]'); if (c) c.click(); } return; }
    if (e.code === 'KeyM') toggleChart();
    if (e.code === 'KeyG') toggleQuality();
    if (e.code === 'Space' && (view === 'travel' || view === 'chart')) { e.preventDefault(); toggleFF(); }
  });
  window.addEventListener('resize', () => { if (view === 'map' || view === 'chart') drawMap($('#mapcv')); });
  window.__bly = { get S() { return S; }, get view() { return view; }, allDepartures, book, goAboard, toggleFF, enterPort3D, leavePort3D, renderBoard, legById, speed(x) { DEBUG_SPEED = x; }, noon: () => fireNoon(), trip: (id, utc) => { const L = legById(id); S.node = L.from; S.ticket = null; if (utc) S.clock = utc; startTrip(L, S.clock); }, stopNow: () => { const st = S.trip && (S.trip.stops || []).find(x => !x.done); if (st) { S.clock = st.at; fireStop(st); } }, get shore() { return shore; }, cam: (...a) => W3.debugCam(...a), lineup: (f) => W3.debugLineup(f), nan: () => W3.debugNaN(), info: () => W3.debugInfo(), quality: (q) => W3.setQuality(q), pick: (x, y) => W3.debugPick(x, y), porters: () => W3.debugPorters(), police: () => W3.debugPolice(), office: (k) => enterOffice(k, { x: 0, z: 16 }), saloon: () => W3.buildSaloon({ carrier: 'P&O', sea: 0.2 }), cabin: () => W3.buildCabin({ sea: 0.2 }), rain(x) { DEBUG_RAIN = x; }, snow(x) { DEBUG_SNOW = x; }, ship(c) { DEBUG_SHIP = c; }, storm: (o) => W3.buildDeck(Object.assign({ carrier: 'O&O', sea: 0.8, storm: true, hour: 15, funnels: 1, people: [] }, o)), train: (o) => W3.buildTrain(Object.assign({ carrier: 'x', hour: 11, speed: 18 }, o)), summit: () => W3.toSummit(), descend: () => W3.fromSummit(), venue: (k) => onVenue({ key: k }) };
  showTitle();
}
boot();
