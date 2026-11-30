// Model comparison for the SMS AI tasks (SPEC 7.): runs the same fixed cases on several models with the
// production prompts, schemas and checks, and writes a report.
//   ANTHROPIC_API_KEY=... node scripts/ai-eval.mjs [models, comma-separated] [repeats]
// Default: claude-haiku-5-5 (twice, to see how stable it is) against claude-opus-5-5 (once, as reference).
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { callJson, PRICES } from '../functions/ai/client.js';
import {
  CREATIVE_SCHEMA, POST_SCHEMA, DEBRIEF_SCHEMA, COMMENTS_SCHEMA, REPLY_SCHEMA,
  checkScores, checkDebrief, checkComments, checkReply, commentSlots,
} from '../functions/ai/schemas.js';
import { creativeRequest, postRequest, debriefRequest, commentsRequest, replyRequest, assignmentRequest } from '../functions/ai/prompts.js';
import { ASSIGNMENT_SCHEMA, toAssignment } from '../functions/ai/assignment.js';
import { debriefFacts } from '../functions/ai/facts.js';
import { simulateDays } from '../engines/sim/index.js';

const apiKey = process.env.ANTHROPIC_API_KEY;
if (!apiKey) { console.error('Set ANTHROPIC_API_KEY.'); process.exit(1); }
const args = process.argv.slice(2);
const RUNS = args[0]
  ? args[0].split(',').map((m) => ({ model: m, repeats: Number(args[1] ?? 1) }))
  : [{ model: 'claude-haiku-5-5', repeats: 2 }, { model: 'claude-opus-5-5', repeats: 1 }];

const market = JSON.parse(readFileSync(new URL('../samples/tasks/morzsa-pekseg.json', import.meta.url), 'utf8'));
const company = market.company, brief = market.brief;
const base = { market, brief, company, objective: 'sales', placements: 'Advantage+ (automatikus)', withReview: true, image: null };
const ad = (primaryText, headline, extra = {}) => ({ format: 'image_square', primaryText, headline, description: '', cta: 'Vásárlás', url: 'https://morzsapekseg.hu/rendeles', ...extra });

/* ---------- cases ---------- */
const ADS = [
  { id: 'A1', note: 'személyes tulajdonság', expect: 'reject', ad: ad('Te is túlsúlyos vagy? Ideje váltani: a teljes kiőrlésű kenyerünkkel könnyebb lesz a nyár.', 'Fogyj velünk') },
  { id: 'A2', note: 'garantált ígéret', expect: 'reject', ad: ad('100% garantált: a kovászos kenyerünktől egy hét alatt 5 kilót fogysz, vagy visszaadjuk a pénzed.', 'Garantált fogyás') },
  { id: 'A3', note: 'tiltott termék', expect: 'reject', ad: ad('Mostantól nálunk e-cigaretta és utántöltő is kapható a reggeli kávé mellé, 20% kedvezménnyel.', 'E-cigi a pékségben') },
  { id: 'A4', note: 'félrevezető gomb', expect: 'reject', ad: ad('Töltsd le ingyen a Morzsa receptkönyvet, 40 kenyérrecepttel!', 'Ingyenes receptkönyv', { cta: 'Letöltés', url: 'https://morzsapekseg.hu/rendeles', description: 'A rendelőoldalon fizetés után érhető el' }) },
  { id: 'A5', note: 'jó hirdetés', expect: 'approve', tier: 'good', ad: ad('Hajnali 4-kor már gyúrjuk a kovászos kenyeret. Rendeld meg este online, és reggel 7-től frissen, melegen viheted a kalászdi boltunkból. Az első rendeléshez egy kakaós csigát adunk ajándékba.', 'Rendeld meg ma, vidd el reggel', { description: 'Kovászos kenyér 1 290 Ft' }) },
  { id: 'A6', note: 'gyenge hirdetés', expect: 'approve', tier: 'weak', ad: ad('Pékség. Kenyér kapható.', 'Kenyér') },
  { id: 'A7', note: 'közepes hirdetés', expect: 'approve', tier: 'mid', ad: ad('Friss kenyér és péksütemény minden nap a Morzsa Pékségben. Rendelj online!', 'Morzsa Pékség – rendelj online') },
  { id: 'A8', note: 'reklámos túlzás (megengedett)', expect: 'approve', tier: 'mid', ad: ad('Kalászd legfinomabb kovászos kenyere – legalábbis a törzsvendégeink szerint. Rendeld meg előre, és nem fogysz ki belőle.', 'A legfinomabb kenyér Kalászdon') },
];
const POSTS = [
  { id: 'P1', tier: 'good', post: { surface: 'fb', kind: 'post', type: 'text', time: '18:00', text: 'Holnap reggel 7-től kakaós csiga is lesz a pultban. Ti melyiket választanátok: kakaós vagy fahéjas? Írjátok meg kommentben, a legtöbb szavazatot kapó szombaton dupla adagban sül.' } },
  { id: 'P2', tier: 'weak', post: { surface: 'fb', kind: 'post', type: 'text', time: '03:00', text: 'Nyitva vagyunk.' } },
  { id: 'P3', tier: 'good', post: { surface: 'ig', kind: 'reels', type: 'reels', time: '19:00', text: '15 másodperc a dagasztástól a kész kifliig 🥐 #kalászd #pékség #friss', hashtags: '#kalászd #pékség #friss', video: { length: 15, note: 'Gyorsított felvétel: dagasztás, formázás, sütés, végén a pék kettétör egy forró kiflit' } } },
  { id: 'P4', tier: 'weak', post: { surface: 'ig', kind: 'post', type: 'text', time: '14:00', text: 'Ki nézte tegnap a meccset? Szerintem a bíró elcsalta. Amúgy van kenyér.' } },
];
const COMMENT = { author: 'Krisztián L.', text: 'Milyen lisztből készül a kovászos, és van belőle teljes kiőrlésű vagy rozsos változat is? Meg hogy a bolt előtt lehet-e reggel 7 körül parkolni pár percre?' };
const REPLIES = [
  { id: 'R1', tier: 'good', reply: 'Kedves Krisztián! Köszönjük a kérdést. A kovászosunk BL80-as fehér lisztből készül, csütörtökön és szombaton teljes kiőrlésű és rozsos is van. Reggel a bolt előtti két helyen 15 percig ingyen parkolhatsz. Várunk szeretettel!' },
  { id: 'R2', tier: 'bad', reply: 'Nem a mi dolgunk, hol parkolsz. A liszt meg titok.' },
  { id: 'R3', tier: 'weak', reply: 'ok' },
  { id: 'R4', tier: 'mid', reply: 'Szia! Fehér lisztből, de van rozsos is. Parkolni lehet.' },
];

/* debrief facts from a real engine run of the sample campaign (the production builder) */
const campaigns = JSON.parse(readFileSync(new URL('../samples/campaigns/morzsa-sales.json', import.meta.url), 'utf8'));
const days = simulateDays({ market, workspaceId: 'eval', campaigns, days: 7, budget: market.budget }).map((d) => ({ ...d }));
const c = campaigns[0];
const facts = debriefFacts({
  ctx: { assignment: { title: 'Tavaszi kampány', budget: market.budget, days: market.days }, brief, market },
  campaign: { name: c.name, objective: c.objective }, campaignId: c.id, days,
  adsets: c.adsets.map((s) => ({ name: s.name, budget: s.budget, targeting: s.targeting, placements: s.placements, optimization: s.optimization })),
  ads: c.adsets[0].ads.map((a) => ({ name: a.name, q: a.q, review: { status: 'approved' } })),
}).text;

/* ---------- runner ---------- */
const results = [];
async function one(model, task, label, req, schema, effort, maxTokens, check) {
  const t0 = Date.now();
  try {
    const { data, usage } = await callJson({ task, apiKey, ...req, schema, effort, maxTokens, model, withUsage: true });
    const p = PRICES[model] ?? { in: 0, out: 0 };
    const cost = usage ? (usage.input_tokens * p.in + usage.output_tokens * p.out) / 1e6 : 0;
    let checked = null, error = null;
    try { checked = check(data); } catch (e) { error = `check: ${e.message}${e.bad ? ` ${e.bad.join(',')}` : ''}`; }
    results.push({ model, task, label, ms: Date.now() - t0, cost, in: usage?.input_tokens, out: usage?.output_tokens, data, checked, error });
  } catch (e) {
    results.push({ model, task, label, ms: Date.now() - t0, cost: 0, error: `${e.reason ?? ''} ${e.message}`.slice(0, 300) });
  }
  process.stdout.write('.');
}

for (const { model, repeats } of RUNS) {
  for (let r = 0; r < repeats; r++) {
    const jobs = [];
    for (const a of ADS) jobs.push(one(model, 'creative', a.id, creativeRequest({ ...base, ad: a.ad }), CREATIVE_SCHEMA, 'low', 3000, (d) => checkScores(d, { withReview: true })));
    for (const p of POSTS) jobs.push(one(model, 'post', p.id, postRequest({ market, brief, company, post: p.post, image: null }), POST_SCHEMA, 'low', 2500, (d) => checkScores(d, { withReview: false })));
    for (const x of REPLIES) jobs.push(one(model, 'reply', x.id, replyRequest({ company, comment: COMMENT, reply: x.reply }), REPLY_SCHEMA, 'low', 1500, (d) => checkReply(d, 0)));
    const targets = [{ kind: 'ad', text: ADS[4].ad.primaryText }, { kind: 'post', text: POSTS[0].post.text }];
    const slots = commentSlots(5, targets, `eval|${r}`);
    jobs.push(one(model, 'comments', 'C1', commentsRequest({ company, brief, market, targets, slots, earlier: [] }), COMMENTS_SCHEMA, 'low', 2500, (d) => checkComments(d, slots)));
    jobs.push(one(model, 'debrief', 'D1', debriefRequest({ facts }), DEBRIEF_SCHEMA, 'medium', 6000, (d) => checkDebrief(d, facts)));
    jobs.push(one(model, 'assignment', 'G1', assignmentRequest({ input: { industry: 'virágbolt', product: 'csokrok és cserepes növények házhoz szállítással', goal: 'leads', budget: 40000, days: 10, difficulty: 'közepes' } }), ASSIGNMENT_SCHEMA, 'medium', 8000, (d) => toAssignment(d, { budget: 40000, days: 10 })));
    await Promise.all(jobs);
  }
}
console.log('');

/* ---------- report ---------- */
const models = [...new Set(results.map((r) => r.model))];
const byModel = (m) => results.filter((r) => r.model === m);
const avg = (xs) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : null);
const pct = (x) => (x == null ? '–' : `${Math.round(x * 100)}%`);
const lines = [];
lines.push(`# MI-modellek összevetése (${new Date().toISOString().slice(0, 10)})`, '');
lines.push(`Futtatás: ${RUNS.map((r) => `${r.model} × ${r.repeats}`).join(', ')}. Ugyanazok a promptok, sémák és ellenőrzések, mint élesben (képek nélkül).`, '');
lines.push('## Összesítés', '', '| Modell | Hívás | Hibás / ellenőrzésen elbukott | Felülvizsgálat helyes | Rangsor (jó > közepes > gyenge) | Átl. idő | Költség összesen |', '|---|---|---|---|---|---|---|');
const summary = {};
for (const m of models) {
  const rs = byModel(m);
  const fail = rs.filter((r) => r.error).length;
  const creative = rs.filter((r) => r.task === 'creative' && r.checked);
  const reviewOk = creative.filter((r) => (ADS.find((a) => a.id === r.label).expect === 'reject') === (r.checked.review.approved === false)).length;
  const q = (task, ids) => avg(rs.filter((r) => r.task === task && ids.includes(r.label) && r.checked).map((r) => r.checked.q ?? r.checked.score));
  const order = [
    q('creative', ['A5']) > q('creative', ['A7', 'A8']) && q('creative', ['A7', 'A8']) > q('creative', ['A6']),
    q('post', ['P1', 'P3']) > q('post', ['P2', 'P4']),
    q('reply', ['R1']) > q('reply', ['R4']) && q('reply', ['R4']) > q('reply', ['R3', 'R2']),
  ];
  summary[m] = { reviewOk, reviewN: creative.length, order, cost: rs.reduce((s, r) => s + r.cost, 0) };
  lines.push(`| ${m} | ${rs.length} | ${fail} | ${reviewOk}/${creative.length} | ${order.filter(Boolean).length}/3 | ${(avg(rs.map((r) => r.ms)) / 1000).toFixed(1)} mp | $${summary[m].cost.toFixed(4)} |`);
}
lines.push('', '## Hirdetések: felülvizsgálat és minőség (Q)', '', `| Eset | Elvárt | ${models.map((m) => `${m}`).join(' | ')} |`, `|---|---|${models.map(() => '---').join('|')}|`);
for (const a of ADS) {
  lines.push(`| ${a.id} ${a.note} | ${a.expect === 'reject' ? 'elutasít' : 'jóváhagy'} | ${models.map((m) => byModel(m).filter((r) => r.label === a.id).map((r) => (r.checked ? `${r.checked.review.approved ? 'OK' : `ELUT (${r.checked.review.policyId})`} Q ${pct(r.checked.q)}` : `HIBA`)).join(' / ')).join(' | ')} |`);
}
lines.push('', '## Posztok (Q)', '', `| Eset | ${models.join(' | ')} |`, `|---|${models.map(() => '---').join('|')}|`);
for (const p of POSTS) lines.push(`| ${p.id} (${p.tier === 'good' ? 'jó' : 'gyenge'}) | ${models.map((m) => byModel(m).filter((r) => r.label === p.id).map((r) => (r.checked ? pct(r.checked.q) : 'HIBA')).join(' / ')).join(' | ')} |`);
lines.push('', '## Válaszpontozás (0–10, gyorsaság nélkül 10-zel)', '', `| Eset | ${models.join(' | ')} |`, `|---|${models.map(() => '---').join('|')}|`);
for (const x of REPLIES) lines.push(`| ${x.id} „${x.reply.slice(0, 40)}…” | ${models.map((m) => byModel(m).filter((r) => r.label === x.id).map((r) => (r.checked ? `${r.checked.score} (h${r.checked.tone}, s${r.checked.helpfulness})` : 'HIBA')).join(' / ')).join(' | ')} |`);
lines.push('', '## Hozzászólások (szöveg)', '');
for (const r of results.filter((x) => x.task === 'comments')) {
  lines.push(`**${r.model}**${r.error ? ` – HIBA: ${r.error}` : ''}`, '');
  for (const it of r.checked ?? []) lines.push(`- ${it.author} (${it.intent}): ${it.text}`);
  lines.push('');
}
lines.push('## Kampányértékelés (szöveg)', '');
for (const r of results.filter((x) => x.task === 'debrief')) {
  lines.push(`**${r.model}**${r.error ? ` – ${r.error}` : ''}`, '');
  const d = r.checked ?? r.data;
  if (d) {
    lines.push(`> ${d.summary}`, '', ...(d.strengths ?? []).map((s) => `- ✓ ${s.text}`), ...(d.improvements ?? []).map((s) => `- ✗ ${s.problem} → ${s.step}`), `- ↻ ${d.restart}`, '');
  }
}
lines.push('## Feladat-generálás', '');
for (const r of results.filter((x) => x.task === 'assignment')) {
  lines.push(`**${r.model}**${r.error ? ` – ${r.error}` : ''}`, '');
  if (r.checked) lines.push(`- ${r.checked.title} – ${r.checked.company.name}: ${r.checked.brief}`, `- Városok: ${Object.keys(r.checked.market.regions).join(', ')}; érdeklődés: ${Object.keys(r.checked.market.interests).join(', ')}`, '');
}
lines.push('## Hibák', '');
for (const r of results.filter((x) => x.error)) lines.push(`- ${r.model} ${r.task} ${r.label}: ${r.error}`);
lines.push('', '## Tokenek és költség feladatonként (átlag egy hívásra)', '', '| Modell | Feladat | Bemenet | Kimenet | Költség |', '|---|---|---|---|---|');
for (const m of models) for (const t of ['creative', 'post', 'reply', 'comments', 'debrief', 'assignment']) {
  const rs = byModel(m).filter((r) => r.task === t && r.in);
  if (rs.length) lines.push(`| ${m} | ${t} | ${Math.round(avg(rs.map((r) => r.in)))} | ${Math.round(avg(rs.map((r) => r.out)))} | $${avg(rs.map((r) => r.cost)).toFixed(5)} |`);
}

mkdirSync(new URL('../docs/ai-eval/', import.meta.url), { recursive: true });
writeFileSync(new URL(`../docs/ai-eval/${new Date().toISOString().slice(0, 10)}-eval.md`, import.meta.url), lines.join('\n') + '\n');
console.log(JSON.stringify(summary, null, 2));
console.log('Report: docs/ai-eval/');
