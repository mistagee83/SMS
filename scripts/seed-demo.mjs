// Production demo (until the teacher pages arrive in F6): a "Demó" class with one student, the sample task
// (Morzsa Pékség) and a fresh workspace. Re-running it resets the workspace (campaigns, days, state).
// The generated password goes only to demo-belepes.local.txt (gitignored) and the terminal.
//   npm run seed:demo
import { readFileSync, writeFileSync } from 'node:fs';
import { admin } from './lib/admin.mjs';
import { hashPassword, generatePassword } from '../functions/lib/auth-core.js';

const { db, FieldValue } = admin({ emulator: false });
const task = JSON.parse(readFileSync(new URL('../samples/tasks/morzsa-pekseg.json', import.meta.url), 'utf8'));
const UID = 'demo-student-1', USERNAME = 'demo-diak', CLASS_ID = 'demo', WS = 'demo-ws';

const password = generatePassword();
await db.doc(`classes/${CLASS_ID}`).set({ name: 'Demó', year: '2026/27', code: 'demo', archived: false, createdAt: FieldValue.serverTimestamp() });
await db.doc(`students/${UID}`).set({ classId: CLASS_ID, username: USERNAME, displayName: 'Demó Diák', createdAt: FieldValue.serverTimestamp() });
await db.doc(`studentSecrets/${UID}`).set(hashPassword(password));
await db.doc('assignments/demo-assignment').set({
  classId: CLASS_ID, title: 'Demó · Tavaszi kampány', company: { name: task.company }, brief: task.brief,
  market: task, budget: task.budget, days: task.days, goal: task.goal,
  options: { allowRunToEnd: true }, status: 'published', createdAt: FieldValue.serverTimestamp(),
});
await db.recursiveDelete(db.doc(`workspaces/${WS}`));
await db.doc(`workspaces/${WS}`).set({
  assignmentId: 'demo-assignment', memberUids: [UID], status: 'active',
  simDay: 0, simDate: task.startDate, budgetLeft: task.budget,
  page: { name: task.company, category: 'Pékség', bio: '' }, log: [], createdAt: FieldValue.serverTimestamp(),
});
writeFileSync(new URL('../demo-belepes.local.txt', import.meta.url), `SMS demó diák (https://smsimulator.web.app)\nFelhasználónév: ${USERNAME}\nJelszó: ${password}\n`);
console.log(`Demo ready. Username: ${USERNAME} – password in demo-belepes.local.txt`);
