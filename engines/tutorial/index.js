// Intro missions (SPEC 8.4): three short, real tasks that teach the simulator. Pure data + checks, shared by the
// browser (mission panel) and the functions (startMission builds the task and checks the unlock).
// A step is done when the workspace data shows it (or, for things data can't show, when the page reported it
// in ws.tutorial.seen). Steps have a recommended order, but any order counts.
import { MORZSA } from './market.js';

const pub = (x) => x.status === 'published';
const live = (x) => x.status !== 'draft';
const seen = (d, k) => (d.ws?.tutorial?.seen ?? []).includes(k);
const simDay = (d) => d.ws?.simDay ?? 0;

/** Ids of the items startMission puts into mission 3 (the campaign that goes badly). */
export const SEED = { campaign: 'seed-campaign', adset: 'seed-adset', ad: 'seed-ad' };

export const MISSIONS = [
  {
    n: 1, id: 'bevezeto-1', title: 'Első posztjaid', days: 5, budget: 0,
    lead: 'A Morzsa Pékség oldalát te viszed. Állítsd be, posztolj, és nézd meg, mit szólnak hozzá a követők.',
    brief: 'A Morzsa Pékség kalászdi kézműves pékség. Te kezeled a közösségi oldalukat: állítsd be az oldalt, tegyél közzé posztokat, és nézd meg, melyik ér el több embert. Ebben a küldetésben még nincs hirdetés, nincs keret.',
    learned: [
      ['Organikus elérés', 'organic-reach'], ['Követők', 'followers'], ['Interakciós arány', 'engagement-rate'],
    ],
    steps: [
      { key: 'page', title: 'Állítsd be az oldalt', why: 'Az oldal az első, amit a vásárló lát. Írj bemutatkozást, és tölts fel profilképet.',
        route: 'beallitasok', target: '#page-form',
        check: (d) => String(d.ws?.page?.bio ?? '').trim().length >= 10 && Boolean(d.ws?.page?.profile?.url) },
      { key: 'post-now', title: 'Tegyél közzé ma egy képes posztot', why: 'A „Közzététel ma” gombbal a poszt a mai napon jelenik meg, a nap lefuttatásakor látod az eredményét.',
        route: 'tartalom', target: '#new-post',
        check: (d) => d.posts.some((p) => live(p) && (p.media ?? []).length > 0) },
      { key: 'schedule', title: 'Ütemezz még 2 posztot, az egyiket a legjobb időpontra', why: 'A Tervezőben előre megtervezed a hetet. A zöld sávok mutatják, mikor aktívak a követőid: akkor érsz el több embert.',
        route: 'tervezo', target: '#pl-new',
        check: (d) => {
          const hours = d.assignment?.market?.organic?.activeHours ?? [];
          const posts = d.posts.filter(live);
          return posts.length >= 3 && posts.some((p) => hours.includes(p.hour));
        } },
      { key: 'advance', title: 'Léptess 3 napot', why: 'A szimuláció napról napra halad. A felső sáv „Következő nap” gombja lefuttat egy napot, és megjelennek az eredmények.',
        route: 'kezdolap', target: '[data-step="1"]',
        check: (d) => simDay(d) >= 3 },
      { key: 'insights', title: 'Nézd meg a Statisztikákat: melyik poszt ért el többet?', why: 'Az elérés és az interakciók megmutatják, mi működik. Hasonlítsd össze a posztjaidat.',
        route: 'statisztikak', target: '.nav-item[data-id="statisztikak"]',
        check: (d) => seen(d, 'route:statisztikak') && simDay(d) >= 1 },
      { key: 'reply', title: 'Válaszolj egy hozzászólásra', why: 'A követők kérdeznek és dicsérnek. A gyors, kedves válasz több elérést hoz. A válaszodat pontozzuk.',
        route: 'uzenetek', target: '.nav-item[data-id="uzenetek"]',
        check: (d) => d.inbox.some((m) => m.reply) },
    ],
  },
  {
    n: 2, id: 'bevezeto-2', title: 'Első hirdetésed', days: 7, budget: 20000,
    lead: 'A pékség elindítja az online előrendelést. Építs fel egy hirdetést, futtasd, és olvasd ki a jelentésből, mi történt.',
    brief: 'A Morzsa Pékség elindította az online előrendelést (kenyér, péksütemény, torta, átvétel a boltban Kalászdon). Készíts egy hirdetést, amely rendeléseket hoz: 7 nap, 20 000 Ft.',
    learned: [
      ['Kampány', 'campaign'], ['Hirdetéssorozat', 'adset'], ['Hirdetés', 'ad'], ['Kampánycél', 'objective'],
      ['Felülvizsgálat', 'review'], ['Tanulási szakasz', 'learning'], ['CPM', 'cpm'], ['CTR', 'ctr'],
    ],
    steps: [
      { key: 'campaign', title: 'Hozz létre egy kampányt, és válassz célt', why: 'A kampány célja mondja meg a rendszernek, mit keressen: rendeléshez az Értékesítés a jó választás.',
        route: 'hirdeteskezelo', target: '#am-create',
        check: (d) => d.campaigns.some((c) => c.objective) },
      { key: 'adset', title: 'Állítsd be a hirdetéssorozatot: közönség, keret, elhelyezés', why: 'Itt döntöd el, kik lássák (hely, kor, érdeklődés), mennyit költs naponta, és hol jelenjen meg.',
        route: 'hirdeteskezelo', target: '#am-create',
        check: (d) => d.adsets.length > 0 },
      { key: 'ad', title: 'Készítsd el a hirdetést: kép, szöveg, gomb', why: 'A kreatív minősége (kép, első mondat, címsor) olcsóbbá teszi a kattintást. Az MI pontozza.',
        route: 'hirdeteskezelo', target: '#am-create',
        check: (d) => d.ads.length > 0 },
      { key: 'publish', title: 'Tedd közzé, és várd meg a felülvizsgálatot', why: 'Közzététel után a hirdetést ellenőrizzük. Ha elutasítjuk, látod az okát, és javítás után újraküldheted.',
        route: 'hirdeteskezelo', target: '.level-tab[data-level="ads"]',
        check: (d) => d.ads.some(pub) },
      { key: 'advance', title: 'Léptess 3 napot', why: 'Az első napokban a hirdetés „tanul”: ilyenkor még drágább és ingadozóbb. Ne módosíts rajta minden nap.',
        route: 'hirdeteskezelo', target: '[data-step="1"]',
        check: (d) => simDay(d) >= 3 },
      { key: 'report', title: 'Nyisd meg a kampány jelentését, és olvasd el a „Miért?” részt', why: 'A kampány nevére kattintva látod a napi számokat, és azt, hogy mi miért alakult így.',
        route: 'hirdeteskezelo', target: '[data-open]',
        check: (d) => seen(d, 'report') },
      { key: 'glossary', title: 'Nézz meg egy fogalmat az ⓘ jellel', why: 'Minden szakkifejezés mellett ott az ⓘ. A „Nálad:” sor a saját számaidból számol.',
        route: 'hirdeteskezelo', target: '.kpis .info',
        check: (d) => seen(d, 'glossary') },
      { key: 'end', title: 'Futtasd a végéig', why: 'Nézd meg, hány rendelést hozott a 20 000 Ft. Ez lesz a kiindulópont a következő küldetéshez.',
        route: 'hirdeteskezelo', target: '[data-step="end"]',
        check: (d) => simDay(d) >= (d.assignment?.days ?? 7) },
    ],
  },
  {
    n: 3, id: 'bevezeto-3', title: 'Mentsd meg a kampányt', days: 10, budget: 40000,
    lead: 'Egy kolléga elindított egy kampányt, de 3 nap után alig jött rendelés. Találd meg a hibákat, és javítsd ki.',
    brief: 'A Morzsa Pékség kampánya 3 napja fut, de alig hozott rendelést. Egy kolléga állította be sietve. Nézd meg a jelentést, találd meg, mi a baj (cél, közönség, kreatív), javítsd, és hozd ki a legtöbbet a maradék keretből. A végén kérj kampányértékelést, és add be.',
    learned: [
      ['Lebontás és közönség', 'audience'], ['Kampánycél', 'objective'], ['Kreatív', 'creative'], ['A/B teszt', 'ab-test'],
      ['Eredményenkénti költség', 'cpr'], ['ROAS', 'roas'],
    ],
    steps: [
      { key: 'breakdown', title: 'Nézd meg a lebontást: kik látják a hirdetést?', why: 'Jelöld ki a kampányt, és kattints a „Lebontás” gombra. A kor és az elhelyezés szerinti bontás megmutatja, hova megy a pénz.',
        route: 'hirdeteskezelo', target: '[data-act="breakdown"]',
        check: (d) => seen(d, 'breakdown') },
      { key: 'objective', title: 'Állítsd a kampány célját Értékesítésre', why: 'Ismertség céllal a rendszer olcsó megjelenítést keres, nem vásárlót. Rendeléshez Értékesítés cél kell.',
        route: 'hirdeteskezelo', target: '[data-act="edit"]',
        check: (d) => d.campaigns.some((c) => pub(c) && c.on !== false && c.objective === 'sales') },
      { key: 'audience', title: 'Szűkítsd a közönséget Kalászdra', why: 'A pékség Kalászdon van, a rendelést a boltban kell átvenni. Az ország másik végén élőknek felesleges fizetni.',
        route: 'hirdeteskezelo', target: '.level-tab[data-level="adsets"]',
        check: (d) => d.adsets.some((s) => pub(s) && s.on !== false && (s.targeting?.regions ?? []).includes('Kalászd') && s.targeting.regions.length <= 2) },
      { key: 'creative', title: 'Készíts új, jobb hirdetést', why: 'A régi hirdetés egy logó, szöveg nélkül. Friss termékfotó, erős első mondat és „Vásárlás” gomb kell.',
        route: 'hirdeteskezelo', target: '.level-tab[data-level="ads"]',
        check: (d) => d.ads.some((a) => pub(a) && a.id !== SEED.ad) },
      { key: 'old-off', title: 'Kapcsold ki a régi hirdetést', why: 'A gyenge hirdetés elviszi a keret egy részét. A Be/Ki kapcsolóval állíthatod le.',
        route: 'hirdeteskezelo', target: '.level-tab[data-level="ads"]',
        check: (d) => d.ads.some((a) => a.id === SEED.ad && a.on === false) || !d.ads.some((a) => a.id === SEED.ad) },
      { key: 'abtest', title: 'Indíts A/B tesztet két változattal', why: 'Az A/B teszt kideríti, melyik változat hoz olcsóbban rendelést. Új kampánynál kapcsold be az „A/B teszt” opciót.',
        route: 'hirdeteskezelo', target: '#am-create',
        check: (d) => d.campaigns.some((c) => pub(c) && c.abTest) },
      { key: 'end', title: 'Futtasd a végéig', why: 'Figyeld, hogyan csökken az eredményenkénti költség a javítások után.',
        route: 'hirdeteskezelo', target: '[data-step="end"]',
        check: (d) => simDay(d) >= (d.assignment?.days ?? 10) },
      { key: 'debrief', title: 'Kérj kampányértékelést', why: 'A kampány jelentésének alján az MI értékeli, mi ment jól, és mit érdemes legközelebb másképp csinálni.',
        route: 'hirdeteskezelo', target: '[data-open]',
        check: (d) => d.debriefs.length > 0 },
      { key: 'submit', title: 'Add be önértékeléssel', why: 'A Feladatok menüben írd le, mit javítottál és miért. A tanárod is látja.',
        route: 'feladatok', target: 'form[data-submit]',
        check: (d) => ['submitted'].includes(d.ws?.status) },
    ],
  },
];

export const missionOf = (n) => MISSIONS.find((m) => m.n === Number(n)) ?? null;
export const missionIdOf = (assignmentId) => MISSIONS.find((m) => String(assignmentId ?? '').startsWith(`${m.id}-`))?.n ?? null;

/** data: { ws, assignment, campaigns, adsets, ads, posts, inbox, debriefs }. Returns { steps: [{…, done}], done, total, complete, next }. */
export function progress(mission, data) {
  const d = { campaigns: [], adsets: [], ads: [], posts: [], inbox: [], debriefs: [], ...data };
  const steps = mission.steps.map((s) => {
    let done = false;
    try { done = Boolean(s.check(d)); } catch { done = false; }
    return { ...s, done };
  });
  const done = steps.filter((s) => s.done).length;
  return { steps, done, total: steps.length, complete: done === steps.length, next: steps.find((s) => !s.done) ?? null };
}

/** The task document for a mission in a class (assignments/{id}-{classId}); the teacher's lists skip `tutorial`. */
export function missionAssignment(mission, classId) {
  return {
    classId, tutorial: mission.n,
    title: `Bevezető ${mission.n} · ${mission.title}`,
    company: { name: MORZSA.company, description: 'Kalászdi kézműves pékség' },
    brief: mission.brief, goal: MORZSA.goal, budget: mission.budget, days: mission.days,
    market: { ...MORZSA, brief: mission.brief, budget: mission.budget, days: mission.days },
    requirements: [], rubric: [], options: { allowRunToEnd: true, review: true },
    status: 'published',
  };
}

/** Mission 3 starts with a campaign set up in a hurry: wrong objective, the whole country, a weak creative. */
export function seedItems(mission) {
  if (mission.n !== 3) return null;
  return {
    campaigns: [{ id: SEED.campaign, name: 'Tavaszi rendelés', objective: 'awareness', specialCategory: 'none', budget: null, abTest: false, on: true, status: 'published' }],
    adsets: [{
      id: SEED.adset, campaignId: SEED.campaign, name: 'Mindenki', location: 'website', optimization: 'reach',
      budget: { type: 'daily', amount: 4000 }, start: 0, end: mission.days - 1,
      targeting: { regions: [], ages: [], genders: [], interests: [], narrow: [], advantageAudience: false, lookalike: null },
      placements: { advantage: true, list: [] }, on: true, status: 'published',
    }],
    ads: [{
      id: SEED.ad, campaignId: SEED.campaign, adsetId: SEED.adset, name: 'Logó', format: 'image_square', media: null, video: null,
      primaryText: 'Morzsa Pékség.', headline: 'Morzsa', description: '', cta: 'További információ', url: 'https://morzsapekseg.hu',
      utm: { source: 'facebook', medium: 'paid_social', campaign: '' }, on: true, status: 'published', q: 0.3,
      review: { status: 'approved' }, by: 'seed',
    }],
    runDays: 3,
  };
}

/** Teacher intro (SPEC 8.4). data: { classes, students, assignments (non-intro), workspaces (non-intro), seen[] }. */
export const TEACHER_STEPS = [
  { key: 'class', title: 'Hozz létre egy próbaosztályt', why: 'Egy gombbal: „Próba” osztály egy próbadiákkal. A jelszavát itt látod, így egy privát ablakban diákként is kipróbálhatod.',
    route: 'osztalyok', target: '.nav-item[data-id="osztalyok"]', check: (d) => d.classes.length > 0 && d.students.length > 0 },
  { key: 'slips', title: 'Nézd meg a belépőcédulákat', why: 'Új diákoknál a cédulán a felhasználónév és a jelszó. A jelszó csak létrehozáskor vagy új jelszó kérésekor látható.',
    route: 'osztalyok', target: '.nav-item[data-id="osztalyok"]', check: (d) => d.seen.includes('slips') },
  { key: 'task', title: 'Készíts feladatot a sablonkönyvtárból', why: 'Válassz egy kitalált céget, és nézd át: cél, keret, napok, kötelező elemek, szempontrács.',
    route: 'feladatok', target: '.nav-item[data-id="feladatok"]', check: (d) => d.assignments.length > 0 },
  { key: 'publish', title: 'Add ki a próbaosztálynak', why: 'Kiadáskor jön létre a diákok munkaterülete. Egyénileg vagy 2–3 fős csoportokban.',
    route: 'feladatok', target: '.nav-item[data-id="feladatok"]', check: (d) => d.workspaces.length > 0 },
  { key: 'student', title: 'Diákként futtass 1–2 napot (privát ablakban)', why: 'Lépj be a próbadiákkal, építs egy kampányt, és léptess. Így látod, amit a diákok.',
    route: 'eredmenyek', target: '.nav-item[data-id="eredmenyek"]', check: (d) => d.workspaces.some((w) => (w.simDay ?? 0) > 0) },
  { key: 'results', title: 'Nézd meg az eredményeket, és értékelj', why: 'Belenézhetsz bármelyik munkaterületbe, összehasonlíthatsz, és szempontrácson értékelhetsz.',
    route: 'eredmenyek', target: '.nav-item[data-id="eredmenyek"]', check: (d) => d.workspaces.some((w) => w.grade) || d.seen.includes('results') },
];
