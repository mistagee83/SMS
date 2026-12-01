# SMS – Social Marketing Simulator · Specifikáció

Állapot: **F6b kész (2026-12-01)** – élesben: https://smsimulator.web.app (az F6b még nincs telepítve); következik az F7 (végigpróba). Minden döntés itt van; a `CLAUDE.md` csak a munkaszabályokat rögzíti.
A még *(javaslat)* jelölésű két apró pont (4.3 hasonmás közönség, 11. adatmegőrzés) a saját fázisában dől el.

---

## 1. Cél és közönség

Oktatási szimulátor kereskedő és marketinges diákoknak (és az őket tanító kollégáknak, diákfiókkal): a közösségimédia-hirdetés teljes munkafolyamatát gyakorolják valódi pénz, valódi fiók és valódi platform nélkül.

- **Mit tanul a diák:** kampányt épít (cél, közönség, költségkeret, elhelyezés, kreatív), posztokat tervez előre, futtatja a kampányt szimulált napokon, közben optimalizál, a végén kiértékeli az eredményt.
- **Mit kap a tanár:** feladatot ad ki egy kitalált cégről, látja a diákok kampányait és eredményeit, összehasonlíthatja és értékelheti őket.
- **Felhasználás:** iskolai, nem kereskedelmi. Nincs fizetés, nincs kredit, nincs nyilvános regisztráció.
- **Eszköz:** a PC az ajánlott (a Hirdetéskezelő táblázatai és a varázsló széles képernyőre készül). Telefonon is működik, de egyszerűsített elrendezéssel (13.1).
- **Nyelv:** a teljes felület magyar, a Meta magyar felületének szóhasználatával (3.), hogy a diák később az igazi felületen is eligazodjon.

### 1.1 Amit a szimulátor nem csinál

- Nem kapcsolódik a Metához vagy más platformhoz, nem használ semmilyen Meta-API-t, nem tölt be Facebook-tartalmat.
- Nem másolja a Meta logóit, nevét, ikonjait és pixelpontos dizájnját. A **menüszerkezetet és a fogalmakat** képezi le (ezek általános hirdetési tudás), a kinézet saját (12.).
- Az MI nem talál ki számokat. Az eredményt a determinisztikus modell adja (6.), az MI csak pontoz és magyaráz (7.).

---

## 2. Szerepek

| Szerep | Belépés | Mit csinál |
|---|---|---|
| **Tanár** | Csak András: Google-fiók, a `settings/teacher.email` címmel (seed-szkript állítja; más Google-fiók nem lép be tanárként) | Osztályt és diákfiókokat hoz létre, feladatot ír vagy generál, kiad, eredményt néz, értékel. |
| **Diák** | Felhasználónév + jelszó, amelyet a tanár generál (nincs e-mail) | Belép, látja a kiadott feladatait, a saját „vállalkozási fiókjában” dolgozik, kampányt futtat, bead. |

Diákonként és feladatonként külön **munkaterület** (a Meta „vállalkozási portfóliójának” megfelelője): saját kitalált oldal, saját posztok, saját hirdetési fiók a feladat költségkeretével. Így két feladat adatai nem keverednek.

---

## 3. Felülettérkép (a Meta Business Suite / Hirdetéskezelő szerkezete alapján)

A bal oldali sáv menüpontjai. A zárójeles kifejezés a Meta magyar felületének megfelelő fogalma, a menüpont neve ennek alapján készül.

| Menüpont | Mi van benne | Modul |
|---|---|---|
| **Kezdőlap** | A feladat briefje, a munkaterület összefoglalója (aktív kampányok, ütemezett posztok, elköltött keret, teendők). | 8.3 |
| **Feladatok** *(SMS-saját)* | A diák kiadott feladatai, határidő, állapot, beadás. | 9. |
| **Tervező** | Naptár (hét/hónap), ütemezett és közzétett posztok, történetek; húzással átütemezés. | 5. |
| **Tartalom** | Bejegyzések és történetek listája: közzétett, ütemezett, piszkozat; poszt létrehozása. | 5. |
| **Beérkezett üzenetek** | Szimulált kommentek és üzenetek a posztok és hirdetések alá; a diák válaszol. | 7.4 |
| **Statisztikák** | Az oldal organikus eredményei: elérés, interakció, követők alakulása; posztonkénti bontás. | 5.3 |
| **Hirdetéskezelő** | Kampányok / Hirdetéssorozatok / Hirdetések, létrehozó varázsló, futtatás, jelentések. | 4. |
| **Közönségek** | Mentett közönségek (hely, kor, nem, részletes célzás), becsült méret. | 4.3 |
| **Fogalomtár** *(SMS-saját)* | Kereshető lista minden szakkifejezéssel, csoportosítva, példával. | 4.6 |
| **Beállítások** | Az oldal adatai (név, kategória, profilkép, borítókép, bemutatkozás), a hirdetési fiók adatai (pénznem: Ft). | 8.3 |

A felső sávban: a munkaterület neve és a feladat váltója, a szimulált dátum (6.1), az értesítések, a fiók menü.

---

## 4. Hirdetéskezelő

### 4.1 Lista nézet

Három fül: **Kampányok**, **Hirdetéssorozatok**, **Hirdetések**. Kijelöléssel szűrhető lefelé (kijelölt kampány → csak annak a hirdetéssorozatai).

Sorok: be/ki kapcsoló, név, **Teljesítés** (Aktív, Kikapcsolva, Tanulási szakasz, Korlátozott tanulás, Elutasítva, Befejeződött, Ütemezve), **Eredmények**, **Elérés**, **Megjelenítések**, **Gyakoriság**, **Eredményenkénti költség**, **Költségkeret**, **Elköltött összeg**, **Befejeződés**, **CTR (linkkattintási arány)**, **CPM**. Oszlopkészlet választható (Teljesítmény, Interakció, Konverziók).

Felette: dátumtartomány (a szimulált naptárban), **Létrehozás** gomb, Szerkesztés, Másolás, Törlés, **Lebontás** (kor, nem, elhelyezés, nap szerint).

### 4.2 Létrehozás varázsló (kampány → hirdetéssorozat → hirdetés)

**Kampány szint**
- **Kampánycél** (hat lehetőség, a Meta jelenlegi rendszere szerint): Ismertség, Forgalom, Interakció, Potenciális ügyfelek, Alkalmazás-promóció, Értékesítés. Mindegyikhez rövid magyarázat a varázslóban („Mikor válaszd?”).
- Kampány neve (névkonvenció-javaslattal).
- **Advantage+ kampány-költségkeret** be/ki (be: a költségkeret a kampány szintjén, a modell a jobban teljesítő sorozatra tolja).
- Speciális hirdetési kategória (hitel, foglalkoztatás, lakhatás, politika) – ha bejelöli, szűkülnek a célzási lehetőségek (oktatási cél: a szabályozás megértése).
- A/B teszt be/ki (két hirdetéssorozat vagy két hirdetés összevetése, 6.6).

**Hirdetéssorozat szint**
- **Konverzió helye** (a cél szerint: weboldal, üzenetküldő, telefonhívás, azonnali űrlap, alkalmazás).
- **Teljesítménycél / optimalizálás** (pl. linkkattintások, céloldal-megtekintések, elérés, potenciális ügyfelek, vásárlások).
- **Költségkeret és ütemezés:** napi vagy teljes költségkeret, kezdés és befejezés (szimulált dátum), opcionális hirdetésütemezés napszakokra (csak teljes keretnél).
- **Közönség:** hely (a feladat kitalált országának régiói és városai, sugárral), kor (18–65+), nem, **részletes célzás** (érdeklődési körök, viselkedések, demográfia – a feladat katalógusából), kizárások, **Advantage+ közönség** be/ki, mentett közönség betöltése. Jobb oldalon élő **közönségméret-becslés** és „Túl szűk / Megfelelő / Túl széles” jelző.
- **Elhelyezések:** Advantage+ elhelyezések vagy kézi: Facebook hírfolyam, Facebook-történetek, Facebook Reels, Instagram hírfolyam, Instagram-történetek, Instagram Reels, Instagram Felfedezés, Messenger, Audience Network.

**Hirdetés szint**
- Identitás (a munkaterület kitalált oldala és Instagram-fiókja).
- **Formátum:** egy kép vagy videó, körhinta (2–10 kártya), gyűjtemény.
- **Média:** kép feltöltése a gépről, vagy választás a feladat képtárából; videónál a feladat videó-helyettesítői (borítókép + hossz + leírás – valódi videót nem kódolunk).
- **Elsődleges szöveg, Címsor, Leírás**, **Cselekvésre ösztönző gomb** (Vásárlás, További információ, Regisztráció, Üzenet küldése, Foglalás, Ajánlatkérés, Letöltés, Hívás most, Feliratkozás), **Cél-URL** (kitalált, a feladat céloldalai közül), UTM-mezők.
- **Előnézet** elhelyezésenként (saját, semleges kártya-elrendezés, 12.).
- **Közzététel** → szimulált felülvizsgálat (4.4).

### 4.3 Közönségek

Mentett közönség = célzási beállítások név alatt. Egyéni és hasonmás közönség *(javaslat)*: a feladat adhat „ügyféllistát” (kitalált méret + profil), amelyből hasonmás közönség képezhető 1–10%-os mérettel; a modell ezt jobb illeszkedésként kezeli (6.3).

### 4.4 Felülvizsgálat (hirdetési szabályzat)

Közzétételkor az MI a hirdetés szövegét és a beállításokat a szimulátor saját, a Meta szabályzatából általánosított listája alapján ellenőrzi (személyes tulajdonság állítása – „Te is túlsúlyos vagy?”, valótlan vagy garantált ígéret, tiltott termék, speciális kategória jelöletlenül, félrevezető CTA). Eredmény: **Jóváhagyva** vagy **Elutasítva** indoklással és a vonatkozó szabálypont megnevezésével; a diák javít és újra beküldi. A szabálylista a repóban él (`data/policies.json`), a tanár kikapcsolhatja feladatonként.

### 4.5 Jelentések

Napi grafikon (költés, eredmény, eredményenkénti költség, gyakoriság), lebontás táblázat, CSV-letöltés. Minden számhoz „Miért?” gomb: a modell aznapi tényezői (6.7).

---

### 4.6 Fogalmak magyarázata (András döntése, 2026-11-30)

A diákok többsége először lát CPC-t vagy ROAS-t, ezért minden szakkifejezés magyarázható, három helyen, **egyetlen közös forrásból** (`public/js/glossary.js`), hogy mindenhol ugyanaz a szöveg álljon:

1. **ⓘ ikon** minden mutató-oszlopfejléc és varázsló-fogalom mellett (egér fölé vitele vagy koppintás): a fogalom neve és rövid neve, egy-két mondatos magyarázat, a képlet, és ha van adat, **„Nálad:”** sor a diák saját számaival (pl. „22 260 Ft ÷ 412 = 54 Ft”), végül hogy kisebb vagy nagyobb érték a jobb, és a szokásos tartomány.
2. **Fogalomtár menüpont:** kereshető lista csoportokban (Mutatók, Célzás, Kampány-beállítások, Organikus), minden fogalomhoz példa a mintafeladatból.
3. **A „Miért?” mondatokban** a fogalmak linkek, amelyek a magyarázatot nyitják.

Kb. 40 fogalom; az F3-mal készül.

## 5. Tervező, Tartalom, Statisztikák (organikus rész)

### 5.1 Poszt létrehozása

Felület: Facebook-bejegyzés, Instagram-bejegyzés, Facebook-történet, Instagram-történet, Reels-helyettesítő (borító + leírás). Mezők: szöveg, média (feltöltés vagy képtár), link, hashtagek (IG), helyszín, **közzététel most / ütemezés / piszkozat**. Előnézet felületenként.

### 5.2 Tervező

Heti és havi naptár, felületszűrő, húzással átütemezés, „Legjobb időpontok” jelzés (a feladat közönségprofiljából, 6.8). Tartalmi terv nézet: lista dátum, felület, téma, állapot szerint – ez exportálható táblázatként (tartalomnaptár-feladathoz).

### 5.3 Statisztikák

Organikus elérés, interakciók (reakció, komment, megosztás, mentés), követőváltozás, poszttípusonkénti átlag. Az értékek a 6.8 modellből jönnek, amikor a szimulált naptár túllép a poszt időpontján.

---

## 6. Szimulációs modell

Determinisztikus, átlátható, napi léptetésű modell. Az MI egyetlen bemenetet ad: a kreatív minőségi pontszámát (`Q`, 7.1). Minden képlet és paraméter a `engines/sim/`-ben, tisztán (böngésző és Functions ugyanazt futtatja), egységtesztekkel.

### 6.1 Idő

- Minden munkaterületnek saját **szimulált naptára** van, a feladat kezdőnapjától.
- A diák léptet: **Következő nap**, **+7 nap**, **Futtatás a befejezésig**. Visszafelé nincs léptetés (ahogy a valóságban sem).
- Futás közben bármit módosíthat (keret, közönség, kreatív, be/ki); a lényeges módosítás újraindítja a tanulási szakaszt (6.4) – ez a „ne nyúlj hozzá túl gyakran” tanulság.
- A tanár feladatonként rögzítheti, hány napot kell futtatni, és megtilthatja a „Futtatás a befejezésig” gombot (napi döntésre kényszerít).

### 6.2 A feladat piaca (a tanár vagy az MI adja, 8.2)

- **Népesség:** kitalált ország / régió, korcsoport × nem cellákra bontva (pl. 18–24, 25–34, … × nő/férfi), cellánként létszám.
- **Persona (ideális vásárló):** súly cellánként (0–1) és releváns érdeklődési körök súllyal.
- **Termék és ajánlat:** ár, árrés, céloldal minősége (0–1), ajánlat erőssége (0–1).
- **Verseny:** alap-CPM szorzó, szezonalitás napra (pl. Black Friday-hét ×1,4).
- **Alapráták** célonként és elhelyezésenként (CTR, CVR, interakciós ráta) – ésszerű piaci tartományok, a `engines/sim/defaults.json`-ban.

### 6.3 Közönség és illeszkedés

- **Közönségméret `N`** = a célzásnak megfelelő cellák létszáma × a részletes célzás lefedettsége (érdeklődésenként a népesség hány százaléka; több érdeklődés VAGY-kapcsolattal bővít, szűkítés ÉS-sel szűkít).
- **Illeszkedés `F` (0–1)** = a közönség persona-súlyainak létszámmal súlyozott átlaga, plusz a releváns érdeklődések bónusza.
- **Advantage+ közönség:** a modell a megadott közönségen túl is szállít, `F` a persona felé húz (+0,1, max 0,9), cserébe a diák kevésbé irányít; széles közönségnél kedvező, rossz kreatívnál nem segít.
- **Hasonmás közönség:** `F` = 0,85 (1%) … 0,6 (10%), `N` arányos.

### 6.4 Szállítás (napi)

- **CPM** = alap-CPM(elhelyezés) × verseny × szezon × szűkség-büntetés(`N`) × relevancia(`Q`, `F`) × tanulás.
  - szűkség-büntetés: `N` < 50 000 alatt fokozatosan ×1,0 → ×1,8;
  - relevancia: `1,35 − 0,5·(0,6·Q + 0,4·F)`;
  - tanulás: ×1,25 a tanulási szakaszban, amíg a hirdetéssorozat el nem éri a 7 nap alatti 50 optimalizálási eseményt; ha 7 nap alatt sem éri el → „Korlátozott tanulás”, ×1,15 marad.
- **Megjelenítések** = napi keret / CPM × 1000, felülről korlátozva `N × 1,5`-tel (napi max gyakoriság).
- **Halmozott elérés** = `N · (1 − e^(−összes megjelenítés / N))`; **gyakoriság** = összes megjelenítés / halmozott elérés.
- **Kifáradás:** gyakoriság > 2,5 felett a CTR `e^(−0,35·(gyakoriság − 2,5))`-tel romlik; új kreatív (vagy új közönség) visszaállítja.
- **Elhelyezés:** Advantage+ elhelyezésnél a modell a kreatív formátumához legjobban illő elhelyezésre tolja a megjelenítéseket (pl. álló kép → történetek, fekvő → hírfolyam); kézi elhelyezésnél a nem illő formátum `Q`-t csökkenti (−0,15).

### 6.5 Eredmények

- **Linkkattintás** = megjelenítés × alap-CTR × (0,4 + 1,2·Q) × (0,5 + F) × kifáradás × cél-illesztés.
- **Konverzió** (lead, vásárlás, telepítés) = kattintás × alap-CVR × céloldal-minőség × ajánlat × (0,5 + F).
- **Interakció** = megjelenítés × alap-interakciós ráta × (0,3 + 1,4·Q).
- **Cél-illesztés:** a kampány a kiválasztott célra optimalizált eseményből ×1,25-öt szállít, a többiből ×0,8-at. Ha a cél nem felel meg a feladat céljának (pl. a feladat „értékesítés”, a diák „Ismertség” célt választ), a feladat eredménymutatója gyenge lesz – ezt a debrief kiemeli.
- **Bevétel / ROAS** = vásárlás × ár; **ROAS** = bevétel / költés (értékesítési feladatnál).
- **Zaj:** minden napi értéket `lognormális(σ = 0,12)` szorzó módosít, a mag `munkaterület + hirdetéssorozat + nap` → ugyanaz a beállítás ugyanazt adja (újrajátszható, igazságos összehasonlítás).
- **Napszak és hétvége:** feladat-paraméter (pl. étterem: hétvégén ×1,2 konverzió).

### 6.6 A/B teszt és költségkeret-elosztás

- A/B tesztnél a megjelenítések 50–50%-ban oszlanak, a végén a modell kiszámolja a különbséget és egy egyszerű megbízhatósági jelzést (z-próba a konverziós arányokra), magyarázattal.
- Advantage+ kampány-költségkeretnél a napi keret a sorozatok előző napi eredményenkénti költségének inverzével arányosan oszlik el (az első nap egyenlően).

### 6.7 Magyarázhatóság

Minden napi sorhoz eltároljuk a tényezőket (`N`, `F`, `Q`, CPM-összetevők, kifáradás, tanulás, zaj). A „Miért?” gomb ezekből emberi mondatokat rak össze sablonból (MI nélkül), pl. „A közönséged 38 000 fő – ez szűk, ezért a CPM 32%-kal drágább.” Az MI-s debrief (7.2) ugyanezt az adatot kapja.

### 6.8 Organikus modell

- **Organikus elérés** = követők × alapráta (FB 2–6%, IG 5–12%, feladat-paraméter) × időpont-szorzó (a persona aktív napszakai) × `Q`-szorzó (0,6 + 0,8·Q) × gyakorisági büntetés (napi 2+ poszt felett csökken).
- **Interakció** és **követőváltozás** az elérésből, `Q` és a poszttípus szerint (Reels > körhinta > kép > csak szöveg; feladatonként felülírható).
- A hirdetések interakciója kis mértékben növeli a követőket (Interakció célnál erősebben).

### 6.9 Megvalósítási részletek (F2, 2026-11-30)

Ahol a fenti leírás nem mondott számot vagy szabályt, a motor így dönt (mind az `engines/sim/defaults.js`-ben, egy helyen hangolható):

- A paraméterfájl JS-modul (`defaults.js`, nem `.json`), hogy a böngésző és a Node ugyanúgy importálja.
- **Hely:** a piac régiókra is bomlik (`regions`: népességarány); a persona régiósúlya a régió-illeszkedés, `F` = cella-illeszkedés × régió-illeszkedés + érdeklődés-bónusz (0,35 · relevancia · maradék). Egy helyi pékségnél az egész ország célzása így rossz illeszkedést ad.
- **Érdeklődés-lefedettség:** VAGY = 1 − Π(1 − arány), a szűkítés ÉS-sel szoroz (függetlenséget feltételezve).
- **Advantage+ közönség:** a megadott és a régió teljes népessége közti rés felét is eléri.
- **Advantage+ elhelyezés:** az elhelyezések súlya = elérhetőség × illeszkedés²; kézi elhelyezésnél 0,5 alatti illeszkedés a „nem illő” formátum.
- **Hirdetések egy sorozaton belül:** a megjelenítés (0,2 + Q)² arányban oszlik (a jobb kreatív többet kap).
- **Költés:** a költés a keretet követi; a zaj a megjelenítés árát mozgatja, nem a pénzt. A közönség-plafon (N × 1,5 / nap) miatt maradhat elköltetlen keret.
- **Zaj:** log-normális, 1-es várható értékkel: exp(σZ − σ²/2), σ = 0,12; a mag `munkaterület|hirdetés|nap|mutató`.
- **Tanulás:** legalább 3 nap, és 50 esemény 7 napon belül; Ismertség-célnál 2 nap. Lényeges módosítás: célzás, optimalizálás, elhelyezés, kreatív, vagy a beállított keret ±20%-nál nagyobb változása.
- **Ismertség/elérés-optimalizálás:** a megjelenítés 45%-kal olcsóbb, de az így elért emberek 70%-kal ritkábban kattintanak (alacsony szándék).
- **Mért konverziók:** csak az optimalizált esemény és a feladat céleseménye számít (egy pékség a vásárlást méri, nem a leadet).
- **Organikus (F4):** a poszt a napja lefuttatásakor jelenik meg; az interakciók reakció / hozzászólás / megosztás / mentés arányban oszlanak (típusonként más arány); új követő = interakció × 0,05 + elérés × 0,002 (Reelsnél dupla), véletlen kerekítéssel; a hirdetések interakcióiból jövő követők 60/40 arányban oszlanak Facebook és Instagram között.
- **Ellenőrzés:** `npm test` (képlet- és történet-tesztek), `npm run sim -- samples/tasks/morzsa-pekseg.json samples/campaigns/morzsa-sales.json 14 --explain`.

---

## 7. Az MI szerepe

Szolgáltató: **Claude (Anthropic API)** (András döntése, 2026-11-30; a Gemini API feltételei a 18 év alattiak által használt appokat tiltják). Modell: **`claude-haiku-5-5`** (7.0; eredetileg `claude-opus-5-5`), a hivatalos `@anthropic-ai/sdk` csomaggal a functionsben (telepítés az F5-ben), szerveroldali tartalék-modellel (`fallbacks`) elutasítás esetére. A kötött kimenet structured outputs (`output_config.format`) JSON-sémával. Csak Cloud Functionből, kötött JSON-sémájú kimenettel; a promptok verziózott fájlok (`functions/prompts/`). Minden kimenet sémaellenőrzésen megy át mentés előtt; hibánál a modell egy semleges alapértéket használ (`Q = 0,5`) és ezt jelzi a felületen.

### 7.0 Megvalósítás (F5, 2026-11-30)

- **Modell: Claude Haiku 5.5** (`claude-haiku-5-5`) minden feladatra (András, 2026-11-30; az Opus 5.5 túl drága – mérés: `docs/ai-eval/README.md`, a Haiku döntései megegyeztek, kb. 35–40× olcsóbb). Egy hívás = egy `client.messages.create`, `output_config.format` JSON-sémával; Opus/Sonnet esetén `fallbacks: "default"` is (a Haikunak nincs szerveroldali tartaléka, ott az elutasítás a semleges hibaágra fut); erőfeszítés: pontozás, kommentek, válaszpontozás `low`, debrief és feladat-generálás `medium`. Kulcs: Secret Manager `ANTHROPIC_API_KEY` (a repóba nem kerül).
- A kép a Storage-ból base64-ként megy a modellnek (nem nyilvános URL-ként).
- A hirdetés közzétételkor `pending` állapotba kerül; a `onAdWritten` trigger egy hívással felülvizsgál és pontoz, majd `published` vagy `rejected` lesz. Azonos kreatív (tartalom-hash) eredménye gyorsítótárból jön (`creativeScores`). A poszt ütemezéskor kap pontszámot (`onPostWritten`), felülvizsgálat nélkül.
- Hozzászólások: a nap lefutása után (`onDayCreated`) a kód választja ki a célpontot, a szerzőt (kitalált név + kezdőbetű, ismétlés nélkül), a szándékot (kérdés 32%, dicséret 24%, vásárlási szándék 18%, panasz 18%, troll 8%) és a formát; a modell csak a szöveget írja, és megkapja a korábbi hozzászólásokat, hogy ne ismételjen. Napi 1–5 darab az interakciók arányában.
- Válaszpontozás: hangnem és segítőkészség a modelltől, gyorsaság a szimulált napokból (aznap/másnap 10, 2. nap 7, 3. nap 4, később 1); összpontszám 0,35·hangnem + 0,45·segítőkészség + 0,2·gyorsaság. A „közösségi szorzó” (jó válaszok átlaga ±5%, 2 napnál régebben megválaszolatlan hozzászólásonként −2%, legfeljebb −10%) az organikus elérést módosítja.
- Hiba vagy elfogyott keret esetén a hirdetés átlagos minőséggel (`Q = 0,5`) fut, és a felület ezt kiírja.
- Emulátorban a `functions/.env.local` `SMS_FAKE_AI=1` sora kamu MI-t kapcsol (determinisztikus válaszok, költség nélkül); a valódi kulcsot az emulátor a Secret Managerből olvassa, ha nincs kikapcsolva.

### 7.1 Kreatív-értékelés → `Q`

Bemenet: a hirdetés vagy poszt szövegei, CTA, formátum, elhelyezések, a kép rövid leírása (a képet is megkapja), a feladat briefje és personája, a kampány célja.
Kimenet: részpontok 0–10 között – **figyelemfelkeltés (hook)**, **érthetőség**, **ajánlat és előny**, **CTA és cél illeszkedése**, **közönséghez illeszkedés**, **formátum és elhelyezés** –, ezek súlyozott átlaga `Q` (0–1), plusz részpontonként egy mondat magyarul.
Gyorsítótár: a kreatív tartalmának hash-éhez kötve; ugyanaz a kreatív újra nem kerül értékelésre (következetesség és költség).

### 7.2 Debrief (kampány-értékelés)

A kampány lezárásakor (vagy kérésre) az MI megkapja a beállításokat, a napi adatokat és a 6.7 tényezőit, és magyarul ír: rövid összegzés, 3 erősség, 3 javítandó pont konkrét lépéssel, egy „ha újrakezdenéd” javaslat. Számot nem találhat ki: csak az átadott adatokra hivatkozhat (a prompt és a sémaellenőrzés ezt kikényszeríti: a hivatkozott számoknak szerepelniük kell a bemenetben).

### 7.3 Felülvizsgálat

4.4 szerint; kimenet: jóváhagyva/elutasítva, szabálypont-azonosító, indoklás.

### 7.4 Szimulált kommentek és üzenetek

Közzétett poszt és futó hirdetés alá a modell az aznapi interakciók arányában (napi max. 3–5 darab) kitalált kommenteket és üzeneteket ír: kérdés, dicséret, panasz, troll – a persona hangján, `Q` és az ajánlat alapján. A diák a **Beérkezett üzenetek** menüben válaszol; a válaszát az MI pontozza (gyorsaság szimulált napban, hangnem, segítőkészség), ez kis mértékben hat az organikus elérésre. A kitalált szereplők nevei generáltak, valódi személyre nem utalhatnak.

### 7.5 Feladat-generálás a tanárnak

A tanár néhány sorból (iparág, város, termék, cél, keret, nehézség) teljes feladatot kér: kitalált cég neve és bemutatása, brief, persona, piaci paraméterek (6.2) ésszerű tartományban, képtár-leírások, siker-kritérium. A tanár mindent szerkeszthet közzététel előtt.

### 7.6 Költségkorlát

Nincs kredit, de van napi korlát: diákonként napi N MI-hívás (alap: 40), osztályonként napi felső határ – a tanár állítja. A korlát elérésekor a felület jelez, a szimuláció MI nélkül fut tovább (`Q` a legutóbbi értékelés).

---

## 8. Tanári felület

### 8.1 Osztályok és diákfiókok

- Osztály létrehozása (név, tanév). Diákfiókok tömegesen: névsor beillesztése → a rendszer felhasználónevet (`osztálykód-becenév`) és olvasható jelszót generál → nyomtatható lista (PDF/print CSS).
- Jelszó-visszaállítás a tanárnál (új jelszó generálása). Diák nem állíthat be e-mailt.
- Osztály archiválása a tanév végén; törlése minden diákadattal együtt.

### 8.2 Feladatok

- Feladat = kitalált cég + brief + piac (6.2) + keretek: **cél** (pl. „100 lead 30 nap alatt”), **költségkeret** (Ft), **futamidő** (szimulált nap), **kötelező elemek** (pl. legalább 2 hirdetéssorozat, A/B teszt, 8 ütemezett poszt), **határidő** (valós dátum), engedélyezett gombok (6.1), felülvizsgálat be/ki.
- Forrás: **sablonkönyvtár** (a repóban 8–10 kész feladat: pékség, edzőterem, webshop, autószerviz, nyelviskola, rendezvény, helyi étterem, kozmetika, B2B szolgáltatás, alkalmazás), **MI-generálás** (7.5), vagy kézi.
- Megvalósítás (F6): a munkaterületek **kiadáskor** jönnek létre (`publishAssignment`), nem a diák első megnyitásakor – csoportmunkánál így egyszerű, és a tanár látja, ki nem kezdte el; újrafuttatva csak a még feladat nélküli diákok kapnak munkaterületet. Kötelező elem-típusok: legalább N hirdetéssorozat, legalább N hirdetés, A/B teszt, legalább N megjelent poszt, legalább N megválaszolt hozzászólás, kampányértékelés kérése; opcionális célszám a fő mutatóra. A sablonkönyvtár (`samples/tasks/`, 10 feladat) a `scripts/gen-templates.mjs`-szel készült (Haiku, kézzel átnézve), a hosting `public/templates/`-ből szolgálja.
- Kiadás osztálynak vagy kijelölt diákoknak; **egyéni vagy csoportos (2–3 fős) munka** – csoportosnál a tanár állítja össze a csoportokat, a csapat egy közös munkaterületen dolgozik, bármelyik tag léptethet és beadhat (a léptetést és a módosításokat a napló tagonként rögzíti).

### 8.3 Eredmények

- Feladatonként táblázat: diák, állapot, elköltött keret, fő eredménymutató, eredményenkénti költség, ROAS, kötelező elemek teljesítése, beadás ideje.
- **Összehasonlítás:** két-három diák kampánya egymás mellett, beállításokkal és grafikonnal – megbeszéléshez.
- **Kivetíthető rangsor** (nevek elrejthetők).
- Belenézés bármelyik diák munkaterületébe csak olvasásra; szöveges értékelés és pontszám a beadásra, amelyet a diák lát.
- Értékelési szempontrács feladatonként (pl. célválasztás, célzás, kreatív, optimalizálás, eredmény – súlyokkal), az MI-debrief javaslatot tesz, a tanár dönt.

### 8.4 Bevezető küldetések (oktatómód) – András döntése, 2026-12-01

Nem klasszikus „kattints ide” túra, hanem rövid, valódi feladatok: a diák a szimulátort használva tanulja meg a felületet. Megvalósítva az F6b-ben (2026-12-01); a részleteket András jóváhagyta.

**Diák – 3 küldetés**, minden diáknak automatikusan, kiadás nélkül, a **Feladatok** lista tetején, „Bevezető” csoportban.

| # | Küldetés | Cég, keret | Amit megtanul (lépések) |
|---|---|---|---|
| 1 | **Első posztjaid** | Morzsa Pékség, 5 nap, nincs hirdetési keret | oldal beállítása (név, profilkép, bemutatkozás) → poszt képpel „Közzététel ma” → 2 poszt ütemezése a Tervezőben (az egyik a „legjobb időpontra”) → 3 nap léptetése → Statisztikák: melyik poszt ért el többet → válasz egy hozzászólásra (Beérkezett üzenetek) |
| 2 | **Első hirdetésed** | Morzsa Pékség, 7 nap, 20 000 Ft | kampány létrehozása céllal → hirdetéssorozat (közönség, keret, elhelyezés) → hirdetés (kép, szöveg, gomb) → közzététel, felülvizsgálat → 3 nap léptetése → jelentés megnyitása → „Miért?” elolvasása → egy fogalom (ⓘ) megnyitása → futtatás a végéig |
| 3 | **Mentsd meg a kampányt** | Morzsa Pékség, 10 nap, 40 000 Ft | a munkaterület egy **előre elrontott** kampánnyal indul, 3 nap már lefutott (országos közönség, rossz cél, gyenge kreatív – a `samples/campaigns/morzsa-mistakes.json` mintájára) → lebontás megnézése (kor, elhelyezés) → közönség javítása → új kreatív → A/B teszt → maradék keret elosztása → futtatás a végéig → kampányértékelés kérése → beadás önértékeléssel |

- **Feloldás:** a küldetések sorban nyílnak; a következőt akkor lehet elindítani, ha az előző minden lépése kész (a szerver ellenőrzi). Bármelyik **újrakezdhető** (a munkaterület nullázódik); egy már elkezdett küldetés nem zárolódik vissza.
- **Küldetés-panel:** a jobb szélen összecsukható panel a lépéslistával (1100 px alatt alulról felhúzható sáv, alapból összecsukva; „Mutasd”-ra összecsukódik, hogy ne takarja a kiemelést). Lépésenként cím, 1–2 mondat „miért fontos”, és **„Mutasd”** gomb: átvisz a megfelelő oldalra, és borostyán keretes kiemeléssel + rövid buborékkal megmutatja, hová kell kattintani. A lépések **sorrendje ajánlott, nem kötelező**; a következő teendő kiemelve. A panel minden menüpontnál látszik, amíg a küldetés munkaterülete van nyitva.
- **Automatikus pipa:** a lépés akkor kész, ha a munkaterület adataiból teljesül (pl. van ütemezett poszt, van közzétett hirdetés, `simDay ≥ 3`). Ami adatból nem látszik (pl. „Miért?” vagy fogalom megnyitása), azt a kliens rögzíti a munkaterület `tutorial.seen` mezőjében. A lépések és ellenőrzéseik egy közös modulban vannak (`engines/tutorial/`), tesztelve.
- **Küldetés vége:** rövid összefoglaló („Ezt tanultad: …”, a fogalmak linkjeivel), gomb a következő küldetésre. A 3. küldetés beadással zárul, a tanár látja, de nem kell értékelnie.
- A küldetések MI-hívásai a napi keretbe számítanak (7.6). Küldetésben a Kezdőlap teendőlistája a panelre mutat, és hirdetési keret nélkül a felső sávban nincs keretmérő.

**Tanár – bevezető**, a `/tanar` oldalon ugyanilyen panellel, amíg be nem zárja (később a súgó menüből újranyitható):
1. **Próbaosztály** létrehozása egy gombbal a panelen („Próbaosztály”, kód `proba`, foglaltság esetén `proba2`…, 1 próbadiák) – a belépőcédula azonnal megnyílik a jelszóval, hogy egy privát ablakban diákként is kipróbálhassa.
2. Belépőcédulák megnyitása.
3. Feladat a sablonkönyvtárból → szerkesztés (cél, keret, napok, kötelező elemek, szempontrács).
4. Kiadás a próbaosztálynak.
5. (Diákként belépve 1–2 nap futtatás – ezt a panel csak javasolja.)
6. Eredmények: belenézés, értékelés, összehasonlítás, rangsor.
7. Próbaosztály törlése (vagy megtartása).

A pipák itt is adatból jönnek (van osztály, van diák, van kiadott feladat, van értékelés).

**Tanári rálátás:** az Eredmények / Áttekintés mutatja diákonként a bevezető haladását (pl. „2/3 küldetés, 5/9 lépés”).

---

## 9. Feladat-életciklus a diáknál

1. **Feladatok** → megnyitja a kiadott feladatot → létrejön a munkaterülete (oldal, hirdetési fiók a keretével, naptár a kezdőnapon).
2. Beállítja az oldalt (név, profilkép, bemutatkozás – a briefből).
3. Tartalmat tervez (Tervező), közönséget ment, kampányt épít.
4. **Közzététel** → felülvizsgálat → futás.
5. Léptet, figyeli a jelentést, optimalizál.
6. A futamidő végén a kampány lezárul → **debrief** (7.2).
7. **Beadás** rövid önértékeléssel (mit csinálna másképp). Beadás után a munkaterület csak olvasható; a tanár visszanyithatja.

---

## 10. Adatmodell (Firestore)

Saját, új Firebase-projekt (András döntése, 2026-11-30): elkülönül a kereskedelmi hubtól (`mrashub`), a kiskorú diákok adatai nem keverednek a hub felhasználóival. Előtag nincs.

- `settings/teacher`: email – az egyetlen tanár címe; csak a seed-szkript írja (kliensről tiltva)
- `settings/sim`: a modell alapparaméterei (6.2), tanár írja
- `classes/{classId}`: teacherUid, name, year, code, archived, createdAt
- `students/{uid}`: classId, username, displayName, createdAt – csak function írja (fiók-létrehozás custom tokennel, jelszó hash a function oldalán: `studentSecrets/{uid}`, kliensről tiltva)
- `assignments/{id}`: classId, title, company{name, description}, brief, goal, target{value}?, market{} (6.2), requirements[{type, n?}], rubric[{key, label, weight}], budget, days, deadline (ISO dátum), mode (individual|group), options{allowRunToEnd, review}, status (draft|published|closed), createdAt
- `workspaces/{id}`: assignmentId, classId, memberUids[] (1–3), summary{spend, impressions, clicks, …, metric, result, cpr, roas, campaigns, adsets, ads, abTests, posts, replies, comments, debriefs, avgQ} (a tanári táblához, `advanceDay` és a beadás frissíti), log[] (ki mit léptetett/módosított), simDay (a következő lefuttatandó nap indexe), simDate, page{name, category, bio, profile{path,url}, cover{path,url}}, budgetLeft, status (active|submitted|reopened), submission{text, at}, grade{score, comment, rubric{}}
- `workspaces/{id}.followers`: { fb, ig } – a követők száma, a feladat `market.organic.followers`-éből indul, csak function írja
- `workspaces/{id}/sim/state`: a motor állapota (tanulás, kumulált megjelenítések, előző napi eredmények) – csak function írja
- `workspaces/{id}/posts/{postId}`: surface (fb|ig), kind (post|story|reels), type (image|carousel|text|story|reels), text, media[{path,url}], link, hashtags, location, topic, day (napindex), time ("18:00"), hour, video{length, note}, status (draft|scheduled|published), publishedDay, q, qDetail{}, organic{reach, engagements, reactions, comments, shares, saves, newFollowers} – a `published` állapotot, a `publishedDay`-t és az `organic`-ot csak `advanceDay` írja; közzétett poszt nem szerkeszthető
- `workspaces/{id}/audiences/{id}`: name, targeting{}
- `workspaces/{id}/campaigns/{id}`, `…/adsets/{id}`, `…/ads/{id}`: a 4.2 mezői, on, status (kampány, sorozat: draft|published; hirdetés: draft|pending|published|rejected – a diák csak draft/pending állapotot ír, a `by` mezőben a saját uid-jával; a felülvizsgálat teszi published/rejected állapotba), review{status, policyId, reason, note} és q, qDetail (csak function); az adsets campaignId-t, az ads campaignId-t és adsetId-t tárol, a start/end a feladat napindexe. Csak a közzétett elem fut a szimulációban.
- `workspaces/{id}/days/{yyyy-mm-dd}`: day, date, rows{campaigns, adsets, ads} (napi számok, a 6.7 tényezők és hirdetéssorozatonként a lebontás kor, nem, elhelyezés szerint), totals – **csak function írja** (`advanceDay`)
- `workspaces/{id}/inbox/{id}`: kind (comment|message), intent, refType (post|ad), refId, refText, author, text, simDay, date, reply{text, simDay, by, at, score, tone, helpfulness, speed, feedback} – a hozzászólást a function írja, a diák egyszer válaszol (`reply.text`), a pontszámot a function írja
- `workspaces/{id}/debriefs/{campaignId}`: summary, strengths[], improvements[{problem, step}], restart, simDay, promptVersion – csak function
- `creativeScores/{hash}`: q, detail{}, promptVersion, createdAt – csak function
- `aiUsage/{uid}_{yyyy-mm-dd}` és `aiUsage/class_{classId}_{yyyy-mm-dd}`: count – a napi MI-keret (7.6), csak function
- `loginAttempts/{username}`: failures[] (időbélyegek), updatedAt – a diákbelépés zárolása (11.), csak function
- Bevezető (8.4): a küldetések leírása, lépései és ellenőrzései a repóban vannak (`engines/tutorial/`, a böngésző és a functions közösen használja). A `startMission({ n, restart })` callable osztályonként egy feladatdokumentumot ír belőlük (`assignments/bevezeto-{n}-{classId}`, `tutorial: n` jelöléssel – a tanári listák kiszűrik), és a diáknak egy rendes munkaterületet ad (`workspaces/bevezeto-{n}-{uid}`, `tutorial{mission, seen[]}`); így az `advanceDay`, a felülvizsgálat és az összesítő változatlanul működik. A 3. küldetés munkaterülete az elrontott kampánnyal (`seed-campaign`, `seed-adset`, `seed-ad`) és 3 lefutott nappal indul. A diák csak a `tutorial.seen`-t írhatja (max. 40 elem): oldalmegnyitások (`route:…`), `report`, `breakdown`, `glossary`, és a kész küldetés jele (`complete`). Tanári bevezető: `settings/teacherTutorial` {closed, seen[]}, csak a tanár írja és olvassa.
- Storage: `workspaces/{id}/media/…` (feltöltött képek, WebP-re konvertálva, max. 2 MB), `templates/…` (képtár)

Rules: diák csak a saját munkaterületét olvassa és a beállításait írja (kampány, poszt, közönség), a számokat (`days`, `q`, `review`, `inbox` generált részei) nem; tanár a saját osztályainak munkaterületét olvassa, a `grade`-et írja.

---

## 11. Auth és adatvédelem

- A diákok jellemzően kiskorúak: **nincs e-mail, nincs valódi név kötelezően** (a tanár beceneveket is adhat). A felhasználónév és a generált jelszó a tanárnál van.
- Belépés: a function ellenőrzi a felhasználónév + jelszót, és custom tokent ad (`signInWithCustomToken`). Hibás jelszónál lassítás (5 próbálkozás / 10 perc).
- Az MI-nek csak a feladat és a diák által írt hirdetésszöveg megy; a diák neve, felhasználóneve nem.
- Adatmegőrzés: osztály törlése minden adatot töröl; archivált osztály 1 év után automatikusan törlődik *(javaslat)*.
- Rövid adatkezelési tájékoztató a belépőoldalon (iskolai használatra, magyarul).
- Lábléc minden oldalon: „Oktatási szimulátor. Nem kapcsolódik a Metához, a Facebookhoz vagy az Instagramhoz.”

---

## 12. Arculat

- **Elrendezés:** a megszokott hirdetéskezelő-logika – bal oldali menüsáv, felső sáv, fehér kártyák világos szürke háttéren, sűrű táblázatok, jobb oldali összefoglaló panel a varázslóban. Ettől lesz átvihető a tudás.
- **Saját identitás:** saját „SMS” logó és szín, saját ikonkészlet (Tabler Icons outline), saját betűtípus. Nem használunk Meta-kéket, Meta-ikonokat, Facebook- vagy Instagram-logót; a felületeket szöveges címke + semleges ikon jelöli („FB hírfolyam”, „IG történet”).
- **Előnézetek:** saját, semleges poszt-kártya (profilkép, név, szöveg, kép, gomb), nem a Facebook pixelpontos mása.
- **Választott irány (András, 2026-11-30): „Petrol és borostyán”** – a `design/arculat-javaslatok.html` B palettája és betűi, lekerekített formákkal, sötét menüsávval, kényelmes sűrűséggel. A tokenek az F1-ben a `public/css/tokens.css`-be kerülnek, máshol nyers szín nem lehet.

| Token | Érték | Szerep |
|---|---|---|
| `side` | `#0d3540` | menüsáv háttere |
| `side-fg` / `side-active` / `side-active-fg` | `#bcd3d8` / `#15505f` / `#ffffff` | menüpont, kijelölt menüpont |
| `primary` / `primary-fg` | `#0f6e7e` / `#ffffff` | fő gomb, link, kijelölt fül, kapcsoló, grafikon fő sorozata |
| `accent` | `#f2a516` | kiemelés: a második grafikonsorozat, a logó harmadik oszlopa; szövegszínnek nem |
| `app-bg` / `surface` | `#f2f5f5` / `#ffffff` | alkalmazás háttere, kártya és panel |
| `line` | `#d8e1e3` | keret, elválasztó |
| `ink` / `muted` | `#10262b` / `#56696e` | szöveg, másodlagos szöveg |
| `ok-bg` / `ok` | `#e2f4e9` / `#17603a` | Aktív |
| `warn-bg` / `warn` | `#fff1d6` / `#7f5200` | Ütemezve, figyelmeztetés |
| `bad-bg` / `bad` | `#fde4e4` / `#a01f1f` | Elutasítva, hiba, törlés |
| tanulás | `primary` 12%-os tónusa + `primary` | Tanulási szakasz |

- **Betűk (Google Fonts):** IBM Plex Sans 400/500/600 minden szöveghez (címsor 600); **IBM Plex Mono** 400/500 minden számhoz táblázatban, mutatóban, grafikonfeliratban (`font-variant-numeric: tabular-nums`).
- **Formák:** gomb és beviteli mező 8 px, kártya és panel 12 px, címke 6 px sugár. Nincs árnyék és színátmenet; a kártyát vékony `line` keret választja el. Fókuszban a mező `primary` keretet és halvány `primary` gyűrűt kap.
- **Sűrűség:** kényelmes – 14 px alapméret, táblázatsor 12 px függőleges belső margóval.
- **Gombok:** kitöltött `primary` = a nézet fő művelete (nézetenként egy), körvonalas = másodlagos, szöveges = harmadlagos, piros körvonalas = törlés. Mondatkezdő nagybetű, igével kezd („Közzététel”, „Következő nap”).
- **Logó:** szövegbuborék három oszloppal (kettő fehér, a harmadik `accent`) `primary` alapon, mellette „SMS” felirat IBM Plex Sans 600-zal; a teljes menüsávban alatta „Social Marketing Simulator”.
- Sötét téma nincs (a hirdetéskezelők világosak; a menüsáv sötét).

---

## 13. Technika

- Front end: vanilla JS (ES modulok), HTML, CSS; nincs framework, nincs bundler (ahogy a hubnál). Grafikonok: saját, könnyű SVG-rajzoló (`public/js/chart.js`) – függőség nélkül.
- `engines/sim/`: a szimulációs modell, tiszta függvények, böngészőben (becslés, előnézet) és functionben (a hivatalos napi léptetés) ugyanaz a kód.
- Firebase: Auth (Google a tanárnak, custom token a diáknak), Firestore, Storage, Cloud Functions (Node 22, europe-west1). Hosting: **Firebase Hosting, `<projekt-azonosító>.web.app` címen** (András döntése, 2026-11-30); saját domain nincs, a hub márkájához nem kötjük.
- Helyi fejlesztés: `npm run emulators` (saját portok, hogy a testvérappok emulátoraival ne ütközzön: Auth 9109, Firestore 8090, Functions 5011, Storage 9209, UI 4010), `npm run dev:seed` (teszttanár és tesztdiák), `npm run serve` (http://localhost:5180). Útvonalak: `/` belépés, `/app` diák, `/tanar` tanár.
- Tesztek: `node --test`, a modellre képletenkénti tesztek és „történet-tesztek” (pl. „szűk közönség → drágább CPM”, „túl gyakori módosítás → elhúzódó tanulás”, „ugyanaz a mag → ugyanaz az eredmény”).
- Új függőség csak kérdés után.

### 13.1 Telefonos nézet

1000 px alatt: a táblázatok kártyalistává alakulnak, a varázsló lépésenként egy oszlopban, a Tervező lista nézetben. Minden funkció elérhető, de a belépés után egy sáv jelzi: „PC-n kényelmesebb.”

---

## 14. Fejlesztési fázisok

Építési sorrend, nem kiadási szintek. Fázis végén `DEVLOG.md`-bejegyzés, utána megállás és jóváhagyás.

- **F0 – Spec és repó** (ez): spec, CLAUDE.md, README, nyitott kérdések lezárása.
- **F1 – Váz és arculat:** Firebase-projekt, Hosting, belépés (tanár Google, diák custom token), alap elrendezés (bal sáv, felső sáv), arculati változatok.
- **F2 – Szimulációs motor:** `engines/sim/` a 6. szerint, tesztekkel, egy parancssoros futtatóval (`node scripts/sim-run.mjs <feladat.json> <kampány.json>`) a paraméterek hangolásához.
- **F3 – Hirdetéskezelő:** lista nézet, varázsló, közönségek, napi léptetés functionben, jelentések, „Miért?”.
- **F4 – Organikus rész:** Tartalom, Tervező, Statisztikák, organikus modell.
- **F5 – MI:** kreatív-értékelés, felülvizsgálat, debrief, kommentek és üzenetek, feladat-generálás, napi korlát.
- **F6 – Tanári felület:** osztályok, diákfiókok, feladatok és sablonkönyvtár, eredmények, összehasonlítás, rangsor, értékelés.
- **F6b – Bevezető küldetések** (8.4): 3 diák-küldetés, küldetés-panel „Mutasd” kiemeléssel, tanári bevezető próbaosztállyal, haladás a tanári oldalon.
- **F7 – Végigpróba:** egy valódi órán (vagy kollégákkal) végigjátszott feladat, hangolás, telefonos nézet, adatkezelési tájékoztató.

---

## 15. Nyitott kérdések

1. ~~**Firebase-projekt**~~ – **eldöntve (2026-11-30): saját, új projekt** (10.). A tanárok belépése ezért nem közös a hubbal.
2. ~~**Hosting és cím**~~ – **eldöntve (2026-11-30): Firebase Hosting, `*.web.app`** (13.). A cím a projektazonosítóból jön, ezért azt az F1-ben úgy válasszuk, hogy jól mutasson (pl. `sms-simulator`).
3. ~~**Kik a tanárok**~~ – **eldöntve (2026-11-30): csak András.** Nincs meghívó, nincs tanárlista, nincs admin-szerep. A kollégák diákfiókot kapnak (egy „Kollégák” osztályban), ha ki akarják próbálni.
4. ~~**Arculat**~~ – **eldöntve (2026-11-30): „Petrol és borostyán”, IBM Plex Sans + Plex Mono, lekerekített, sötét menüsáv, kényelmes** (12.).
5. ~~**Csoportmunka**~~ – **eldöntve (2026-11-30): igen**, 2–3 fős közös munkaterület (8.2, 10.).
6. ~~**Pénznem és piac**~~ – **eldöntve (2026-11-30): Ft és kitalált magyar városok.**
7. ~~**Videó**~~ – **eldöntve (2026-11-30): videó-helyettesítő** (borító + hossz + leírás), valódi videófeltöltés nincs.
8. ~~**MI-költség**~~ – **eldöntve (2026-11-30): diákonként napi 40 MI-hívás**, a tanár módosíthatja (7.6).
9. ~~**MI-szolgáltató**~~ – **eldöntve (2026-11-30): Claude (Anthropic API)**, `claude-haiku-5-5` (7.0, az Opus helyett, mérés után).
