# SMS – Social Marketing Simulator

Oktatási szimulátor közösségimédia-hirdetésekhez. A diákok egy hirdetéskezelő-szerű felületen kampányokat építenek, posztokat ütemeznek, a kampányt szimulált napokon futtatják, a végén MI-s visszajelzést kapnak. A tanár feladatot ad ki egy kitalált cégről, és látja az eredményeket.

Iskolai, nem kereskedelmi használatra. Nem kapcsolódik a Metához, a Facebookhoz vagy az Instagramhoz.

- Specifikáció: [SPEC.md](SPEC.md)
- Munkaszabályok: [CLAUDE.md](CLAUDE.md)

Élesben: https://smsimulator.web.app (Firebase-projekt `smsimulator`).

Állapot: F1 kész (2026-11-30), következik az F2 (szimulációs motor).

## Helyi fejlesztés

```
cd functions && npm install && cd ..
npm run emulators      # külön terminálban
npm run dev:seed       # teszttanár: tanar@example.com (Google-emulátor), tesztdiák: proba-diak / proba-jelszo
npm run serve          # http://localhost:5180
npm test
```

Deploy: `firebase deploy --only firestore,functions:sms,hosting`.
