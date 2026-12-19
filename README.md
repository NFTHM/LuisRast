# LuisRast – das E-Auto-Rennen

Ein Rennspiel für Tablets (ab 8 Jahren): Third-Person-Ansicht, Comic-Look, E-Autos der Fantasiemarke **Luis8**.
Einzelspieler auf Zeit, 7 Strecken (mit Streckenkarte), Pokale (Bronze/Silber/Gold), freischaltbare Autos und Strecken, Auto-Personalisierung.
Alles läuft **lokal im Browser** – keine Kosten, keine Server, keine Accounts. Der Spielstand liegt nur auf dem Gerät.

## Starten

**Am PC (zum Ausprobieren):** `index.html` per Doppelklick öffnen. Mit den Pfeiltasten (oder A/D) lenken, ↑/W Gas, ↓/S/Leertaste bremsen.

**Auf dem Tablet (iPad & Android):** Der Ordner wird vom PC im Heimnetz bereitgestellt:

```bash
cd LuisRast
python3 -m http.server 8080
```

Dann am Tablet (gleiches WLAN) im Browser `http://<IP-des-PCs>:8080` öffnen und das Tablet **quer** halten.
Tipp: Im Browser „Zum Home-Bildschirm" wählen – dann startet das Spiel ohne Adressleiste im Vollbild.
(Der Server muss nur beim Laden laufen; der Spielstand bleibt auf dem Tablet.)

## Steuerung
- **Lenkrad** links: mit dem Finger drehen (für vollen Einschlag ca. ⅜ Umdrehung), beim Loslassen federt es zurück. Die Empfindlichkeit lässt sich in den Einstellungen ändern.
- **Bremse / Gas** rechts. Standard ist **Automatik-Gas** (Einstellungen), dann gibt es nur die Bremse.
- Gelbe Pads auf der Straße = **Boost**. Neben der Straße und an Bäumen/Pylonen wird man langsam.

## Spielstand sichern
Der Spielstand liegt nur lokal im Browser (`localStorage`). Unter *Einstellungen → Spielstand sichern* erzeugt **„Code erzeugen"** einen
Text (beginnt mit `LR1.`), den man z. B. in eine Notiz kopiert. Mit **„Code laden"** wird er auf diesem oder einem anderen Gerät wieder eingespielt.

## Pokale & Freischaltungen
Pro Strecke gibt es Bronze (1 Punkt), Silber (2) und Gold (3). Die Punkte schalten frei:

| Punkte | Freigeschaltet |
|---|---|
| 1 | Strecke „Dünen-Canyon" |
| 3 | Strecke „Urwald-Trail", Auto „Luis8 Blitz" |
| 6 | Strecke „Eis-Pass" |
| 7 | Auto „Luis8 Orbit" |
| 9 | Strecke „Neon-Stadt" (Nachtfahrt) |
| 11 | Auto „Luis8 Komet" |
| 12 | Strecke „Vulkan-Krater" (sehr schwer) |
| 16 | Strecke „Kosmos-Kurs" (die härteste, von 18 möglichen Punkten braucht man 16) |

## Projektaufbau
```
index.html          Seite mit allen Menüs
css/style.css       Comic-Oberfläche
js/physics.js       Fahrphysik (ohne DOM); hier auch Kamerahöhe `CAM_H` und Horizont `HORIZON` (Blickwinkel)
js/tracks.js        Strecken + Kulissen  <-- hier neue Strecken
js/cars.js          Autos + Farben       <-- hier neue Autos
js/draw.js          Zeichnen im Comic-Stil (Auto, Bäume, Hintergrund …)
js/audio.js         Synthetischer Ton (E-Motor, Effekte) – keine Audiodateien
js/game.js          Spielablauf, Menüs, Steuerung, Speicherstand
tools/calibrate.js  Simuliert einen Autopiloten und gibt Referenzzeiten aus
```

## Neue Strecke bauen
In `js/tracks.js` einen weiteren Eintrag in `L.TRACKS` ergänzen. Beispiel:

```js
{
  id: 'stadt', name: 'Neon-Stadt', blurb: 'Kurz & knackig', level: 2, unlock: 6,   // unlock = nötige Pokal-Punkte
  scale: 4, seed: 5,                                  // scale = Streckenlänge, seed = Zufall für die Kulisse
  par: { gold: 150, silver: 170, bronze: 200 },       // Pokal-Zeiten in Sekunden
  theme: { /* Farben wie bei den vorhandenen Strecken kopieren und ändern */ },
  decor: [ { type: 'tree', every: 8, jitter: 3, min: 1.4, max: 3 } ],   // Kulisse links/rechts
  build(b) {
    b.straight(80);          // gerade
    b.curve(100, 3);         // Kurve (+ rechts, − links; 1 sanft … 5 eng)
    b.hill(90, 30);          // Hügel hoch (negativ = runter)
    b.sCurve(80, 2.5);       // S-Kurve
    b.pad(10);               // Boost-Pad an dieser Stelle
    b.cone(-0.5);            // Pylone (−1 links … 1 rechts)
  }
}
```
Danach `node tools/calibrate.js` ausführen: Es zeigt die Rundenzeit eines Autopiloten – daraus die `par`-Zeiten ableiten
(Gold ≈ +12 %, Silber ≈ +28 %, Bronze ≈ +50 %). Neue Kulissen-Objekte (`L.SPRITES` in `tracks.js` + Zeichenfunktion in `js/draw.js`) sind genauso leicht ergänzt.
