# SMS – Social Marketing Simulator

Oktatási szimulátor közösségimédia-hirdetésekhez. A diákok egy hirdetéskezelő-szerű felületen kampányokat építenek, posztokat ütemeznek, a kampányt szimulált napokon futtatják, a végén MI-s visszajelzést kapnak. A tanár feladatot ad ki egy kitalált cégről, és látja az eredményeket.

Iskolai, nem kereskedelmi használatra. Nem kapcsolódik a Metához, a Facebookhoz vagy az Instagramhoz.

- Specifikáció: [SPEC.md](SPEC.md)
- Munkaszabályok: [CLAUDE.md](CLAUDE.md)

Élesben: https://smsimulator.web.app (Firebase-projekt `smsimulator`).

Állapot: F2 kész (2026-11-30), következik az F3 (Hirdetéskezelő).

## Helyi fejlesztés

```
cd functions && npm install && cd ..
npm run emulators      # külön terminálban
npm run dev:seed       # teszttanár: tanar@example.com (Google-emulátor), tesztdiák: proba-diak / proba-jelszo
npm run serve          # http://localhost:5180
npm test
npm run sim -- samples/tasks/morzsa-pekseg.json samples/campaigns/morzsa-sales.json 14 --explain
```

Deploy: `firebase deploy --only firestore,functions:sms,hosting`.
