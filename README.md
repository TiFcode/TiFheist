# TiFheist — Muzeul Nopții 3D
[Joacă](https://tifcode.github.io/TiFheist/) · [Toate jocurile TiFgames](https://tifcode.github.io/TiFgames/)

Joc 3D de furișat third-person, realizat cu Three.js r160 (iluminare PBR cu RoomEnvironment, umbre soft, ACES tone mapping). Fură cele șase comori din vitrinele Muzeului Nopții și scapă pe ieșirea de incendiu, ferindu-te de paznici, camerele de supraveghere și lasere.

Scorul include valoarea comorilor, bonus de timp și bonus de furișare. Recordul se salvează în browser.

## Dacă te prinde un paznic
Jocul se oprește și primești o întrebare cu trei variante de răspuns. Atinge un răspuns sau apasă tastele 1, 2 ori 3. Dacă răspunzi corect, paznicul te lasă să pleci, alarma se oprește, primești 100 de puncte și ești protejat timp de 4 secunde. Dacă răspunzi greșit, jaful se încheie. Există 60 de întrebări de cultură generală, matematică, limba română, geografia României și știință.

## Comenzi
- **Desktop:** W A S D / săgeți pentru mișcare relativă la cameră · Trage cu mouse-ul pentru a roti camera · Scroll pentru zoom · Shift: furișat · E / Spațiu: ia comoara · C: schimbă camera (Chase / Tactic) · M: sunet · Esc: pauză.
- **Telefon / tabletă:** joystick virtual în stânga, trage pe ecran pentru a roti camera, 🤫 pentru furișat și ✋ IA pentru a lua comoara.

## Rulare și dezvoltare
Deschide `index.html` sau servește folderul static. Fișierul conține întregul joc (Three.js inclus) și funcționează și offline.
Pentru a reconstrui `index.html` din `shell.html` + `game.js` + `questions.js`: `npm install`, apoi `node build.cjs index.html`.

Three.js este distribuit sub licența MIT; vezi [three-license.txt](three-license.txt).
