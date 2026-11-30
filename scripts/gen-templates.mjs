// Generates the template library (SPEC 8.2) with the production task generator (SPEC 7.5) and stores each
// task in samples/tasks/<id>.json, the same shape as morzsa-pekseg.json. Run once; review the files by hand.
//   ANTHROPIC_API_KEY=... node scripts/gen-templates.mjs
import { writeFileSync, existsSync } from 'node:fs';
import { callJson } from '../functions/ai/client.js';
import { assignmentRequest } from '../functions/ai/prompts.js';
import { ASSIGNMENT_SCHEMA, toAssignment } from '../functions/ai/assignment.js';

const apiKey = process.env.ANTHROPIC_API_KEY;
if (!apiKey) { console.error('Set ANTHROPIC_API_KEY.'); process.exit(1); }

const LIST = [
  { id: 'edzoterem', industry: 'edzőterem', product: 'havi bérlet és ingyenes első edzés', goal: 'leads', budget: 60000, days: 14, difficulty: 'közepes' },
  { id: 'webshop', industry: 'online ruhabolt (webshop)', product: 'fenntartható pamut pólók és pulóverek, országos szállítással', goal: 'sales', budget: 80000, days: 14, difficulty: 'nehéz' },
  { id: 'autoszerviz', industry: 'autószerviz', product: 'tavaszi gumicsere és átvizsgálás időpontfoglalással', goal: 'leads', budget: 40000, days: 10, difficulty: 'könnyű' },
  { id: 'nyelviskola', industry: 'nyelviskola', product: 'angol nyelvtanfolyam felnőtteknek, ingyenes szintfelmérővel', goal: 'leads', budget: 60000, days: 14, difficulty: 'közepes' },
  { id: 'rendezveny', industry: 'zenei fesztivál (helyi rendezvény)', product: 'nyári egynapos fesztivál, jegyértékesítés', goal: 'sales', budget: 70000, days: 14, difficulty: 'közepes' },
  { id: 'etterem', industry: 'helyi étterem', product: 'új hétvégi brunch menü, asztalfoglalással', goal: 'traffic', budget: 40000, days: 10, difficulty: 'könnyű' },
  { id: 'kozmetika', industry: 'kozmetikai szalon', product: 'arckezelések és első alkalmas kedvezmény, online időpontfoglalás', goal: 'leads', budget: 50000, days: 14, difficulty: 'közepes' },
  { id: 'b2b', industry: 'könyvelőiroda kisvállalkozásoknak (B2B szolgáltatás)', product: 'havi könyvelési csomag egyéni vállalkozóknak és kft-knek', goal: 'leads', budget: 60000, days: 14, difficulty: 'nehéz' },
  { id: 'alkalmazas', industry: 'mobilalkalmazás', product: 'ingyenes bevásárlólista- és receptapp', goal: 'app', budget: 60000, days: 14, difficulty: 'nehéz' },
];

for (const t of LIST) {
  const file = new URL(`../samples/tasks/${t.id}.json`, import.meta.url);
  if (existsSync(file)) { console.log(`${t.id}: már megvan, kihagyva`); continue; }
  const out = await callJson({ task: 'assignment', apiKey, ...assignmentRequest({ input: t }), schema: ASSIGNMENT_SCHEMA, effort: 'medium', maxTokens: 8000 });
  const a = toAssignment(out, t);
  const task = { id: t.id, title: a.title, ...a.market, budget: a.budget, days: a.days };
  writeFileSync(file, JSON.stringify(task, null, 2) + '\n');
  console.log(`${t.id}: ${a.title} – ${a.company.name}`);
}
