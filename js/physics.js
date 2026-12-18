/* LuisRast – Fahrphysik (ohne DOM, auch in Node nutzbar für tools/calibrate.js) */
(function (root) {
  'use strict';
  const L = (root.LUIS = root.LUIS || {});

  const SEG = 200;            // Länge eines Streckenabschnitts (Welt-Einheiten)
  const ROAD = 2000;          // halbe Straßenbreite
  const MAXV = 12000;         // Basis-Höchstgeschwindigkeit (Einheiten/s)
  const CAM_H = 1750;         // Kamerahöhe (höher = steilerer Blickwinkel)
  const HORIZON = 0.4;        // Horizont als Anteil der Bildhöhe (kleiner = mehr Straße sichtbar)
  const FOV = 100;
  const CAM_DEPTH = 1 / Math.tan(((FOV / 2) * Math.PI) / 180);
  const PLAYER_Z = CAM_H * CAM_DEPTH;
  const PLAYER_HW = 0.16;     // Halbbreite des Autos (in Straßenbreiten) für Kollisionen
  const STEER = 2.6;           // Lenkgeschwindigkeit
  const CENTRIF = 0.22;       // Fliehkraft in Kurven

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  function segAt(track, z) {
    const len = track.length;
    z = ((z % len) + len) % len;
    return track.segments[Math.floor(z / SEG)];
  }

  function newRun() {
    return { dist: 0, pos: 0, x: 0, speed: 0, boost: 0, hitCool: 0, shake: 0, time: 0,
             finished: false, finishTime: 0, offroad: false };
  }

  /* Ein Physik-Schritt. inp = {steer:-1..1, gas:bool, brake:bool}; set = {assist:bool} */
  function step(s, inp, dt, track, car, set) {
    const ev = [];
    const vmax = MAXV * car.maxSpeed;
    const oldDist = s.dist;
    s.time += dt;
    s.dist += s.speed * dt;
    s.pos = s.dist % track.length;

    const sp = s.speed / vmax;
    const seg = segAt(track, s.pos + PLAYER_Z);

    // Lenken (bei Stillstand kaum möglich) und Fliehkraft
    const slow = Math.min(1, s.speed / 300);
    s.x += inp.steer * STEER * car.grip * dt * Math.min(1, 0.25 + 0.75 * sp) * slow;
    s.x -= 2 * dt * sp * sp * seg.curve * CENTRIF * (set && set.assist ? 0.6 : 1);

    // Gas / Bremse / Ausrollen (E-Auto: sanftes Rekuperieren)
    const accel = (MAXV / 4) * car.accel * (s.boost > 0 ? 2.2 : 1);
    if (inp.gas) s.speed += accel * dt; else s.speed -= (MAXV / 9) * dt;
    if (inp.brake) s.speed -= MAXV * 0.9 * dt;

    // Neben der Straße wird man langsam
    s.offroad = Math.abs(s.x) > 1.12;
    if (s.offroad && s.speed > vmax * 0.35) s.speed -= MAXV * 0.7 * dt;

    // Boost
    if (s.boost > 0) s.boost = Math.max(0, s.boost - dt);
    const top = vmax * (s.boost > 0 ? 1.28 : 1);
    if (s.speed > top) s.speed = Math.max(top, s.speed - MAXV * 0.45 * dt);
    s.speed = Math.max(0, s.speed);
    s.x = clamp(s.x, -2.3, 2.3);

    // Alle überfahrenen Abschnitte prüfen (Boost-Pads, Hindernisse)
    s.hitCool = Math.max(0, s.hitCool - dt);
    s.shake = Math.max(0, s.shake - dt);
    const iOld = Math.floor((oldDist + PLAYER_Z) / SEG);
    const iNew = Math.floor((s.dist + PLAYER_Z) / SEG);
    for (let i = iOld; i <= iNew; i++) {
      const sg = track.segments[i % track.N];
      if (sg.boost && Math.abs(s.x) < 0.6) {
        if (s.boost <= 0) ev.push('boost');
        s.boost = 1.6;
      }
      if (s.hitCool <= 0) {
        for (const sp2 of sg.sprites) {
          if (!sp2.solid) continue;
          if (Math.abs(s.x - sp2.offset) < sp2.hw + PLAYER_HW) {
            s.speed *= sp2.slow;
            s.x = sp2.offset + (s.x < sp2.offset ? -1 : 1) * (sp2.hw + PLAYER_HW + 0.05);
            s.hitCool = 0.8;
            s.shake = 0.35;
            ev.push('hit');
            break;
          }
        }
      }
    }

    if (!s.finished && s.dist >= track.finishDist) {
      s.finished = true;
      s.finishTime = s.time - (s.dist - track.finishDist) / Math.max(s.speed, 1);
      ev.push('finish');
    }
    return ev;
  }

  /* Einfacher Autopilot: Demo im Hintergrund + Referenzzeit für die Pokal-Grenzen */
  function bot(s, track, car, set) {
    const sp = s.speed / (MAXV * car.maxSpeed);
    const z = s.pos + PLAYER_Z;
    const curve = segAt(track, z).curve * 0.5 + segAt(track, z + SEG * 10).curve * 0.5;
    const fac = Math.min(1, 0.25 + 0.75 * Math.max(sp, 0.2));
    const ff = (2 * sp * sp * curve * CENTRIF * (set && set.assist ? 0.6 : 1)) / (STEER * car.grip * fac);
    return { steer: clamp(ff - s.x * 1.5, -1, 1), gas: true, brake: false };
  }

  L.physics = { SEG, ROAD, MAXV, HORIZON, CAM_H, CAM_DEPTH, PLAYER_Z, PLAYER_HW, FOV, segAt, newRun, step, bot, clamp };
  if (typeof module !== 'undefined') module.exports = L.physics;
})(typeof window !== 'undefined' ? window : globalThis);
