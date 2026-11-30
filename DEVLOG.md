# SMS – DEVLOG

## F0 – Spec és repó (2026-11-29 – 2026-11-30) · kész

- Repó létrehozva: `D:\dev\SMS` (`main`), `SPEC.md`, `CLAUDE.md`, `README.md`, `.gitignore`.
- Arculati javaslatok: `design/arculat-javaslatok.html` (4 irány + keverő), artifactként is: https://claude.ai/artifact/71aWMvB82bN12mDgGen6Tt
- András döntései (SPEC 15.): saját Firebase-projekt; Firebase Hosting `*.web.app`; egyetlen tanár (András); arculat „Petrol és borostyán” + IBM Plex, lekerekített, sötét menüsáv, kényelmes; csoportmunka 2–3 fővel; Ft és kitalált magyar városok; videó-helyettesítő; diákonként napi 40 MI-hívás; MI: Claude (`claude-opus-5-5`), mert a Gemini API feltételei tiltják a 18 év alattiak által használt appokat.
- Ellenőrzés: kód még nincs; a javaslatoldal kirajzolását böngészőben nem néztem meg.
- Következik: F1 – Firebase-projekt (azonosító: a `.web.app` cím ebből lesz), Hosting, belépés, alap elrendezés, tokenek.

## F1 – Váz és arculat (2026-11-30) · kész

- Firebase-projekt `smsimulator` (hudenagymail fiók, Blaze), élesben: https://smsimulator.web.app. Az `sm-simulator` azonosító foglalt volt. Firestore `europe-west1`; Google-belépés bekapcsolva (András).
- Arculat: `public/css/tokens.css` (SPEC 12. tokenjei), `base.css` (gombok, mezők, címkék, kártyák, app-váz), logó `public/img/logo.svg`; IBM Plex Sans + Plex Mono.
- Oldalak: `/` belépés (Diák: felhasználónév + jelszó; Tanár: Google), `/app` diák-váz a SPEC 3. kilenc menüpontjával, `/tanar` tanári váz. Minden nézet egyelőre egy megtervezett „épül” állapot a tartalmával és a fázisával. 1000 px alatt: Menü gomb, kicsúszó menü, „PC-n kényelmesebb” sáv.
- Belépés: `studentSignIn` function (normalizált felhasználónév, scrypt-jelszó, 5 hiba / 10 perc zárolás, custom token `role: 'student'`, `classId`); a diák munkamenete csak a böngészőablakig él (közös iskolai gépek). Tanár: Google, a `settings/teacher.email` egyezése; az ellenőrzés a rules-ból jön (csak ő olvashatja a dokumentumot). A tanári cím a seed-szkript paramétere, a publikus repóba nem kerül.
- Rules: `settings/teacher`, `settings/sim`, `classes`, `students` (olvasás: saját / tanár; írás csak function), `studentSecrets` és `loginAttempts` zárva, minden más zárva.
- Infra: a compute service account Token Creator szerepet kapott magára (custom tokenhez), artifact-takarítás 3 nap. Storage-bucket és -rules még nincs telepítve (feltöltés az F3–F4-ben).
- Emulátor-portok eltolva (SPEC 13.), mert a testvérappok emulátorai az alapportokat foglalják.
- Ellenőrzés: `npm test` 8/8. Emulátorban böngészőben: diákbelépés ékezetes felhasználónévvel, menü, telefonos nézet (nincs vízszintes görgetés, a menü nyílik és zárul), kijelentkezés; tanári szerep (jó és rossz Google-cím), szabályok diákként és tanárként (saját adat olvasható, más diák, titkok, zárolási napló, írás tiltva); zárolás 5 hiba után. Élesben: `studentSignIn` ideiglenes próbadiákkal (rossz jelszó → elutasítás, jó jelszó → token), a próbafiók utána törölve. **Nem próbáltam:** a valódi Google-popupot (a beépített böngésző nem kezeli a felugró ablakot; emulátorban hitelesítő adattal teszteltem) – a tanári élesbelépést Andrásnak kell kipróbálnia.
- Következik: F2 – szimulációs motor.

## F2 – Szimulációs motor (2026-11-30) · kész

- `engines/sim/` (tiszta ES-modulok, böngészőben és functionben közös): `defaults.js` (elhelyezések Ft-os CPM-mel, CTR, interakció; formátum-illeszkedés; célok; konverziós ráták; modellkonstansok), `audience.js` (N, F, régió, érdeklődés, Advantage+, hasonmás), `delivery.js` (elhelyezés-mix, CPM-összetevők, elérés, gyakoriság, kifáradás, tanulás), `results.js` (kattintás, konverzió, interakció, cél-illesztés), `budget.js` (napi/teljes keret, Advantage+ kampánykeret, A/B, fiókkeret), `abtest.js` (z-próba, magyar ítélet), `organic.js`, `explain.js` („Miért?” mondatok sablonból), `step.js` (`simulateDay`, `simulateDays`), `format.js` (magyar számformátum Intl nélkül), `rng.js` (magos zaj).
- Ahol a spec nem adott számot, a döntések a SPEC 6.9-ben (pl. tanulás min. 3 nap, ismertség-optimalizálás alacsony szándéka, csak a mért konverziók számítanak).
- Mintafeladat: `samples/tasks/morzsa-pekseg.json` (kitalált ország, Kalászd városa; 6 M felnőtt, 14 nap, 60 000 Ft), mintakampányok: jó (`morzsa-sales.json`) és tipikus hibák (`morzsa-mistakes.json`). CLI: `npm run sim -- <feladat> <kampányok> [napok] [--explain]`.
- Hangolás a mintán: jó helyi kampány CPM ~1 000 Ft, CTR ~1%, CPC ~105 Ft, 18 vásárlás, ROAS 1,12; országos ismertség-kampány CPC 667 Ft, 0 vásárlás; szűk közönség + rossz formátum CPM ~1 800 Ft, gyakoriság 5, 1 vásárlás.
- `scripts/sync-engines.mjs`: az `engines/` másolata a `functions/engines/`-be és a `public/engines/`-be (gitignore), hosting- és functions-predeploy; a helyi szerver a `/engines/`-t közvetlenül a repóból szolgálja (útvonal-bezárással).
- Ellenőrzés: `npm test` 36/36 (képletek, közönség, elhelyezés, keret, A/B, organikus, és „történetek”: azonos beállítás = azonos szám, másik diák = más zaj; szűk közönség drágább; gyakori módosítás bennragaszt a tanulásban; kifáradás és új kreatív; rossz cél kevesebb eredmény; jobb kreatív olcsóbb és több kattintás; plauzibilis magyar piaci tartományok; közönség-plafon; fiókkeret soha nem lépi túl). A motor a böngészőben is fut, és ugyanazt a számot adja, mint Node alatt (ellenőrizve). Élesre nem került ki semmi új (a motort az F3 köti be).
- Következik: F3 – Hirdetéskezelő.
