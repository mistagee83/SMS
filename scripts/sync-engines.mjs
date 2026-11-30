// Copies engines/ into functions/engines/ and public/engines/, so the Cloud Functions and the browser run
// exactly the same simulation code (SPEC 13.), and the template library (samples/tasks) into
// public/templates/ with an index (SPEC 8.2). Runs before every functions and hosting deploy (firebase.json
// predeploy), before the emulators and the local server. The copies are gitignored: never edit them.
import { cpSync, rmSync, readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
for (const target of [join(root, 'functions', 'engines'), join(root, 'public', 'engines')]) {
  rmSync(target, { recursive: true, force: true });
  cpSync(join(root, 'engines'), target, { recursive: true });
}
const tpl = join(root, 'public', 'templates');
rmSync(tpl, { recursive: true, force: true });
mkdirSync(tpl, { recursive: true });
const index = [];
for (const f of readdirSync(join(root, 'samples', 'tasks')).filter((x) => x.endsWith('.json')).sort()) {
  const t = JSON.parse(readFileSync(join(root, 'samples', 'tasks', f), 'utf8'));
  writeFileSync(join(tpl, f), JSON.stringify(t));
  index.push({ id: f.replace('.json', ''), title: t.title ?? t.company, company: t.company, goal: t.goal, budget: t.budget, days: t.days });
}
writeFileSync(join(tpl, 'index.json'), JSON.stringify(index));
console.log(`functions/engines/, public/engines/ and public/templates/ (${index.length}) refreshed`);
