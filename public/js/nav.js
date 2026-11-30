// Menu structure (SPEC 3. for students, SPEC 8. for the teacher). Pure data: the shell and the tests read it.
// `id` is the hash route (ASCII), `phase` the build phase that fills the view (SPEC 14.).

export const STUDENT_NAV = [
  { id: 'kezdolap', label: 'Kezdőlap', icon: 'home', phase: 'F3',
    lead: 'A feladat briefje és a munkaterület összefoglalója: aktív kampányok, ütemezett posztok, elköltött keret, teendők.',
    parts: ['Brief', 'Aktív kampányok', 'Ütemezett posztok', 'Keret', 'Teendők'] },
  { id: 'feladatok', label: 'Feladatok', icon: 'tasks', phase: 'F6',
    lead: 'A kiadott feladataid határidővel és állapottal. Innen nyitod meg a munkaterületet, és itt adod be a kész munkát.',
    parts: ['Kiadott feladatok', 'Határidő', 'Beadás', 'Tanári értékelés'] },
  { id: 'tervezo', label: 'Tervező', icon: 'calendar', phase: 'F4',
    lead: 'Heti és havi naptár a posztokhoz és történetekhez. Húzással átütemezhetsz, és látod a legjobb időpontokat.',
    parts: ['Heti nézet', 'Havi nézet', 'Átütemezés húzással', 'Legjobb időpontok', 'Tartalomterv'] },
  { id: 'tartalom', label: 'Tartalom', icon: 'file', phase: 'F4',
    lead: 'A bejegyzések és történetek listája: közzétett, ütemezett, piszkozat. Innen hozol létre új posztot.',
    parts: ['FB-bejegyzés', 'IG-bejegyzés', 'Történet', 'Reels-helyettesítő', 'Piszkozat'] },
  { id: 'uzenetek', label: 'Beérkezett üzenetek', icon: 'inbox', phase: 'F5',
    lead: 'Kommentek a posztjaid és hirdetéseid alatt, és privát üzenetek. Válaszolsz, a válaszodat pontozzuk.',
    parts: ['Kommentek', 'Üzenetek', 'Válasz', 'Válaszidő'] },
  { id: 'statisztikak', label: 'Statisztikák', icon: 'chart', phase: 'F4',
    lead: 'Az oldalad organikus eredményei: elérés, interakciók, követők alakulása, posztonkénti bontás.',
    parts: ['Elérés', 'Interakciók', 'Követők', 'Posztonkénti bontás'] },
  { id: 'hirdeteskezelo', label: 'Hirdetéskezelő', icon: 'megaphone', phase: 'F3',
    lead: 'Kampányok, hirdetéssorozatok és hirdetések. Itt építed fel a kampányt, futtatod napról napra, és nézed a jelentést.',
    parts: ['Kampányok', 'Hirdetéssorozatok', 'Hirdetések', 'Létrehozás', 'Jelentések'] },
  { id: 'kozonsegek', label: 'Közönségek', icon: 'users', phase: 'F3',
    lead: 'Elmentett közönségek hely, kor, nem és érdeklődés szerint, becsült mérettel.',
    parts: ['Mentett közönség', 'Becsült méret', 'Hasonmás közönség'] },
  { id: 'fogalomtar', label: 'Fogalomtár', icon: 'book', phase: 'F3',
    lead: 'Minden szakkifejezés magyarázata példával: CPM, CTR, ROAS, tanulási szakasz és a többi.',
    parts: ['Mutatók', 'Kampány-beállítások', 'Célzás', 'Organikus'] },
  { id: 'beallitasok', label: 'Beállítások', icon: 'settings', phase: 'F3',
    lead: 'Az oldalad adatai (név, kategória, profilkép, borítókép, bemutatkozás) és a hirdetési fiók adatai.',
    parts: ['Oldal adatai', 'Profilkép', 'Borítókép', 'Hirdetési fiók'] },
];

export const TEACHER_NAV = [
  { id: 'attekintes', label: 'Áttekintés', icon: 'dashboard', phase: 'F6',
    lead: 'Mi történik most: futó feladatok, közelgő határidők, beadásra váró munkák.',
    parts: ['Futó feladatok', 'Határidők', 'Beadások'] },
  { id: 'osztalyok', label: 'Osztályok', icon: 'school', phase: 'F6',
    lead: 'Osztályok és diákfiókok. Névsorból felhasználónevet és jelszót generálsz, a listát kinyomtathatod.',
    parts: ['Osztály létrehozása', 'Diákfiókok', 'Nyomtatható lista', 'Új jelszó', 'Csoportok'] },
  { id: 'feladatok', label: 'Feladatok', icon: 'tasks', phase: 'F6',
    lead: 'Kitalált cégek, briefek, piacok és keretek. Sablonból, MI-vel vagy kézzel készítesz feladatot, és kiadod.',
    parts: ['Sablonkönyvtár', 'MI-generálás', 'Piac és persona', 'Kiadás'] },
  { id: 'eredmenyek', label: 'Eredmények', icon: 'award', phase: 'F6',
    lead: 'Feladatonként a diákok kampányai és eredményei, összehasonlítás, kivetíthető rangsor és értékelés.',
    parts: ['Eredménytábla', 'Összehasonlítás', 'Rangsor', 'Értékelés'] },
  { id: 'beallitasok', label: 'Beállítások', icon: 'settings', phase: 'F6',
    lead: 'A modell alapparaméterei és a napi MI-keret diákonként.',
    parts: ['Modell-paraméterek', 'MI-keret'] },
];

/** The nav entry for a location hash; unknown or empty hashes fall back to the first entry. */
export function routeFor(nav, hash) {
  const id = String(hash ?? '').replace(/^#/, '');
  return nav.find((n) => n.id === id) ?? nav[0];
}
