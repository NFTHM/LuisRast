// Simuliert den Autopiloten auf allen Strecken -> Referenzzeiten für die Pokal-Grenzen.
// Aufruf: node tools/calibrate.js
require('../js/physics.js'); require('../js/cars.js'); require('../js/tracks.js');
const L = globalThis.LUIS, P = L.physics;
for (const def of L.TRACKS) {
  const track = L.getTrack(def.id);
  for (const car of [L.CARS[0], L.CARS[3]]) {
    const s = P.newRun(), set = { assist: true }; let t = 0, hits = 0, boosts = 0, off = 0;
    while (!s.finished && t < 600) {
      const ev = P.step(s, P.bot(s, track, car, set), 1 / 30, track, car, set);
      ev.forEach((e) => { if (e === 'hit') hits++; if (e === 'boost') boosts++; });
      if (s.offroad) off++;
      t += 1 / 30;
    }
    console.log(def.id.padEnd(10), car.id.padEnd(6), 'Segmente', track.N, 'Bot-Zeit', s.finishTime.toFixed(1) + 's',
      'Treffer', hits, 'Boosts', boosts, 'offroad-Frames', off);
  }
}
