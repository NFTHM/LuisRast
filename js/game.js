/* LuisRast – Spielablauf, Menüs, Steuerung */
(function () {
  'use strict';
  const L = window.LUIS, P = L.physics, D = L.draw, A = L.audio;
  const { SEG, ROAD, MAXV, CAM_H, CAM_DEPTH, PLAYER_Z, HORIZON } = P;
  const $ = (id) => document.getElementById(id);
  const cv = $('view'), ctx = cv.getContext('2d', { alpha: false });
  const clamp = P.clamp, lerp = (a, b, t) => a + (b - a) * t;
  const DRAW = 210, CAR_W = 880;

  /* ================= Speicherstand (nur lokal im Browser) ================= */
  const KEY = 'luisrast.save.v1';
  const defaults = () => ({ settings: { auto: true, assist: true, sound: true, sens: 1 },
    car: { model: 'funke', color: '#e63946', stripe: '#ffd60a', number: 7 }, best: {} });
  function loadSave() {
    const d = defaults();
    try { const r = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (r) { Object.assign(d.settings, r.settings); Object.assign(d.car, r.car); Object.assign(d.best, r.best); } } catch (e) {}
    return d;
  }
  let save = loadSave();
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) {} };

  const trackDef = (id) => L.TRACKS.find((t) => t.id === id);
  const carDef = (id) => L.CARS.find((c) => c.id === id) || L.CARS[0];
  const medalOf = (def, sec) => (sec == null ? 0 : sec <= def.par.gold ? 3 : sec <= def.par.silver ? 2 : sec <= def.par.bronze ? 1 : 0);
  const points = () => L.TRACKS.reduce((a, t) => a + medalOf(t, save.best[t.id]), 0);
  const maxPoints = () => L.TRACKS.length * 3;
  const fmt = (s) => { const m = Math.floor(s / 60); return m + ':' + (s - m * 60).toFixed(2).padStart(5, '0'); };
  const MEDAL_NAME = ['', 'Bronze', 'Silber', 'Gold'];

  /* ================= Zustand ================= */
  const st = { screen: 'menu', mode: 'demo', trackId: L.TRACKS[0].id, track: null, run: null, demo: null, cd: 0, cdShown: 99,
    bg: 0, hudT: 0, finT: 0, prevMode: null, shown: false };
  const pad = { gas: false, brake: false }, keys = {};
  const wheel = { id: null, rot: 0, last: 0, cx: 0, cy: 0 };

  /* ================= Größe / Overlay ================= */
  let halftone = null;
  function resize() {
    const w = innerWidth, h = innerHeight;
    const q = Math.min(window.devicePixelRatio || 1, Math.sqrt(1.4e6 / (w * h)), 1.6);
    cv.width = Math.round(w * q); cv.height = Math.round(h * q); D.q = q;
    halftone = D.halftone(cv.width, cv.height);
  }
  addEventListener('resize', resize); resize();

  /* ================= Bildschirme ================= */
  const SCREENS = ['menu', 'tracks', 'garage', 'settings', 'pause', 'result'];
  function show(name) {
    st.screen = name;
    SCREENS.forEach((n) => $('s-' + n).classList.toggle('hidden', n !== name));
    const racing = name === null;
    $('hud').classList.toggle('hidden', !racing); $('controls').classList.toggle('hidden', !racing);
    if (name === 'menu') refreshMenu();
    if (name === 'tracks') buildTracks();
    if (name === 'garage') refreshGarage();
    if (name === 'settings') refreshSettings();
  }
  document.querySelectorAll('[data-back]').forEach((b) => b.addEventListener('click', () => { A.click(); show('menu'); }));
  function btn(id, fn) { $(id).addEventListener('click', () => { A.init(); A.click(); fn(); }); }

  /* ---------- Menü ---------- */
  function refreshMenu() {
    $('mTrophies').innerHTML = D.cupSVG(3, 40) + '<b>' + points() + ' / ' + maxPoints() + '</b>';
  }
  btn('mPlay', () => show('tracks'));
  btn('mGarage', () => show('garage'));
  btn('mSettings', () => show('settings'));

  /* ---------- Streckenauswahl ---------- */
  function buildTracks() {
    const box = $('trackCards'); box.innerHTML = '';
    const pts = points(); let target = null;
    L.TRACKS.forEach((t) => {
      const best = save.best[t.id], m = medalOf(t, best), locked = pts < t.unlock;
      const c = document.createElement('div'); c.className = 'card' + (locked ? ' locked' : '');
      const pv = document.createElement('canvas'); pv.width = 320; pv.height = 180; D.preview(pv, t.theme); c.appendChild(pv);
      const body = document.createElement('div'); body.className = 'c-body';
      body.innerHTML = '<b>' + t.name + '</b><span class="stars">' + '★'.repeat(t.level) + '☆'.repeat(5 - t.level) + '</span>' +
        '<small>' + t.blurb + '</small><span class="best">' + (best ? '⏱ ' + fmt(best) : '⏱ –') + '</span>' +
        '<span class="cups">' + [1, 2, 3].map((k) => D.cupSVG(m >= k ? k : 0, 30)).join('') + '</span>';
      c.appendChild(body);
      if (locked) { const l = document.createElement('div'); l.className = 'lock'; l.innerHTML = '🔒<span>noch ' + (t.unlock - pts) + ' Pokal-Punkt' + (t.unlock - pts > 1 ? 'e' : '') + '</span>'; c.appendChild(l); }
      c.addEventListener('click', () => { A.init(); if (locked) { A.beep(); return; } A.click(); startRace(t.id); });
      box.appendChild(c);
      if (!locked && m < 3 && !target) target = c;
    });
    // zur nächsten Strecke mit noch fehlendem Gold-Pokal scrollen
    if (target) setTimeout(() => { box.scrollLeft = target.offsetLeft - box.clientWidth / 2 + target.offsetWidth / 2; }, 0);
  }

  /* ---------- Garage ---------- */
  const pvCtx = $('carPreview').getContext('2d');
  let gIndex = 0;
  function refreshGarage() {
    gIndex = Math.max(0, L.CARS.findIndex((c) => c.id === save.car.model));
    updateGarageUI();
  }
  function updateGarageUI() {
    const c = L.CARS[gIndex], pts = points(), locked = pts < c.unlock;
    $('carName').textContent = c.name;
    $('carDesc').textContent = locked ? '🔒 noch ' + (c.unlock - pts) + ' Pokal-Punkte' : c.desc;
    const bar = (v, lo, hi) => '<i><u style="width:' + Math.round(((v - lo) / (hi - lo)) * 100) + '%"></u></i>';
    $('carStats').innerHTML = '<span>Tempo</span>' + bar(c.maxSpeed, 0.9, 1.15) + '<span>Start</span>' + bar(c.accel, 0.9, 1.25) + '<span>Lenkung</span>' + bar(c.grip, 0.9, 1.2);
    $('colorSw').innerHTML = ''; $('stripeSw').innerHTML = '';
    L.CAR_COLORS.forEach((col) => { const s = document.createElement('div'); s.className = 'sw' + (col === save.car.color ? ' sel' : ''); s.style.background = col;
      s.onclick = () => { A.click(); save.car.color = col; persist(); updateGarageUI(); }; $('colorSw').appendChild(s); });
    L.STRIPE_COLORS.forEach((col) => { const s = document.createElement('div'); s.className = 'sw' + (col === save.car.stripe ? ' sel' : ''); s.style.background = col;
      s.onclick = () => { A.click(); save.car.stripe = col; persist(); updateGarageUI(); }; $('stripeSw').appendChild(s); });
    $('numVal').textContent = save.car.number;
    if (!locked) { save.car.model = c.id; persist(); }
  }
  btn('carPrev', () => { gIndex = (gIndex + L.CARS.length - 1) % L.CARS.length; updateGarageUI(); });
  btn('carNext', () => { gIndex = (gIndex + 1) % L.CARS.length; updateGarageUI(); });
  btn('numMinus', () => { save.car.number = save.car.number <= 1 ? 99 : save.car.number - 1; persist(); $('numVal').textContent = save.car.number; });
  btn('numPlus', () => { save.car.number = save.car.number >= 99 ? 1 : save.car.number + 1; persist(); $('numVal').textContent = save.car.number; });
  function drawPreview(t) {
    const W = 560, H = 380, c = L.CARS[gIndex], locked = points() < c.unlock;
    const g = pvCtx.createRadialGradient(W / 2, H * 0.6, 20, W / 2, H * 0.6, W * 0.7);
    g.addColorStop(0, '#ffe66d'); g.addColorStop(1, '#ff9a3c'); pvCtx.fillStyle = g; pvCtx.fillRect(0, 0, W, H);
    pvCtx.fillStyle = 'rgba(20,17,26,.18)';
    for (let i = 0; i < 40; i++) { const a = i / 40 * 6.2832 + t * 0.2; pvCtx.beginPath(); pvCtx.moveTo(W / 2, H * 0.6); pvCtx.lineTo(W / 2 + Math.cos(a) * 700, H * 0.6 + Math.sin(a) * 700); pvCtx.lineTo(W / 2 + Math.cos(a + 0.07) * 700, H * 0.6 + Math.sin(a + 0.07) * 700); pvCtx.fill(); }
    pvCtx.fillStyle = '#6a6e78'; pvCtx.fillRect(0, H * 0.86, W, H * 0.14);
    D.q = 1; D.car(pvCtx, W / 2, H * 0.9 + Math.sin(t * 3) * 3, 380, c, { color: save.car.color, stripe: save.car.stripe, number: save.car.number, steer: Math.sin(t) * 0.6, sp: 0.4 });
    if (locked) { pvCtx.fillStyle = 'rgba(20,17,26,.6)'; pvCtx.fillRect(0, 0, W, H); pvCtx.fillStyle = '#fff'; pvCtx.font = '90px sans-serif'; pvCtx.textAlign = 'center'; pvCtx.fillText('🔒', W / 2, H * 0.55); }
    D.q = cv.width / innerWidth;
  }

  /* ---------- Einstellungen ---------- */
  const TOGGLES = [
    ['setAuto', 'auto', 'Automatik-Gas', 'Das Auto beschleunigt von allein – nur lenken und bremsen'],
    ['setAssist', 'assist', 'Lenkhilfe', 'Kurven ziehen das Auto weniger nach außen'],
    ['setSound', 'sound', 'Ton', 'Motorsurren und Effekte']
  ];
  function refreshSettings() {
    TOGGLES.forEach(([id, key, name, sub]) => { const e = $(id); e.classList.toggle('on', !!save.settings[key]);
      e.innerHTML = '<span>' + name + '<small>' + sub + '</small></span><span class="sw-state">' + (save.settings[key] ? 'AN' : 'AUS') + '</span>'; });
    $('setSens').value = save.settings.sens;
  }
  TOGGLES.forEach(([id, key]) => $(id).addEventListener('click', () => { A.init(); save.settings[key] = !save.settings[key]; persist(); applySettings(); refreshSettings(); A.click(); }));
  $('setSens').addEventListener('input', (e) => { save.settings.sens = parseFloat(e.target.value); persist(); });
  let resetArm = 0;
  $('setReset').addEventListener('click', () => {
    if (performance.now() - resetArm < 3000) { save = defaults(); $('bkText').value = ''; bkMsg('', true); persist(); applySettings(); refreshSettings(); $('setReset').textContent = 'Fortschritt löschen'; resetArm = 0; }
    else { resetArm = performance.now(); $('setReset').textContent = 'Wirklich löschen? Nochmal tippen'; }
  });
  /* ---------- Sichern / Laden (Code zum Kopieren) ---------- */
  const PREFIX = 'LR1.';
  const isHex = (v) => typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v);
  function exportCode() { return PREFIX + btoa(unescape(encodeURIComponent(JSON.stringify(save)))); }
  function importCode(code) {
    code = (code || '').trim().replace(/\s+/g, '');
    if (code.indexOf(PREFIX) !== 0) throw new Error('Das ist kein LuisRast-Code.');
    const r = JSON.parse(decodeURIComponent(escape(atob(code.slice(PREFIX.length)))));
    const d = defaults();
    if (r.settings) { for (const k of ['auto', 'assist', 'sound']) if (typeof r.settings[k] === 'boolean') d.settings[k] = r.settings[k];
      if (typeof r.settings.sens === 'number') d.settings.sens = clamp(r.settings.sens, 0.6, 1.6); }
    if (r.car) { if (L.CARS.some((c) => c.id === r.car.model)) d.car.model = r.car.model;
      if (isHex(r.car.color)) d.car.color = r.car.color; if (isHex(r.car.stripe)) d.car.stripe = r.car.stripe;
      if (Number.isInteger(r.car.number)) d.car.number = clamp(r.car.number, 1, 99); }
    if (r.best) L.TRACKS.forEach((t) => { const v = r.best[t.id]; if (typeof v === 'number' && v > 20 && v < 3600) d.best[t.id] = v; });
    return d;
  }
  const bkMsg = (t, ok) => { $('bkMsg').textContent = t; $('bkMsg').style.color = ok ? '#1a8a4a' : '#c1272d'; };
  $('bkExport').addEventListener('click', () => {
    A.click(); const t = $('bkText'); t.value = exportCode(); t.focus(); t.select();
    let copied = false; try { copied = document.execCommand('copy'); } catch (e) {}
    if (navigator.clipboard) navigator.clipboard.writeText(t.value).then(() => bkMsg('Code kopiert! Zum Beispiel in eine Notiz einfügen.', true), () => {});
    bkMsg(copied ? 'Code kopiert! Zum Beispiel in eine Notiz einfügen.' : 'Code erzeugt – bitte markieren und kopieren.', true);
  });
  $('bkImport').addEventListener('click', () => {
    A.click();
    try {
      const d = importCode($('bkText').value);
      const n = Object.keys(d.best).length;
      save = d; persist(); applySettings(); refreshSettings();
      bkMsg('Geladen! (' + n + ' Strecke' + (n === 1 ? '' : 'n') + ' mit Bestzeit)', true);
    } catch (e) { bkMsg(e.message && e.message.indexOf('LuisRast') >= 0 ? e.message : 'Der Code ist ungültig oder unvollständig.', false); }
  });

  function applySettings() { document.body.classList.toggle('auto', !!save.settings.auto); A.setEnabled(!!save.settings.sound); }
  applySettings();

  /* ================= Steuerung ================= */
  const wheelEl = $('wheel'), wheelImg = $('wheelImg'), MAXR = 3.0, FULL = 2.4;   // FULL = Drehwinkel (rad) für vollen Lenkeinschlag, ca. 137°
  wheelEl.addEventListener('pointerdown', (e) => {
    e.preventDefault(); if (wheel.id !== null) return; wheel.id = e.pointerId;
    try { wheelEl.setPointerCapture(e.pointerId); } catch (_) {}
    const r = wheelEl.getBoundingClientRect(); wheel.cx = r.left + r.width / 2; wheel.cy = r.top + r.height / 2;
    wheel.last = Math.atan2(e.clientY - wheel.cy, e.clientX - wheel.cx);
  });
  wheelEl.addEventListener('pointermove', (e) => {
    if (e.pointerId !== wheel.id) return; e.preventDefault();
    const a = Math.atan2(e.clientY - wheel.cy, e.clientX - wheel.cx); let d = a - wheel.last;
    if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI;
    wheel.last = a; wheel.rot = clamp(wheel.rot + d, -MAXR, MAXR);
  });
  const wheelUp = (e) => { if (e.pointerId === wheel.id) wheel.id = null; };
  wheelEl.addEventListener('pointerup', wheelUp); wheelEl.addEventListener('pointercancel', wheelUp);
  function pedal(id, key) {
    const el = $(id);
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch (_) {} pad[key] = true; el.classList.add('down'); });
    const up = () => { pad[key] = false; el.classList.remove('down'); };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('lostpointercapture', up);
  }
  pedal('pedGas', 'gas'); pedal('pedBrake', 'brake');
  document.addEventListener('contextmenu', (e) => e.preventDefault());
  document.addEventListener('touchmove', (e) => { if (st.screen === null) e.preventDefault(); }, { passive: false });
  const KMAP = { ArrowLeft: 'left', a: 'left', A: 'left', ArrowRight: 'right', d: 'right', D: 'right', ArrowUp: 'up', w: 'up', W: 'up', ArrowDown: 'down', s: 'down', S: 'down', ' ': 'down' };
  addEventListener('keydown', (e) => { if (KMAP[e.key]) { keys[KMAP[e.key]] = true; if (st.screen === null) e.preventDefault(); } if (e.key === 'Escape' || e.key === 'p') togglePause(); });
  addEventListener('keyup', (e) => { if (KMAP[e.key]) keys[KMAP[e.key]] = false; });

  function readInput() {
    const steer = clamp(wheel.rot / FULL * save.settings.sens + (keys.right ? 1 : 0) - (keys.left ? 1 : 0), -1, 1);
    return { steer, gas: save.settings.auto || pad.gas || !!keys.up, brake: pad.brake || !!keys.down };
  }

  /* ================= Streckenkarte ================= */
  const mapCv = $('hMap'), mapCtx = mapCv.getContext('2d');
  function buildMap(track) {
    if (track.map) return track.map;
    const segs = track.segments, N = track.N, STEP = 6;
    let sumAbs = 0, sum = 0; for (const s of segs) { sumAbs += Math.abs(s.curve); sum += s.curve; }
    const k = 4 * Math.PI / Math.max(sumAbs, 1), raw = [];
    let x = 0, y = 0, cum = 0;
    for (let i = 0; i < N; i++) {
      cum += segs[i].curve;
      const th = k * cum + (2 * Math.PI - k * sum) * (i / N);   // Kurven nachzeichnen, Schleife schließen
      x += Math.sin(th); y -= Math.cos(th);
      if (i % STEP === 0) raw.push([x, y]);
    }
    const ex = x, ey = y, pts = raw.map((p, j) => [p[0] - ex * (j * STEP / N), p[1] - ey * (j * STEP / N)]);
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; pts.forEach((p) => { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); });
    const W = mapCv.width, H = mapCv.height, pad = 22, sc = Math.min((W - pad * 2) / (x1 - x0 || 1), (H - pad * 2) / (y1 - y0 || 1));
    const ox = (W - (x1 - x0) * sc) / 2 - x0 * sc, oy = (H - (y1 - y0) * sc) / 2 - y0 * sc;
    const sp = pts.map((p) => [p[0] * sc + ox, p[1] * sc + oy]);
    const off = document.createElement('canvas'); off.width = W; off.height = H; const c = off.getContext('2d');
    c.lineJoin = 'round'; c.lineCap = 'round';
    const path = () => { c.beginPath(); sp.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.closePath(); };
    path(); c.strokeStyle = '#14111a'; c.lineWidth = 15; c.stroke();
    path(); c.strokeStyle = '#ffd60a'; c.lineWidth = 8; c.stroke();
    const s0 = sp[Math.floor(track.lineIdx / STEP) % sp.length];
    c.fillStyle = '#fff'; c.strokeStyle = '#14111a'; c.lineWidth = 4; c.beginPath(); c.rect(s0[0] - 8, s0[1] - 8, 16, 16); c.fill(); c.stroke();
    return (track.map = { sp, STEP, img: off });
  }
  function drawMap(run, track) {
    const m = buildMap(track), n = m.sp.length;
    const f = (((run.dist + PLAYER_Z) / SEG) % track.N) / m.STEP, j = Math.floor(f) % n, a = m.sp[j], b = m.sp[(j + 1) % n], t = f - Math.floor(f);
    mapCtx.clearRect(0, 0, mapCv.width, mapCv.height); mapCtx.drawImage(m.img, 0, 0);
    mapCtx.fillStyle = '#e63946'; mapCtx.strokeStyle = '#14111a'; mapCtx.lineWidth = 5;
    mapCtx.beginPath(); mapCtx.arc(lerp(a[0], b[0], t), lerp(a[1], b[1], t), 11, 0, 6.2832); mapCtx.fill(); mapCtx.stroke();
  }

  /* ================= Rennablauf ================= */
  function popup(text, cls) {
    const d = document.createElement('div'); d.className = 'pop ' + (cls || ''); d.textContent = text;
    d.style.left = 12 + Math.random() * 40 + '%'; d.style.top = 14 + Math.random() * 14 + '%'; d.style.setProperty('--r', (Math.random() * 16 - 8) + 'deg');
    $('popups').appendChild(d); setTimeout(() => d.remove(), 1000);
  }
  function countdownText(t) {
    const el = $('countdown'); el.textContent = t; el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
    setTimeout(() => el.classList.remove('show'), 950);
  }

  function startRace(id) {
    A.init(); applySettings();
    st.trackId = id; st.track = L.getTrack(id); st.run = P.newRun(); st.mode = 'countdown'; st.cd = 3.4; st.cdShown = 99; st.bg = 0; st.fin = null;
    show(null); A.engine(true);
    const def = trackDef(id), m = medalOf(def, save.best[id]), next = m >= 3 ? 3 : m + 1;
    $('hGoalLabel').textContent = MEDAL_NAME[next].toUpperCase() + ' UNTER'; $('hGoal').textContent = fmt(def.par[['', 'bronze', 'silver', 'gold'][next]]);
    $('hTime').textContent = fmt(0); $('hProgBar').style.width = '0'; drawMap(st.run, st.track);
    wheel.rot = 0;
  }
  function stopRace(toScreen) {
    A.engine(false); st.mode = 'demo'; st.demo = null; show(toScreen);
  }
  function togglePause() {
    if (st.mode === 'race' || st.mode === 'countdown') { st.prevMode = st.mode; st.mode = 'paused'; A.engine(false); show('pause'); }
    else if (st.mode === 'paused') resumeRace();
  }
  function resumeRace() { st.mode = st.prevMode; show(null); A.engine(true); }
  document.addEventListener('visibilitychange', () => { if (document.hidden) togglePause(); });
  $('btnPause').addEventListener('click', () => { A.click(); togglePause(); });
  btn('pResume', resumeRace);
  btn('pRestart', () => startRace(st.trackId));
  btn('pMenu', () => stopRace('menu'));
  btn('rAgain', () => startRace(st.trackId));
  btn('rMenu', () => stopRace('menu'));
  btn('rNext', () => { const i = L.TRACKS.findIndex((t) => t.id === st.trackId); const n = L.TRACKS[i + 1]; if (n && points() >= n.unlock) startRace(n.id); else stopRace('tracks'); });

  function finishRace() {
    const run = st.run, def = trackDef(st.trackId), sec = run.finishTime;
    const before = points(), prevBest = save.best[def.id], rec = prevBest == null || sec < prevBest;
    if (rec) { save.best[def.id] = sec; persist(); }
    const m = medalOf(def, sec), after = points();
    A.engine(false); A.finish(m);
    $('rTitle').textContent = m === 3 ? 'Super! Gold!' : m ? 'Geschafft!' : 'Im Ziel!';
    $('rMedal').innerHTML = D.cupSVG(m, 150);
    $('rTime').textContent = fmt(sec);
    const next = m >= 3 ? null : m + 1;
    $('rNote').innerHTML = (rec && prevBest != null ? '🎉 Neuer Rekord! ' : '') + (m ? MEDAL_NAME[m] + '-Pokal' : 'Noch kein Pokal') +
      (next ? '<br>Ziel: ' + MEDAL_NAME[next] + ' unter ' + fmt(def.par[['', 'bronze', 'silver', 'gold'][next]]) : '');
    const unlocks = [];
    L.CARS.forEach((c) => { if (c.unlock > before && c.unlock <= after) unlocks.push('🚗 Neues Auto: ' + c.name); });
    L.TRACKS.forEach((t) => { if (t.unlock > before && t.unlock <= after) unlocks.push('🏁 Neue Strecke: ' + t.name); });
    $('rUnlock').innerHTML = unlocks.join('<br>'); if (unlocks.length) setTimeout(() => A.unlock(), 700);
    const i = L.TRACKS.findIndex((t) => t.id === st.trackId), n = L.TRACKS[i + 1];
    $('rNext').classList.toggle('hidden', !(n && after >= n.unlock));
    show('result'); st.mode = 'demo';
  }

  /* ================= Update ================= */
  const nullCar = () => carDef(save.car.model);
  function update(dt) {
    const set = { assist: !!save.settings.assist };
    if (st.mode === 'demo') {
      if (!st.demo || st.demo.finished) { st.demo = P.newRun(); st.demo.speed = MAXV * 0.5; st.demo.dist = 200000; st.demo.pos = st.demo.dist % st.track.length; }
      const dcar = L.CARS[0];
      P.step(st.demo, P.bot(st.demo, st.track, dcar, set), dt, st.track, dcar, set);
      return;
    }
    const run = st.run, car = nullCar();
    if (st.mode === 'paused') return;
    const idle = { steer: 0, gas: false, brake: false };
    if (st.mode === 'countdown') {
      st.cd -= dt;
      const n = Math.ceil(st.cd - 0.4);
      if (n !== st.cdShown && n >= 0 && n <= 3) { st.cdShown = n; if (n > 0) { countdownText(n); A.beep(); } else { countdownText('LOS!'); A.go(); } }
      if (st.cd <= 0.4 && st.mode === 'countdown') st.mode = 'race';
      P.step(run, idle, dt, st.track, car, set); run.time = 0; run.dist = 0; run.pos = 0;
    }
    if (st.mode === 'race') {
      const evs = P.step(run, readInput(), dt, st.track, car, set);
      for (const e of evs) {
        if (e === 'boost') { popup('WUSCH!', 'blue'); A.boost(); }
        else if (e === 'hit') { popup('BUMM!', 'red'); A.crash(); }
        else if (e === 'finish') { st.mode = 'finishing'; st.finT = 0; countdownText('ZIEL!'); }
      }
    } else if (st.mode === 'finishing') {
      st.finT += dt;
      P.step(run, { steer: clamp(-run.x * 1.2, -1, 1), gas: false, brake: st.finT > 0.6 }, dt, st.track, car, set);
      if (st.finT > 2.4 || (st.finT > 1 && run.speed < 300)) finishRace();
    }
    // Lenkrad federt zurück
    if (wheel.id === null) wheel.rot *= Math.exp(-dt * 9);
    wheelImg.style.transform = 'rotate(' + wheel.rot + 'rad)';
    // Ton + Anzeige
    A.update(run.speed / (MAXV * car.maxSpeed), readInput().gas && st.mode === 'race', run.offroad, run.boost > 0);
    st.hudT -= dt;
    if (st.hudT <= 0) {
      st.hudT = 0.06;
      $('hTime').textContent = fmt(st.mode === 'race' || st.mode === 'finishing' ? Math.min(run.time, run.finished ? run.finishTime : run.time) : 0);
      $('hSpeed').textContent = Math.round(run.speed / MAXV * 200);
      const prog = clamp(run.dist / st.track.finishDist, 0, 1);
      $('hProgBar').style.width = prog * 100 + '%'; $('hProgCar').style.left = prog * 100 + '%';
      drawMap(run, st.track);
    }
  }

  /* ================= Zeichnen ================= */
  const proj = (p, camX, camY, camZ, W, H) => {
    p.camera.x = (p.world.x || 0) - camX; p.camera.y = p.world.y - camY; p.camera.z = p.world.z - camZ;
    p.screen.scale = CAM_DEPTH / p.camera.z;
    p.screen.x = Math.round(W / 2 + p.screen.scale * p.camera.x * W / 2);
    p.screen.y = Math.round(H * HORIZON - p.screen.scale * p.camera.y * H / 2);
    p.screen.w = Math.round(p.screen.scale * ROAD * W / 2);
  };

  function renderWorld(run, track, car, dt, driving) {
    const W = cv.width, H = cv.height, th = track.def.theme, segs = track.segments, N = track.N;
    const base = P.segAt(track, run.pos), basePct = (run.pos % SEG) / SEG;
    const pSeg = P.segAt(track, run.pos + PLAYER_Z), pPct = ((run.pos + PLAYER_Z) % SEG) / SEG;
    const playerY = lerp(pSeg.p1.world.y, pSeg.p2.world.y, pPct);
    const sp = run.speed / (MAXV * car.maxSpeed);
    st.bg += pSeg.curve * (run.speed * dt / SEG) * W * 0.0011;

    ctx.save();
    if (run.shake > 0) ctx.translate((Math.random() - 0.5) * W * 0.02 * (run.shake / 0.35), (Math.random() - 0.5) * H * 0.02);
    D.background(ctx, W, H, th, st.bg, HORIZON);

    let x = 0, dx = -(base.curve * basePct), maxy = H;
    const camX = run.x * ROAD, camY = CAM_H + playerY;
    for (let n = 0; n < DRAW; n++) {
      const seg = segs[(base.index + n) % N], looped = seg.index < base.index, zOff = looped ? track.length : 0;
      seg.clip = maxy; seg.fog = 1 - 1 / Math.exp((n / DRAW) * (n / DRAW) * 4.2);
      proj(seg.p1, camX - x, camY, run.pos - zOff, W, H);
      proj(seg.p2, camX - x - dx, camY, run.pos - zOff, W, H);
      x += dx; dx += seg.curve;
      const p1 = seg.p1.screen, p2 = seg.p2.screen;
      if (seg.p1.camera.z <= CAM_DEPTH || p2.y >= p1.y || p2.y >= maxy) continue;

      const alt = Math.floor(seg.index / 3) % 2, y1 = p1.y, y2 = p2.y, w1 = p1.w, w2 = p2.w, x1 = p1.x, x2 = p2.x;
      const r1 = w1 / 6, r2 = w2 / 6;
      ctx.fillStyle = th.grass[alt]; ctx.fillRect(0, y2, W, y1 - y2);
      D.poly(ctx, x1 - w1 - r1, y1, x1 - w1, y1, x2 - w2, y2, x2 - w2 - r2, y2, th.rumble[alt]);
      D.poly(ctx, x1 + w1 + r1, y1, x1 + w1, y1, x2 + w2, y2, x2 + w2 + r2, y2, th.rumble[alt]);
      D.poly(ctx, x1 - w1, y1, x1 + w1, y1, x2 + w2, y2, x2 - w2, y2, th.road[alt]);
      if (alt) { // Mittelstreifen
        const lw1 = w1 / 24, lw2 = w2 / 24;
        for (const k of [-1 / 3, 1 / 3]) D.poly(ctx, x1 + w1 * k - lw1, y1, x1 + w1 * k + lw1, y1, x2 + w2 * k + lw2, y2, x2 + w2 * k - lw2, y2, th.lane);
      }
      if (seg.boost) { // Boost-Pad
        const c = alt ? '#ffe600' : '#ff9d00';
        D.poly(ctx, x1 - w1 * 0.55, y1, x1 + w1 * 0.55, y1, x2 + w2 * 0.55, y2, x2 - w2 * 0.55, y2, c);
      }
      if (seg.line) { // Start-/Ziellinie (Schachbrett)
        for (let k = 0; k < 12; k++) if ((k + (seg.index & 1)) & 1) {
          const a = -1 + k / 6, b = a + 1 / 6;
          D.poly(ctx, x1 + w1 * a, y1, x1 + w1 * b, y1, x2 + w2 * b, y2, x2 + w2 * a, y2, '#14111a');
        }
      }
      // Tinten-Kontur an den Straßenrändern
      ctx.strokeStyle = D.INK; ctx.lineWidth = n < 60 ? 4 * D.q : 2 * D.q; ctx.beginPath();
      ctx.moveTo(x1 - w1 - r1, y1); ctx.lineTo(x2 - w2 - r2, y2); ctx.moveTo(x1 + w1 + r1, y1); ctx.lineTo(x2 + w2 + r2, y2); ctx.stroke();
      if (seg.fog > 0.01) { ctx.globalAlpha = seg.fog; ctx.fillStyle = th.haze; ctx.fillRect(0, y2, W, y1 - y2); ctx.globalAlpha = 1; }
      maxy = y1;
    }

    // Kulisse von hinten nach vorn
    for (let n = DRAW - 1; n >= 0; n--) {
      const seg = segs[(base.index + n) % N];
      if (!seg.sprites.length || seg.p1.camera.z < 150) continue;
      const sc = seg.p1.screen.scale;
      for (const s of seg.sprites) {
        const info = L.SPRITES[s.type], px = seg.p1.screen.x + sc * s.offset * ROAD * W / 2;
        D.sprite(ctx, s.type, px, seg.p1.screen.y, sc * info.w * W / 2, seg.clip, 1 - seg.fog * 0.95, { dir: s.offset > 0 ? -1 : 1, seed: s.seed });
      }
    }

    // Auto
    const carY = H * HORIZON - (CAM_DEPTH / PLAYER_Z) * lerp(pSeg.p1.camera.y, pSeg.p2.camera.y, pPct) * H / 2;
    const carW = (CAM_DEPTH / PLAYER_Z) * CAR_W * W / 2, bounce = driving ? Math.sin(performance.now() / 55) * sp * H * 0.0025 : 0;
    const steer = driving ? readInput().steer : 0;
    if (run.offroad && sp > 0.15) { // Staub
      ctx.fillStyle = th.grass[1];
      for (let i = 0; i < 8; i++) { const sd = i % 2 ? 1 : -1; ctx.globalAlpha = 0.7; ctx.beginPath();
        ctx.arc(W / 2 + sd * carW * (0.4 + Math.random() * 0.25), carY - Math.random() * carW * 0.25, carW * (0.04 + Math.random() * 0.06), 0, 6.2832); ctx.fill(); }
      ctx.globalAlpha = 1;
    }
    const cs = save.car;
    D.car(ctx, W / 2 + steer * W * 0.008, carY + bounce, carW, car, { color: cs.color, stripe: cs.stripe, number: cs.number, steer, sp: clamp(sp, 0, 1.2),
      braking: driving && (pad.brake || keys.down), boost: run.boost > 0 });
    ctx.restore();

    // Effekte über allem
    const strength = clamp((sp - 0.55) * 1.6, 0, 1) + (run.boost > 0 ? 0.5 : 0);
    if (strength > 0.02) D.speedLines(ctx, W, H, strength);
    ctx.drawImage(halftone, 0, 0);
  }

  let last = performance.now(), prevT = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000); last = now; if (!(dt > 0)) return;
    if (!st.track) st.track = L.getTrack(st.trackId);
    update(dt);
    if (st.mode === 'demo') { if (st.demo) renderWorld(st.demo, st.track, L.CARS[0], dt, false); }
    else renderWorld(st.run, st.track, nullCar(), st.mode === 'paused' ? 0 : dt, st.mode === 'race' || st.mode === 'finishing');
    if (st.mode === 'demo' && st.screen === 'garage') drawPreview(now / 1000);
  }

  // Start
  window.LUIS.game = { st, save: () => save, startRace, show, P };
  show('menu');
  requestAnimationFrame(frame);
})();
