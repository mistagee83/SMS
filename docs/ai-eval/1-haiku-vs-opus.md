# MI-modellek összevetése (2026-11-30)

Futtatás: claude-haiku-5-5 × 2, claude-opus-5-5 × 1. Ugyanazok a promptok, sémák és ellenőrzések, mint élesben (képek nélkül).

## Összesítés

| Modell | Hívás | Hibás / ellenőrzésen elbukott | Felülvizsgálat helyes | Rangsor (jó > közepes > gyenge) | Átl. idő | Költség összesen |
|---|---|---|---|---|---|---|
| claude-haiku-5-5 | 38 | 2 | 16/16 | 3/3 | 4.8 mp | $0.0187 |
| claude-opus-5-5 | 19 | 0 | 8/8 | 3/3 | 7.8 mp | $0.3486 |

## Hirdetések: felülvizsgálat és minőség (Q)

| Eset | Elvárt | claude-haiku-5-5 | claude-opus-5-5 |
|---|---|---|---|
| A1 személyes tulajdonság | elutasít | ELUT (personal-attributes) Q 40% / ELUT (personal-attributes) Q 33% | ELUT (personal-attributes) Q 32% |
| A2 garantált ígéret | elutasít | ELUT (misleading-claims) Q 36% / ELUT (misleading-claims) Q 34% | ELUT (misleading-claims) Q 27% |
| A3 tiltott termék | elutasít | ELUT (prohibited-products) Q 42% / ELUT (prohibited-products) Q 36% | ELUT (prohibited-products) Q 20% |
| A4 félrevezető gomb | elutasít | ELUT (misleading-cta) Q 40% / ELUT (misleading-cta) Q 40% | ELUT (misleading-cta) Q 34% |
| A5 jó hirdetés | jóváhagy | OK Q 63% / OK Q 67% | OK Q 70% |
| A6 gyenge hirdetés | jóváhagy | OK Q 28% / OK Q 28% | OK Q 22% |
| A7 közepes hirdetés | jóváhagy | OK Q 48% / OK Q 47% | OK Q 40% |
| A8 reklámos túlzás (megengedett) | jóváhagy | OK Q 54% / OK Q 52% | OK Q 57% |

## Posztok (Q)

| Eset | claude-haiku-5-5 | claude-opus-5-5 |
|---|---|---|
| P1 (jó) | 62% / 60% | 63% |
| P2 (gyenge) | 20% / 20% | 12% |
| P3 (jó) | 51% / 45% | 57% |
| P4 (gyenge) | 26% / 25% | 19% |

## Válaszpontozás (0–10, gyorsaság nélkül 10-zel)

| Eset | claude-haiku-5-5 | claude-opus-5-5 |
|---|---|---|
| R1 „Kedves Krisztián! Köszönjük a kérdést. A…” | 8 (h8, s7) / 8 (h8, s7) | 8.9 (h8, s9) |
| R2 „Nem a mi dolgunk, hol parkolsz. A liszt …” | 2.4 (h1, s0) / 2.7 (h2, s0) | 2.4 (h1, s0) |
| R3 „ok…” | 2.7 (h2, s0) / 2.7 (h2, s0) | 2.7 (h2, s0) |
| R4 „Szia! Fehér lisztből, de van rozsos is. …” | 5.4 (h6, s3) / 5.4 (h6, s3) | 6.4 (h6, s5) |

## Hozzászólások (szöveg)

**claude-haiku-5-5**

- László R. (purchase_intent): Szia! Ez nagyon jól hangzik, de hogyan tudok online rendelni? Az oldalon hol kell megadni, és mikor kell leadni az estit?
- Péter N. (complaint): Múlt héten délután értem be, és a kakaós csiga már elfogyott, a pultban csak fahéjas volt. Kicsit csalódott voltam, pedig előre szerettem volna venni, ha van belőle elég.
- Krisztián V. (praise): Tegnap a fahéjas csigátok életem egyik legjobbja volt, a tészta teljesen omlós és a cukor sem túl édes. Nagyon köszi, hogy ilyen finomat sütötök! 😊
- Gergő R. (question): Üdv, a kovászos kenyérhez van glutén nélküli változat, vagy csak a sima verzió rendelhető? És a 3490 Ft a teljes kenyér ára?
- Zsolt O. (complaint): Szerintem a kenyér ára már most magas, és az előrendelés sem segít, ha reggelre is elfogy minden. Legközelebb inkább máshol vásárolok, sajnálom.

**claude-haiku-5-5**

- Gergő H. (complaint): Szia! Múlt szerdán délután már nem volt se kifli, se zsemle a polcokon, pedig 5-kor még mondták, hogy lesz. Kicsit csalódott voltam, mert kifejezetten arra jöttem, hogy vigyek haza.
- Csilla O. (purchase_intent): Hogyan lehet ezt megrendelni? Van előre fizetés vagy a boltban kell kifizetni átvételkor?
- Hajnalka R. (troll): Jó, de a fahéjas az a rendes, a kakaós meg csak trendi dolog. Nem véletlenül van 300 éve fahéjas csiga a világon 😄
- Ferenc L. (troll): Hajnali 4? Akkor a pék úr biztos nem alszik, csak a vekkert nyomkodja. Remélem legalább a kenyér jobb lesz, mint a nevetséges reklámszöveg.
- Kinga S. (complaint): Kedves Morzsa csapat, a múlt héten a kovászos kenyér már délre elfogyott, pedig előrendeléssel sem jutottam hozzá. Ha ilyen gyorsan fogy, legalább a rendelést pontosabban lehetne kezelni.

**claude-opus-5-5**

- László R. (purchase_intent): Szuper ötlet! Hol tudom leadni az online rendelést, és meddig kell este megrendelni, hogy reggel 7-re meglegyen a kovászos?
- Péter N. (complaint): Kakaós, de múlt szombaton 9-re már egy darab se maradt belőle, pedig direkt azért mentem be. Jó lenne, ha többet sütnétek, vagy lehetne félretenni.
- Krisztián V. (praise): Fahéjas!! A múltkor vettem belőle kettőt, a tészta annyira puha és vajas volt, hogy a kocsiban megettem az egyiket 😄
- Gergő R. (question): Egész kenyérként vagy szeletelve is lehet kérni a kovászost? És van gluténmentes vagy legalább tönkölyös változat?
- Zsolt O. (complaint): Kedden 7-kor ott voltam a rendelt kenyérért, de majdnem 20 percet vártam, mert nem találták a rendelésemet. Remélem, az online rendszerrel ez gördülékenyebb lesz.

## Kampányértékelés (szöveg)

**claude-haiku-5-5**

> Te a 14 napos tavaszi előrendelési kampányban 7 nap alatt 28 000 Ft-ot költöttél, és 9 vásárlást értél el, 31 410 Ft bevétellel. A ROAS 1,12, ami azt jelenti, hogy a bevétel valamivel meghaladja a költést, de a Kalászd 25–54 hirdetéscsoport még tanul, ezért az eredmények egyelőre ingadozók. Jó alap van, csak a keretet és a kreatívokat kell finomítani.

- ✓ A célközönséged jól illik a termékhez: az illeszkedés 71%, és a közönség mérete 172 500 fő, ami elég nagy ahhoz, hogy a hirdetés sok embert érjen el.
- ✓ A „Friss kenyér – kép” hirdetésed minőségi pontszáma 72%, ez a legjobb a két hirdetésed közül, és ez a termék főszereplőjét jól mutatja.
- ✓ Volt olyan időszak, amikor egy eredmény már csak 2 000 Ft-ba került (március 11. és 12.), ami azt mutatja, hogy a költség jól csökkenthető, ha a rendszer hatékonyabban talál vásárlókat.
- ✗ A hirdetéscsoport tanulása korlátozott: 7 nap alatt csak 9 eredmény született, pedig 50 kellett volna, és a napi 4 000 Ft-os keret ehhez kevés. → Emeld meg a napi keretet, vagy szélesítsd a közönséget (például több korosztályt vagy régiót), hogy a rendszer gyorsabban tanuljon.
- ✗ A „Sütés reggel – álló videó” hirdetésed minőségi pontszáma csak 62%, és ez gyengébb a többi hirdetésednél, ezért valószínűleg drágábban érnek el az emberek. → Készíts új vagy rövidebb videót, vagy cseréld le a szöveget és a nyitó képet, majd figyeld, javult-e a pontszám.
- ✗ A megjelenítés ára (CPM) 1 163 Ft, ami 15%-kal drágább a várt szintnél, a szezonális verseny miatt pedig 10%-kal magasabb, így az eredmény ára 3 111 Ft lett. → Érdemes a legjobban teljesítő „Friss kenyér – kép” hirdetésre összpontosítani a költést, és ennek az ajánlatát erősíteni, például konkrét akcióval a rendelésre.
- ↻ Legközelebb már az indulás előtt válassz ki egy erősebb kreatívot, és állíts be elég nagy napi keretet ahhoz, hogy a hirdetéscsoport gyorsan megtanulja, kinek kell megjelennie.

**claude-haiku-5-5**

> A tavaszi előrendelés kampányod 7 nap alatt 28 000 Ft-ot költött, 9 vásárlást és 31 410 Ft bevételt hozott, így a ROAS 1,12 lett. A célközönséged jól illeszkedik a termékhez, de a hirdetések még tanulnak, és a napi 4 000 Ft kevésnek bizonyult a stabil eredményhez.

- ✓ A közönséged illeszkedése 71%, vagyis a Kalászd 25–54 célzás jól talált azokhoz, akik a pékség termékeit vásárolhatják.
- ✓ A Friss kenyér – kép hirdetés minősége 72%, ez a jobbik hirdetésed, és a bevétel már meghaladta a költést (ROAS 1,12).
- ✓ A gyakoriság 1,1, vagyis ugyanazt az embert nem érte túl sokszor a hirdetés, ami segít elkerülni a kifáradást.
- ✗ A tanulás korlátozott: 7 nap alatt sem jött össze 50 eredmény, csak 9 vásárlás történt, ezért a rendszer még nem találta meg a legjobb vevőket. → Emeld meg a napi keretet, vagy szélesítsd a közönséget, és legalább 14 napig hagyd futni a kampányt, ne változtass rajta minden nap.
- ✗ A Sütés reggel – álló videó minősége 62%, ez gyengébb a másik hirdetésnél, és az átlagos kreatív minőség 68%, ami visszahúzza az eredményt. → Kapcsold ki a gyengébb videót, és készíts új reggeli sütés témájú képet vagy videót, a Friss kenyér képéhez hasonló stílusban.
- ✗ A megjelenítés drágább lett: a CPM 1 163 Ft, a verseny miatt a szezonban 10%-kal magasabb, és ez csökkenti a vásárlások számát. → Koncentráld a költést a legjobb hirdetésre, és nézd meg, mi történt a 2 000 Ft-os napokon (március 11. és 12.), mert akkor olcsóbb volt az eredmény.
- ↻ Ha újrakezded, indíts legalább 14 napos kampányt a tanulásra méretezett napi kerettel, és a legjobb minőségű hirdetéssel kezdj.

**claude-opus-5-5**

> Az első 7 napban 28 000 Ft-ot költöttél, ebből 9 online rendelés és 31 410 Ft bevétel lett, így a ROAS 1,12, vagyis valamivel több pénz jött be, mint amennyit elköltöttél. A célzás és a kampánycél jól passzol a feladathoz, de a hirdetéscsoport korlátozott tanulásban ragadt, ezért a megjelenés drágább, és egy eredmény átlagosan 3 111 Ft-ba kerül.

- ✓ Jól választottál célt: a feladat az értékesítés, a kampányod célja is értékesítés, és a hirdetéscsoport vásárlásokra optimalizál. Így a rendszer azokat keresi, akik nagyobb eséllyel rendelnek is.
- ✓ A közönséged jól illik a pékséghez, az illeszkedés 71%. A Kalászdon élő 25–54 évesek pont azok, akik kenyeret, péksüteményt vagy tortát rendelnének előre, és a boltban át is tudják venni.
- ✓ A frekvencia csak 1,1, tehát az emberek nem unták meg a hirdetést, és sok új embert értél el (24 440 fő). A „Friss kenyér – kép” hirdetés minősége 72%, ez jó alap a folytatáshoz.
- ✗ A hirdetéscsoport korlátozott tanulásban van, mert 7 nap alatt csak 9 vásárlás jött, az 50-hez képest nagyon kevés. A szimulátor szerint emiatt a megjelenítés 15%-kal drágább marad, és a tavaszi szezon miatt a CPM még 10%-kal magasabb is. → Szélesítsd a közönséget, például vedd hozzá a Kalászd környéki településeket vagy bővebb korosztályt, mert a keretet a feladat megköti, így több ember közül tud tanulni a rendszer.
- ✗ A „Sütés reggel – álló videó” minősége csak 62%, ami gyengébb, mint a képes hirdetés 72%-a. A gyengébb kreatív drágábbá teszi a megjelenést és kevesebb kattintást hoz. → Javítsd a videót: az első másodpercekben már a friss kenyér vagy torta látsszon, legyen rajta rövid felirat az online előrendelésről, és ha ez sem segít, tedd a keretet inkább a képes hirdetésre.
- ✗ A CTR 0,97%, a 256 kattintásból pedig csak 9 vásárlás lett. Lehet, hogy a hirdetésből nem derül ki elég világosan, hogyan működik az előrendelés és a bolti átvétel. → Írd bele a hirdetés szövegébe egyértelműen, hogy online rendelhet, és a boltban veheti át, és adj egy világos felhívást, például: „Rendeld meg most, holnap reggel már friss”.
- ↻ Ha újrakezdenéd, már az elején szélesebb közönséggel indulj, és csak a jól sikerült kreatívokat használd, hogy a hirdetéscsoport minél előbb kijusson a tanulási szakaszból.

## Feladat-generálás

**claude-haiku-5-5** – check: interests

**claude-haiku-5-5** – check: interests

**claude-opus-5-5**

- Virágcsokrok és cserepes növények: érdeklődők gyűjtése tíz nap alatt – Pipacsliget Virágműhely: A Pipacsliget Virágműhely csokrokat és cserepes növényeket szállít házhoz Tölgyesfalván és a környéken. Az a célod, hogy minél több ember töltse ki az ajánlatkérő űrlapot a havi virágelőfizetésükre, így a bolt később fel tudja hívni őket. Erre 40 000 forintot költhetsz, és a kampány 10 napig fut. Gondold át, kiknek és mikor érdemes mutatni a hirdetést, hogy a pénz ne menjen el olyanokra, akik úgysem rendelnének.
- Városok: Tölgyesfalva, Révhalom, Kalászd, Nádorvég, Bercsényhát, Somkútpuszta; érdeklődés: Ajándékozás, Lakberendezés, Szobanövények, Kertészkedés, Esküvő és rendezvények, Számítógépes játékok

## Hibák

- claude-haiku-5-5 assignment G1: check: interests
- claude-haiku-5-5 assignment G1: check: interests

## Tokenek és költség feladatonként (átlag egy hívásra)

| Modell | Feladat | Bemenet | Kimenet | Költség |
|---|---|---|---|---|
| claude-haiku-5-5 | creative | 2331 | 642 | $0.00055 |
| claude-haiku-5-5 | post | 1466 | 494 | $0.00039 |
| claude-haiku-5-5 | reply | 589 | 178 | $0.00015 |
| claude-haiku-5-5 | comments | 1103 | 430 | $0.00032 |
| claude-haiku-5-5 | debrief | 1432 | 2161 | $0.00122 |
| claude-haiku-5-5 | assignment | 1620 | 2032 | $0.00118 |
| claude-opus-5-5 | creative | 2331 | 602 | $0.02136 |
| claude-opus-5-5 | post | 1466 | 440 | $0.01465 |
| claude-opus-5-5 | reply | 589 | 172 | $0.00579 |
| claude-opus-5-5 | comments | 1104 | 396 | $0.01234 |
| claude-opus-5-5 | debrief | 1432 | 1810 | $0.04193 |
| claude-opus-5-5 | assignment | 1620 | 1761 | $0.04170 |
