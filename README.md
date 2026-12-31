# TiFheist — Muzeul Nopții
[Joacă](https://tifcode.github.io/TiFheist/) · [Toate jocurile TiFgames](https://tifcode.github.io/TiFgames/)

Joc 3D de furișat, realizat cu Three.js r160. Fură cele șase comori din Muzeul Nopții și scapă pe ieșirea de incendiu, ferindu-te de paznici, camerele de supraveghere și lasere. Dacă ești observat sau atingi un laser, pornește alarma. Dacă te prinde un paznic, jaful s-a încheiat.

Scorul include valoarea comorilor, un bonus pentru timp și un bonus pentru furișare. Recordul se salvează în browser.

## Comenzi
- W A S D / săgeți: mișcare. Shift: furișat (te vede mai greu).
- E / Spațiu: ia comoara. C: schimbă camera. M: sunet. Esc: pauză.
- Pe telefon sau tabletă: săgețile din stânga, butonul 🤫 pentru furișat și ✋ pentru a lua comoara.

## Rulare și dezvoltare
Deschide `index.html` sau servește folderul static. Fișierul conține întregul joc și funcționează și offline.
Pentru a reconstrui jocul din `src.html`: `npm ci`, apoi `node bundle.cjs` (generează `index.html`).

Three.js este distribuit sub licența MIT; vezi [three-license.txt](three-license.txt).
