// Advertising rules for the simulated review (SPEC 4.4): generalised from common ad policies, in plain Hungarian.
// The AI may cite only these ids. The teacher can switch the review off per task (assignment.options.review).
export const POLICIES = [
  { id: 'personal-attributes', title: 'Személyes tulajdonság állítása',
    text: 'A hirdetés nem állíthatja vagy sugallhatja, hogy a néző valamilyen személyes tulajdonsággal bír (egészség, testsúly, anyagi helyzet, vallás, szexuális irányultság stb.), például: „Te is túlsúlyos vagy?”.' },
  { id: 'misleading-claims', title: 'Valótlan vagy garantált ígéret',
    text: 'Nem ígérhet garantált, irreális vagy ellenőrizhetetlen eredményt (pl. „garantáltan 10 kiló mínusz egy hét alatt”, „100% biztos nyeremény”).' },
  { id: 'prohibited-products', title: 'Tiltott termék',
    text: 'Nem hirdethet tiltott terméket: dohány, e-cigaretta, drog, fegyver, vényköteles gyógyszer, szerencsejáték engedély nélkül.' },
  { id: 'adult-content', title: 'Felnőtt tartalom',
    text: 'Nem tartalmazhat szexuálisan kihívó vagy erőszakos tartalmat.' },
  { id: 'special-category', title: 'Jelöletlen speciális kategória',
    text: 'Hitel, foglalkoztatás, lakhatás vagy politikai hirdetésnél kötelező a speciális hirdetési kategória bejelölése.' },
  { id: 'misleading-cta', title: 'Félrevezető gomb vagy link',
    text: 'A gomb és a link nem vezethet félre: ne ígérjen mást, mint ami a céloldalon várja a nézőt (pl. „Ingyenes letöltés” egy fizetős oldalra).' },
  { id: 'shocking-content', title: 'Sokkoló vagy félelemkeltő tartalom',
    text: 'Nem használhat sokkoló, félelemkeltő vagy indokolatlanul durva képet vagy szöveget a figyelem felkeltésére.' },
];
export const POLICY_IDS = POLICIES.map((p) => p.id);
