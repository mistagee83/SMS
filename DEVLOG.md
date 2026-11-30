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

## F3 – Hirdetéskezelő és fogalomtár (2026-11-30) · kész

- **Hirdetéskezelő** (`public/js/pages/ads-manager.js`): Kampányok / Hirdetéssorozatok / Hirdetések, kijelöléssel lefelé szűr; be/ki kapcsoló, Teljesítés-címkék (Piszkozat, Aktív, Tanulási szakasz, Korlátozott tanulás, Ütemezve, Befejeződött, Kikapcsolva, Elfogyott a keret), oszlopkészletek (Teljesítmény, Interakció, Konverziók), időszak (teljes / 7 nap / utolsó nap), összesítő sor, KPI-sáv; Létrehozás, Szerkesztés, Másolás (piszkozatként, a gyerekelemekkel), Törlés (oldalon belüli megerősítéssel, kaszkád), Lebontás.
- **Jelentés-fiók**: KPI-k, napi grafikon (költés oszlop + eredményenkénti költség vonal), „Miért?” az utolsó napról (a fogalmak linkek), lebontás kor / nem / elhelyezés szerint, napi táblázat, CSV-letöltés (pontosvesszős, BOM-mal, magyar Excelhez).
- **Kampányépítő** (`pages/wizard.js`): kampány (név, 6 cél „mikor válaszd” magyarázattal, speciális kategória, Advantage+ kampánykeret, A/B teszt) → hirdetéssorozat (konverzió helye, teljesítménycél, napi/teljes keret, kezdés–befejezés a feladat napjaiból, közönség: hely, kor, nem, érdeklődés, szűkítés, Advantage+, hasonmás, mentett közönség betöltése és mentése; Advantage+ vagy kézi elhelyezések) → hirdetés (formátum, képfeltöltés WebP-re kicsinyítve, videónál borító + hossz + leírás, elsődleges szöveg, címsor, leírás, gomb, URL, UTM). Jobb oldalon élő közönségméret-mérő és egynapos becslés a motorból, hírfolyam/történet előnézet. Mentés piszkozatként vagy közzététel; szerkesztésnél csak az adott szint.
- **Napléptetés**: felső sáv – maradék keret, szimulált nap, Következő nap / +7 nap / Futtatás a végéig; `advanceDay` callable tranzakcióban (két tag dupla kattintása sem futtat kétszer egy napot), a fiókkeretet nem lépi túl.
- **Fogalomtár** (SPEC 4.6): `public/js/glossary.js` 48 fogalom 4 csoportban; ⓘ-buborék „Nálad:” sorral a saját számokból (pl. CPM: „21 000 Ft ÷ 17 701 × 1000 = 1 186 Ft”), Fogalomtár menüpont kereséssel, linkek a „Miért?” mondatokban.
- **Kezdőlap** (brief, mutatók, teendők), **Közönségek** (lista becsült mérettel, törlés), **Beállítások** (oldal neve, kategória, bemutatkozás, profil- és borítókép, hirdetési fiók adatai).
- **Motor**: lebontás (`breakdown.js`, a kis darabszámok súlyozott, magos sorsolással oszlanak), véletlen kerekítés (1,3 vásárlás néha 1, néha 2 – különben minden nap ugyanannyi lett), mindkettő tesztelve.
- **Infra**: Storage-bucket (europe-west1) létrehozva, Storage-szabályok (csak tag tölthet fel, max. 2 MB, kép), cross-service jog a Firestore-olvasáshoz; Firestore-szabályok a feladatokra, munkaterületekre és alkollekcióikra (a `q`, `qDetail`, `review` mezőt diák nem írhatja; számokat, keretet, napot csak function).
- **Éles demó**: `npm run seed:demo` (Demó osztály, `demo-diak`, a Morzsa-feladat, friss munkaterület; jelszó a `demo-belepes.local.txt`-ben).
- **F5-re vár**: a kreatív minőségét (`Q`) még nem az MI adja – minden hirdetés 0,5-tel fut; a felülvizsgálat sincs még (közzétételkor nincs elutasítás).
- **Ellenőrzés**: `npm test` 40/40. Emulátorban böngészőben végig: belépés, kampányépítés mindhárom szinten (képfeltöltéssel), közzététel, +7 nap, lista, jelentés, „Miért?”, lebontás, fogalom-buborék „Nálad:” sorral, a többi oldal; jogosultság diákként (napot, `q`-t, keretet nem írhat; oldalt és közönséget igen). Élesben: demófiókkal belépés, kampány közzététele képpel, egy nap léptetése – működik; utána a demó nullázva, a próbakép törölve. Telefonon nincs vízszintes görgetés. **Nem próbáltam végig**: a Másolás és Törlés gombot élesben, a CSV-t Excelben megnyitva, és az A/B tesztet a felületről (a motorban tesztelve).
- Következik: F4 – organikus rész.

## F4 – Organikus rész (2026-11-30) · kész

- **Posztszerkesztő** (`pages/composer.js`): Facebook-bejegyzés, Instagram-bejegyzés, Facebook- és Instagram-történet, Reels; bejegyzésnél kép, körhinta (2–5 kép) vagy csak szöveg; szöveg, link (FB) vagy hashtagek (IG), helyszín, téma, nap és időpont (csak a szimulált mától), „Közzététel ma” / „Ütemezés” / piszkozat; Reelsnél borító + hossz + leírás; előnézet felületenként; a „Legjobb időpontok” jelzés a feladat personájából.
- **Tartalom**: lista szűrőkkel (összes, közzétett, ütemezett, piszkozat), eredményekkel, szerkesztés és törlés; figyelmeztet, ha egy ütemezett poszt napja már lefutott.
- **Tervező**: heti nézet (lapozható hetek), havi nézet, tartalomterv-lista CSV-letöltéssel, felületszűrő, a legjobb időpontok zölddel, húzással átütemezés (lefutott napra nem), + gomb a napokon, dupla kattintás = szerkesztés.
- **Statisztikák**: organikus elérés, interakciók fajtánként, interakciós arány, követők (FB/IG, változás), napi grafikon (elérés + követők), poszttípusonkénti átlag, posztonkénti tábla.
- **Motor**: `organicDay` (posztok egy napja: elérés, interakció-fajták, új követők, a hirdetésekből jövő követők), követőnövekedés a kis oldalakhoz hangolva (SPEC 6.9); `advanceDay` közzéteszi a nap posztjait, az eredményt a posztra és a napra írja, a követőket a munkaterületre.
- **Szabályok**: diák csak piszkozatot és ütemezett posztot írhat, a közzétett posztot nem szerkesztheti, `organic`/`publishedDay`/`q` mezőt nem állíthat.
- **Ellenőrzés**: `npm test` 42/42. Emulátorban böngészőben: három poszt (FB kép ma 18:00, Reels holnap 19:00, IG szöveg hajnali 3:00), két nap léptetés – a Reels érte el a legtöbb embert, a hajnali a legkevesebbet; Statisztikák, havi és lista nézet, húzásos átütemezés; szabályok (közzétett poszt szerkesztése, kamu eredmény, közzétett állapot létrehozása tiltva). Élesben a demófiókkal: poszt ütemezése ma, egy nap léptetése, statisztika – működik; utána a demó nullázva. **Nem próbáltam**: CSV megnyitása Excelben, körhinta 5 képpel, telefonos húzás (érintéssel a húzás nem működik, ott a szerkesztésben lehet napot váltani).
- Következik: F5 – MI.

## F5 – MI (2026-11-30) · kész

- **Claude** (`claude-opus-5-5`, `@anthropic-ai/sdk`), kulcs a Secret Managerben (András állította be, az értéket senki nem látta). Kötött JSON-séma, tartalék modell elutasításra, minden kimenet ellenőrzés után kerül mentésre (`functions/ai/schemas.js`), a promptok verziózottak (`functions/ai/prompts.js`, `v1-2026-11-30`).
- **Felülvizsgálat + kreatív-értékelés** (`onAdWritten`): a közzétett hirdetés „Felülvizsgálat alatt” állapotba kerül; egy hívás ellenőrzi a 7 szabályt (`functions/ai/policies.js`) és pontoz 6 szempont szerint; a `Q`-t a kód számolja súlyozott átlagból; elutasításnál a szabály és az ok látszik, javítás után újraküldhető. Gyorsítótár azonos kreatívra. A kép base64-ként megy (az emulátor helyi URL-jét az API nem éri el – ez derült ki az első valódi hívásnál).
- **Posztpontozás** (`onPostWritten`) ütemezéskor; „Minőség” oszlop a Tartalomban.
- **Kampányértékelés** (`debrief` callable): a jelentésben „Kampányértékelés kérése”; csak a bemeneti számokra hivatkozhat (`checkDebrief`, egy újrapróba).
- **Hozzászólások és üzenetek** (`onDayCreated`) + **Beérkezett üzenetek** oldal, válaszpontozás (`onInboxWritten`); a közösségi szorzó az organikus elérést módosítja. Az első valódi próbán minden hozzászólás ugyanolyan lett („Réka”, vásárlási szándék) – ezért most a kód választja a szerzőt, szándékot és célpontot, a modell csak a szöveget írja, a korábbiakat megkapva.
- **Feladat-generálás** (`generateAssignment`, csak tanár): a modell kitöltött sémájából `toAssignment` épít érvényes piacot; a felület az F6-ban.
- **Napi keret**: diákonként 40, osztályonként 600 hívás/nap (`settings/sim` felülírja); elfogyott keretnél átlagos minőség és felirat.
- **Emulátor**: `functions/.env.local` `SMS_FAKE_AI=1` – kamu MI, költség nélkül (alapértelmezés a gépen).
- **Infra**: Eventarc service agent szerep (az első trigger-telepítéshez kellett), secret-hozzáférés a compute fióknak.
- **Ellenőrzés**: `npm test` 51/51 (sémák, Q-számítás, debrief-számellenőrzés, kommentslotok, közösségi szorzó, feladat-konverzió, kamu MI). Valódi MI-vel emulátorban: „Te is túlsúlyos vagy?…” → elutasítva (személyes tulajdonság), konkrét magyar pontindoklások (a képet is látta); jó hirdetés publikálva; 8 nap hozzászólásai változatosak; válasz pontozása 8,4/10 hasznos visszajelzéssel; kampányértékelés helyes számokkal; feladat-generálás 22 mp alatt kitalált virágbolttal. Élesben: demófiókkal hirdetés felülvizsgálata és pontozása (publikálva, Q 0,48), utána a demó nullázva. **Nem próbáltam élesben**: hozzászólás-generálást, válaszpontozást és debriefet (emulátorban a valódi MI-vel igen).
- Következik: F6 – tanári felület.

## Modellváltás: Opus 5.5 → Haiku 5.5 (2026-11-30)

- András kérése: az Opus túl drága, derüljön ki, elég-e a Haiku. `scripts/ai-eval.mjs`: 19 rögzített eset (8 hirdetés, köztük 4 szabálysértő; 4 poszt; 4 válasz; hozzászólások; kampányértékelés a motor valódi futásából; feladat-generálás) a production promptokkal és ellenőrzésekkel, Haiku 2×, Opus 1×. Eredmény: `docs/ai-eval/README.md`.
- Haiku: felülvizsgálat 16/16 helyes, rangsorok 3/3, debrief átmegy a számellenőrzésen, hozzászólások jók; a feladat-generálás elsőre kevés érdeklődési kört adott → prompt pontosítva (4–6 város, 10–14 érdeklődés, 12 persona-cella), utána 2/2 jó. Kb. 35–40× olcsóbb, gyorsabb.
- Közben javítva: a persona-összegzésben az „ár” átlagos kosárértékként szerepel (a modellek kenyérárnak hitték). Prompt-verzió: `v3-2026-11-30` (az elutasítás indoklása a szabály magyar nevét használja, nem az azonosítóját). Élesben Haikuval próbálva: a „Te is túlsúlyos vagy?” hirdetést elutasította.
- `client.js`: modell feladatonként (`MODELS`), Haikunál nincs `fallbacks` (nem támogatja), a debrief bemenete külön modulban (`ai/facts.js`), hogy a mérés ugyanazt küldje.
- Költség a méréssel: kb. 0,39 $ (szinte mind az Opus-kör).
