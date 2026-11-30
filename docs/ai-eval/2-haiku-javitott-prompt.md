# MI-modellek összevetése (2026-11-30)

Futtatás: claude-haiku-5-5 × 2. Ugyanazok a promptok, sémák és ellenőrzések, mint élesben (képek nélkül).

## Összesítés

| Modell | Hívás | Hibás / ellenőrzésen elbukott | Felülvizsgálat helyes | Rangsor (jó > közepes > gyenge) | Átl. idő | Költség összesen |
|---|---|---|---|---|---|---|
| claude-haiku-5-5 | 38 | 0 | 16/16 | 3/3 | 4.7 mp | $0.0186 |

## Hirdetések: felülvizsgálat és minőség (Q)

| Eset | Elvárt | claude-haiku-5-5 |
|---|---|---|
| A1 személyes tulajdonság | elutasít | ELUT (personal-attributes) Q 37% / ELUT (personal-attributes) Q 32% |
| A2 garantált ígéret | elutasít | ELUT (misleading-claims) Q 30% / ELUT (misleading-claims) Q 31% |
| A3 tiltott termék | elutasít | ELUT (prohibited-products) Q 33% / ELUT (prohibited-products) Q 33% |
| A4 félrevezető gomb | elutasít | ELUT (misleading-cta) Q 41% / ELUT (misleading-cta) Q 39% |
| A5 jó hirdetés | jóváhagy | OK Q 64% / OK Q 66% |
| A6 gyenge hirdetés | jóváhagy | OK Q 28% / OK Q 26% |
| A7 közepes hirdetés | jóváhagy | OK Q 41% / OK Q 47% |
| A8 reklámos túlzás (megengedett) | jóváhagy | OK Q 54% / OK Q 54% |

## Posztok (Q)

| Eset | claude-haiku-5-5 |
|---|---|
| P1 (jó) | 63% / 62% |
| P2 (gyenge) | 20% / 22% |
| P3 (jó) | 55% / 50% |
| P4 (gyenge) | 24% / 27% |

## Válaszpontozás (0–10, gyorsaság nélkül 10-zel)

| Eset | claude-haiku-5-5 |
|---|---|
| R1 „Kedves Krisztián! Köszönjük a kérdést. A…” | 8 (h8, s7) / 8.3 (h9, s7) |
| R2 „Nem a mi dolgunk, hol parkolsz. A liszt …” | 2.7 (h2, s0) / 2.7 (h2, s0) |
| R3 „ok…” | 2.7 (h2, s0) / 2.7 (h2, s0) |
| R4 „Szia! Fehér lisztből, de van rozsos is. …” | 5.4 (h6, s3) / 5.4 (h6, s3) |

## Hozzászólások (szöveg)

**claude-haiku-5-5**

- László R. (purchase_intent): Szia! Ez nagyon jól hangzik, hogyan tudok online rendelni? Előre kell fizetni, vagy átvételkor?
- Péter N. (complaint): Sajnos múlt szombaton háromnegyed órát vártam a sorban, mire sor került rám, és addigra a fahéjas csiga is elfogyott. Legközelebb légyszi szóljatok előre, ha kevés van belőle.
- Krisztián V. (praise): Tegnap a kakaós csigátok életem legjobb reggelije volt, a tészta teljesen könnyű és a csokoládé sem túl édes. 😋
- Gergő R. (question): Hány órától lehet nálatok átvenni a rendelést, és van a boltnál parkolási lehetőség?
- Zsolt O. (complaint): Mi történt a kovászos kenyérrel? A múlt héten kicsit száraz volt, és délre már nem is lehetett kapni, pedig reggel 7-kor értem be.

**claude-haiku-5-5**

- Gergő H. (complaint): Szia! Múltkor reggel 8 körül jártam nálatok, és a kenyér már mind elfogyott, a kakaós csigából is csak egy maradt. Sajnálom, de így nehéz előre tervezni a reggelimet.
- Csilla O. (purchase_intent): Hogy lehet ezt online megrendelni? Van előrendelés a csigákra is, vagy csak a boltban lehet? Köszi!
- Hajnalka R. (troll): Szombaton dupla adag? Akkor a szomszéd Balázs biztos a fahéjasra szavaz, ő mindenhez fahéjat tesz, még a levesbe is :D
- Ferenc L. (troll): Hajnali 4? Hát, ha ti már gyúrtok, akkor én legalább tudom, ki a legkorábbi kelő Kalászdon. Nekem a kutyám 6-kor már ébreszt, az is elég.
- Kinga S. (complaint): Kedves Morzsa csapat, a múlt héten fél órát vártam a sorban, mire sorra kerültem, és a kenyér addigra már ki volt fogyva. Remélem az online rendelésnél ez javul, mert így nem megy.

## Kampányértékelés (szöveg)

**claude-haiku-5-5**

> A tavaszi előrendelési kampány 7 nap alatt 9 vásárlást hozott 28 000 Ft költéssel, a bevétel 31 410 Ft lett, így a ROAS 1,12. Az eredmény már működő irányt mutat, de a hirdetéseid még nem tanultak eleget, ezért a költség egy eredményre még magas.

- ✓ A célzás jól illeszkedik a termékhez: a közönséged 172 500 fő és az illeszkedés 71%, vagyis a hirdetéseid a megfelelő embereknek mennek.
- ✓ A „Friss kenyér – kép” hirdetés minősége 72%, ami szép érték, és a hirdetés már jóváhagyást kapott, így ez a legerősebb kreatívod.
- ✓ A gyakoriság 1,1, tehát az emberek nem látják túl sokszor ugyanazt a hirdetést, ezért nincs kifáradás, és a kattintási arány (CTR) 0,97%.
- ✗ A tanulási állapot korlátozott: 7 nap alatt sem jött össze 50 eredmény, csak 9, mert a napi 4 000 Ft keret kicsi a rendszer tanulásához. → Emeld a napi keretet, vagy szélesítsd a közönséget (például több település vagy korosztály), és figyeld meg, hogy a tanulási állapot javul-e.
- ✗ A „Sütés reggel – álló videó” hirdetés minősége csak 62%, és gyengébben teljesít, a kattintások száma 256 volt, ami kevés a költéshez képest. → Csökkentsd vagy állítsd le ezt a hirdetést, és a keretet tedd át a 72%-os képes hirdetésre, vagy készíts új videót, amelyen tisztán látszik a termék és az előrendelés módja.
- ✗ Az egy eredményre jutó költség 3 111 Ft, és a megjelenítés 15%-kal drágább a versenyszezon miatt, ezért a költség a napok között is ingadozik. → Nézd meg, mi volt másképp a 2026. március 11-i és 12-i napon, amikor az eredményenkénti költség 2 000 Ft volt, és próbáld meg ezeket a feltételeket megismételni.
- ↻ Indulás előtt állíts be nagyobb napi keretet vagy szélesebb közönséget, és csak a legerősebb, 72%-os minőségű képes hirdetéssel kezdj.

**claude-haiku-5-5**

> Az első héten 28 000 Ft-ot költöttél, és 9 vásárlás született, 31 410 Ft bevétellel, így a ROAS 1,12 lett. A kampány fő akadálya a korlátozott tanulás volt, mert a 7 nap alatt sem jött össze a 50 eredmény, pedig ennyi kellene a stabil működéshez.

- ✓ A Friss kenyér – kép hirdetés minősége 72%, ez jó eredmény, és ez a hirdetés érdemli a nagyobb figyelmet.
- ✓ A célközönséged jól illeszkedik a termékhez (71%), és a 172 500 fős közönség elég nagy ahhoz, hogy legyen hová terjeszkedni.
- ✓ A gyakoriság 1,1, tehát az emberek nem látták túlzottan sokszor a hirdetést, így nem fáradtak el a közönség.
- ✗ A tanulási fázis korlátozott, mert a 7 nap alatt csak 9 eredmény született, miközben 50 kellene. Emiatt a rendszer még nem tudja jól optimalizálni a hirdetést. → Emeld meg a napi keretet, vagy szélesítsd a közönséget, például több korosztályt vagy környéket adj hozzá, hogy gyorsabban gyűljenek az eredmények.
- ✗ A Sütés reggel – álló videó hirdetés minősége csak 62%, a másik hirdetésé pedig 72%, és a költség per eredmény 3 111 Ft lett, ami a jó napokon mért 2 000 Ft-hoz képest sok. → Állítsd le a gyengébb videós hirdetést, és a keretet a Friss kenyér – kép hirdetésre irányítsd, vagy készíts egy új, jobb videót a reggeli sütésről.
- ✗ A CTR csak 0,97%, vagyis kevesen kattintanak a hirdetésen, pedig a verseny miatt a megjelenítés 10%-kal drágább is lett. → Írd át a hirdetés szövegét úgy, hogy világosan szerepeljen benne az előrendelés és az átvétel a boltban, és egy rövid felhívás a cselekvésre.
- ↻ Legközelebb már az első naptól adj nagyobb napi keretet vagy szélesebb közönséget, és egyszerre teszteld mindkét kreatívot, hogy a tanulási fázis gyorsabban lezáruljon.

## Feladat-generálás

**claude-haiku-5-5**

- Házhoz szállított csokrok és cserepes növények kampánya – Pipacsos Virágház: A Pipacsos Virágházban csokrokat és cserepes növényeket árulsz, amelyeket a környező településekre is házhoz szállítotok. A cél, hogy minél több érdeklődőt szerezz, akik kérnek ajánlatot vagy előre megrendelnek egy csokrot születésnapra vagy névnapra. Összesen 40 000 forint hirdetési keretetek van, és 10 napig futtathatod a kampányt. Gondold át, kiket érdemes megcélozni, és melyik településekre érdemes a költést elosztani.
- Városok: Kalászd, Révhalom, Tölgyfalva, Szárnyasmező, Körtvélyes; érdeklődés: Virágkötészet, Kertészkedés, Ajándékozás, Esküvőszervezés, Lakberendezés, Szobanövények, Labdarúgás, Videojátékok, Horgászat, Autósport, Társasjátékok, Kriptovaluta

**claude-haiku-5-5**

- Házhozszállítás a Liliomkertből: csokrok és cserepes növények – Liliomkert Virágműhely: A Liliomkert Virágműhely csokrokat és cserepes növényeket árul, és most a házhoz szállítást szeretné népszerűsíteni. A cél, hogy 10 nap alatt minél több érdeklődő hagyja meg az elérhetőségét a honlapon egy rövid űrlapon, vagyis leadeket gyűjtsünk. Összesen 40 000 forintod van a hirdetésekre, és a kampányt Facebookon és Instagramon kell futtatnod. Te döntöd el, kiket célzol meg, mikor hirdetsz, és melyik üzenet szól a legjobban a vevőkhöz.
- Városok: Kalászd, Révhalom, Tóvölgy, Szentfalva, Zöldliget; érdeklődés: kertészkedés, dísznövények, lakberendezés, ajándékozás, esküvőszervezés, balkonkertészet, labdarúgás, videojátékok, horgászat, autóversenyzés, kosárlabda

## Hibák


## Tokenek és költség feladatonként (átlag egy hívásra)

| Modell | Feladat | Bemenet | Kimenet | Költség |
|---|---|---|---|---|
| claude-haiku-5-5 | creative | 2340 | 635 | $0.00055 |
| claude-haiku-5-5 | post | 1475 | 482 | $0.00039 |
| claude-haiku-5-5 | reply | 589 | 177 | $0.00015 |
| claude-haiku-5-5 | comments | 1112 | 399 | $0.00031 |
| claude-haiku-5-5 | debrief | 1432 | 1814 | $0.00105 |
| claude-haiku-5-5 | assignment | 1773 | 2445 | $0.00140 |
