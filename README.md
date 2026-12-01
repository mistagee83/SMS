# SMS – Social Marketing Simulator

Oktatási szimulátor közösségimédia-hirdetésekhez. A diákok egy hirdetéskezelő-szerű felületen kampányokat építenek, posztokat ütemeznek, a kampányt szimulált napokon futtatják, a végén MI-s visszajelzést kapnak. A tanár feladatot ad ki egy kitalált cégről, és látja az eredményeket.

Iskolai, nem kereskedelmi használatra. Nem kapcsolódik a Metához, a Facebookhoz vagy az Instagramhoz.

- Specifikáció: [SPEC.md](SPEC.md)
- Munkaszabályok: [CLAUDE.md](CLAUDE.md)

Élesben: https://smsimulator.web.app (Firebase-projekt `smsimulator`).

Állapot: F6b kész (2026-12-01) – bevezető küldetések diákoknak és tanárnak (SPEC 8.4); következik az F7 (végigpróba egy valódi órán).

MI: Claude Haiku 5.5 (`claude-haiku-5-5`; mérés: `docs/ai-eval/`), kulcs a Secret Managerben (`firebase functions:secrets:set ANTHROPIC_API_KEY`). Emulátorban költség nélkül: `functions/.env.local` → `SMS_FAKE_AI=1`.

Éles demó (amíg az F6 tanári oldala el nem készül): `npm run seed:demo` – a `demo-diak` jelszava a `demo-belepes.local.txt`-be kerül (gitignore); újrafuttatva a demó munkaterület nullázódik.

## Helyi fejlesztés

```
cd functions && npm install && cd ..
npm run emulators      # külön terminálban
npm run dev:seed       # teszttanár: tanar@example.com (Google-emulátor), tesztdiák: proba-diak / proba-jelszo
npm run serve          # http://localhost:5180
npm test
npm run sim -- samples/tasks/morzsa-pekseg.json samples/campaigns/morzsa-sales.json 14 --explain
```

Deploy: `firebase deploy --only firestore,storage,functions:sms,hosting` (a predeploy az `engines/`-t a `functions/`-be és a `public/`-ba másolja).
