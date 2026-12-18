/* LuisRast – Autos der Marke Luis8.
   Neues Auto: einfach einen Eintrag ergänzen.
   unlock = benötigte Pokal-Punkte (Bronze 1, Silber 2, Gold 3 pro Strecke). */
(function (root) {
  'use strict';
  const L = (root.LUIS = root.LUIS || {});
  L.CARS = [
    { id: 'funke', name: 'Luis8 Funke', desc: 'Der freche Allrounder', unlock: 0,
      maxSpeed: 1.00, accel: 1.00, grip: 1.00,
      shape: { cw1: 0.34, cw2: 0.25, ch: 0.22, wing: 'lip', dome: false } },
    { id: 'blitz', name: 'Luis8 Blitz', desc: 'Startet wie der Blitz', unlock: 3,
      maxSpeed: 1.00, accel: 1.18, grip: 1.08,
      shape: { cw1: 0.37, cw2: 0.30, ch: 0.17, wing: 'wing', dome: false } },
    { id: 'orbit', name: 'Luis8 Orbit', desc: 'Rund, schnell und wendig', unlock: 7,
      maxSpeed: 1.07, accel: 1.05, grip: 1.15,
      shape: { cw1: 0.36, cw2: 0.28, ch: 0.25, wing: 'lip', dome: true } },
    { id: 'komet', name: 'Luis8 Komet', desc: 'Das Superauto', unlock: 11,
      maxSpeed: 1.12, accel: 1.20, grip: 1.15,
      shape: { cw1: 0.33, cw2: 0.22, ch: 0.23, wing: 'big', dome: false } }
  ];
  L.CAR_COLORS = ['#e63946', '#ff7b00', '#ffd60a', '#2dd36f', '#00b4d8', '#3a5bff', '#9b5de5', '#ff5fa2', '#f1f1f1', '#2b2d42'];
  L.STRIPE_COLORS = ['#ffd60a', '#ffffff', '#14111a', '#00e5ff', '#ff3b30', '#2dd36f'];
})(typeof window !== 'undefined' ? window : globalThis);
