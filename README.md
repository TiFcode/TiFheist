# TiFheist — Muzeul Nopții 3D
[Joacă](https://tifcode.github.io/TiFheist/) · [Toate jocurile TiFgames](https://tifcode.github.io/TiFgames/)

Joc 3D de furișat third-person, realizat cu Three.js r160 (iluminare PBR cu RoomEnvironment, umbre soft, ACES tone mapping). Fură cele șase comori din vitrinele Muzeului Nopții și scapă pe ieșirea de incendiu, ferindu-te de paznici, camerele de supraveghere și lasere.

Scorul include valoarea comorilor, bonus de timp și bonus de furișare. Recordul se salvează în browser.

## Dacă te prinde un paznic
Jocul se oprește și primești o întrebare cu trei variante de răspuns. Întrebarea este citită cu voce (text-to-speech, în română), apoi variantele: „Varianta 1: …”, „Varianta 2: …”, „Varianta 3: …”. Butonul 🔊 „Repetă întrebarea” o citește din nou. Atinge un răspuns sau apasă tastele 1, 2 ori 3. Dacă răspunzi corect, paznicul te lasă să pleci, alarma se oprește, primești 100 de puncte și ești protejat timp de 4 secunde. Dacă răspunzi greșit, jaful se încheie. Există 60 de întrebări de cultură generală, matematică, limba română, geografia României și știință.

## Cameră
Camera este implicit mai depărtată și stă mereu în spatele hoțului, urmărindu-i direcția. O poți roti manual stânga/dreapta și poți face zoom. După 2 secunde fără control manual al camerei, rotația revine lin în spatele personajului, iar nivelul de zoom ales rămâne. Butonul „Cameră implicită” (sau tasta R) readuce și rotația, și zoomul implicit. Camera nu trece prin pereți, ca hoțul să rămână vizibil.

## Control
Implicit este modul **Mașină**: joystick-ul sau tastele sus merg înainte în direcția în care privește hoțul, jos merg înapoi mai încet, iar stânga/dreapta îl rotesc. Diagonalele combină mersul cu rotirea. Camera rămâne în spatele lui și îi urmărește direcția.

Modul **Liber** este cel clasic: hoțul merge în direcția joystick-ului față de cameră și se întoarce repede spre acea direcție. Cât timp se mișcă, camera nu se rotește singură; revine în spatele lui după 2 secunde de la oprire.

Butonul „Control: Mașină / Liber” din HUD și din meniu, sau tasta T, schimbă modul. Alegerea se salvează în browser.

Pornirea și oprirea sunt rapide. La capătul joystick-ului, dacă nu ești furișat, hoțul aleargă puțin mai repede. Coliziunea cu pereții alunecă pe lângă ei, iar raza hoțului este mai mică, ca ușile să fie ușor de trecut.

## Comenzi
- **Desktop:** W / săgeată sus înainte, S / săgeată jos înapoi, A și D rotesc în modul Mașină · În modul Liber, WASD / săgeți mută relativ la cameră · Trage cu mouse-ul pentru a roti camera · Scroll sau + / − pentru zoom · Q / X sau , / . pentru a roti camera · R: cameră implicită · T: control Mașină/Liber · Shift: furișat · E / Spațiu: ia comoara · C: cameră tactică · M: sunet · Esc: pauză.
- **Telefon / tabletă:** joystick mai mare în stânga jos, trage pe ecran pentru a roti camera, pinch pentru zoom, butoanele ◀ ▶ 🔍+ 🔍− ⟲ pentru cameră, 🤫 pentru furișat și ✋ IA pentru a lua comoara.

## Sunet
La apăsarea butonului de start pornește un fond sonor real de muzeu, în buclă. Alarma este doar vizuală, fără sunet. Butonul de sunet (M) oprește tot, inclusiv citirea întrebărilor. În timpul citirii, fondul sonor este redus.

## Credite audio
- Fond sonor: [„Atmos Museum quiet MET NYC.wav”](https://freesound.org/people/v_hazard/sounds/441964/) de **v_hazard**, Freesound, licență [Creative Commons 0](https://creativecommons.org/publicdomain/zero/1.0/). Înregistrare reală în Metropolitan Museum of Art, New York. Folosită versiunea de previzualizare MP3, decupată, cu trecere lină pentru buclă, mono, 64 kbps, încorporată în `index.html`.

## Rulare și dezvoltare
Deschide `index.html` sau servește folderul static. Fișierul conține întregul joc (Three.js și sunetul incluse) și funcționează și offline.
Pentru a reconstrui `index.html` din `shell.html` + `game.js` + `questions.js` + `audio/ambience.b64`: `npm install`, apoi `node build.cjs index.html`.

Three.js este distribuit sub licența MIT; vezi [three-license.txt](three-license.txt).
