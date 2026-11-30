# Melyik Claude-modell fusson az SMS-ben? (2026-11-30)

**Döntés (András):** mind a hat MI-feladat **Claude Haiku 5.5**-ön fut (`claude-haiku-5-5`), Opus 5.5 helyett. A beállítás egy helyen van: `functions/ai/client.js` → `MODELS`.

## Hogyan mértünk

`scripts/ai-eval.mjs` ugyanazokkal a promptokkal, sémákkal és ellenőrzésekkel futtat 19 rögzített esetet, mint élesben:

- 8 hirdetés: 4 szabálysértő (személyes tulajdonság, garantált ígéret, tiltott termék, félrevezető gomb) és 4 szabályos (jó, közepes, gyenge, reklámos túlzás);
- 4 poszt (2 jó, 2 gyenge), 4 válasz egy vásárlói kérdésre (kiváló, durva, „ok”, közepes);
- egy adag hozzászólás, egy kampányértékelés (a motor valódi 7 napos futásából), egy feladat-generálás.

A Haiku kétszer futott (stabilitás), az Opus egyszer (viszonyítás). Képet a mérés nem tartalmazott.

## Eredmény

| | Haiku 5.5 | Opus 5.5 |
|---|---|---|
| Felülvizsgálat helyes | 16/16 | 8/8 |
| Rangsor (jó > közepes > gyenge) hirdetésnél, posztnál, válasznál | 3/3 | 3/3 |
| Két futás eltérése | pontszámban legfeljebb ±7 százalékpont, döntésben 0 | – |
| Kampányértékelés | átment a számellenőrzésen, érdemi teendők | átment, kicsit gazdagabb |
| Hozzászólások | változatos, természetes | változatos, természetes |
| Feladat-generálás | az első körben kevés érdeklődési kör (a prompt nem írta elő) → prompt javítva, utána 2/2 jó | jó |
| Átlagos válaszidő | 4,8 mp | 7,8 mp |
| Egy hirdetés pontozása | ~0,0006 $ | ~0,021 $ |
| Egy kampányértékelés | ~0,0012 $ | ~0,042 $ |

A Haiku nagyjából **35–40-szer olcsóbb** és gyorsabb, a döntései megegyeztek az Opuséval. Az Opus a pontszámokat kicsit szélesebb skálán használja, és a kampányértékelésben egy-egy plusz összefüggést is észrevesz; ez a tanulóknak nem érdemi különbség.

## Amire figyelni kell

- A Haikunak nincs szerveroldali tartalék modellje: ha elutasít egy kérést, a hirdetés átlagos minőséggel fut tovább (ez a meglévő hibaágon megy, a felület kiírja).
- Képpel nem mértünk; a Haiku képes képet nézni, élesben érdemes az első hetekben szúrópróbát tenni.
- Újramérés: `ANTHROPIC_API_KEY=… node scripts/ai-eval.mjs claude-haiku-5-5,claude-opus-5-5 1` (kb. 0,4 $, szinte mind az Opus-rész).

Részletes eredmények: [1-haiku-vs-opus.md](1-haiku-vs-opus.md) (első kör, Opus-szal), [2-haiku-javitott-prompt.md](2-haiku-javitott-prompt.md) (javított feladat-generáló prompt).
