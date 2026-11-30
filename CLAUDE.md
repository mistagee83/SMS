# SMS – Social Marketing Simulator – CLAUDE.md

Oktatási közösségimédia-hirdetés szimulátor kereskedő és marketinges diákoknak: kampányépítés, posztütemezés, szimulált futtatás, MI-s értékelés. Iskolai, nem kereskedelmi használatra.
Minden döntés: `SPEC.md` – ez a fájl csak a munkaszabályokat rögzíti. Ha a spec és ez a fájl ellentmond, a spec nyer, és ezt a fájlt kell javítani.

## Először olvasd

- `SPEC.md` az egyetlen forrás. Ha a kód és a spec eltér, állj meg és kérdezz.
- `DEVLOG.md` (F1-től) minden fázist, döntést és eltérést rögzít.
- **Minden session első lépése:** `git fetch` + `git status -sb` (ha van remote); ha le vagy maradva, `git pull` (helyi változásnál kérdezz).

## Munkamód

- Andrással magyarul beszélj. **A teljes UI magyar**, a Meta magyar felületének szóhasználatával (SPEC 3–4.). Kód és kódkomment angolul; spec, DEVLOG, commit-üzenet lehet magyar.
- Fázisok F0–F7 (SPEC 14.): építési sorrend, nem kiadási szintek – soha ne javasolj „MVP / később” bontást. Fázis végén DEVLOG-bejegyzés, utána STOP, várj jóváhagyásra.
- Ha egy döntés nincs a specben, kérdezz – ne találd ki. Kivétel: ami egy sorban visszafordítható. A nyitott kérdések (SPEC 15.) András döntései.
- Őszinte beszámoló: mit teszteltél, mit nem, mi bukott el.

## Megszeghetetlen szabályok

1. **Nincs Meta-kötődés.** Nincs Meta-API, nincs Meta-/Facebook-/Instagram-logó, -ikon, -szín, pixelpontos másolat. A menüszerkezetet és a fogalmakat képezzük le, a kinézet saját (SPEC 1.1, 12.).
2. **Az MI nem ad számot.** Az eredményt az `engines/sim/` determinisztikus modellje adja; az MI csak a `Q` pontszámot, a felülvizsgálatot, a szövegeket és a debriefet adja (SPEC 6–7.).
3. **Az eredményt csak function írja.** A napi léptetés functionben fut; a diák a `days`, `q`, `review` mezőket nem írhatja.
4. **MI-kulcs csak a functionsben**, kötött JSON-sémájú kimenet, sémaellenőrzés mentés előtt.
5. **Diák: nincs e-mail.** Tanár által generált felhasználónév + jelszó, custom token; az MI-nek nem megy diáknév.

## Stack

- Vanilla JS (ES modulok), HTML, CSS; nincs framework, nincs bundler. Grafikonok saját SVG-vel.
- `engines/sim/` tiszta, böngészőben és functionben közös; tesztek `node --test`-tel.
- Firebase: **saját, új projekt** (nem a `mrashub`; SPEC 10.): Auth, Firestore, Storage, Functions (Node 22, europe-west1).
- MI: **Claude (Anthropic API)**, modell **`claude-haiku-5-5`** minden feladatra (`functions/ai/client.js` → `MODELS`; mérés: `docs/ai-eval/`), `@anthropic-ai/sdk` a functionsben (SPEC 7.). Prompt- vagy modellváltás előtt futtasd a `scripts/ai-eval.mjs`-t. Gemini nem (a hub „Gemini minden projektben” szabálya itt nem érvényes). Más modellre csak András kérésére válts. Emulátoros teszthez `SMS_FAKE_AI=1` (functions/.env.local), különben a valódi kulcs fogy.
- Új függőséget ne telepíts kérdés nélkül.

## Arculat

- „Petrol és borostyán” (SPEC 12.): tokenek csak `public/css/tokens.css`-ben, nyers szín máshol nem lehet. IBM Plex Sans a szöveghez, IBM Plex Mono minden számhoz. Lekerekített formák, sötét menüsáv, nincs árnyék, nincs színátmenet, nincs sötét téma.
- A hub design systemje (cream, board-green, Fredoka, Caveat Brush) itt **nem** érvényes.

## Kapcsolat a hubbal

- Nem hub-termék. Működő mintának olvasható (innen soha ne módosítsd): hub `D:\dev\Edtechhub` (rules, functions-minták), Worksheep `D:\dev\worksheep` (MI-hívás, sémaellenőrzés), Hubbaloo `D:\dev\Hubbaloo` (kódos diákbelépés).
