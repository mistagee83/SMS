// SMS Cloud Functions (codebase `sms`, europe-west1).
// F1: studentSignIn – username + password -> custom token (SPEC 11.). Student accounts are created by the
// teacher's functions in F6; until then scripts/dev-seed.mjs makes a test student in the emulator.
// F3: advanceDay – runs the simulation for the workspace's next day(s) and stores the results (SPEC 6.1, 10.).
// F5: AI functions live in ai-functions.js (SPEC 7.).
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { setGlobalOptions } from 'firebase-functions/v2';
import { normalizeUsername, verifyPassword, recentFailures, isLocked } from './lib/auth-core.js';
import { buildTree, stepsToRun, postsForDay } from './lib/tree.js';
import { simulateDay, organicDay, dateOf } from './engines/sim/index.js';
import { communityFactor } from './ai/schemas.js';
export { onAdWritten, onPostWritten, debrief, onDayCreated, onInboxWritten, generateAssignment } from './ai-functions.js';
export { createClass, createStudents, resetStudentPassword, deleteStudent, deleteClass, publishAssignment, submitWorkspace } from './teacher.js';
import { refreshSummary } from './teacher.js';

initializeApp();
setGlobalOptions({ region: 'europe-west1', maxInstances: 10 });
const db = getFirestore();

const refuse = (reason) => { throw new HttpsError('failed-precondition', reason, { reason }); };

export const studentSignIn = onCall(async (req) => {
  const username = normalizeUsername(req.data?.username);
  const password = String(req.data?.password ?? '');
  if (!username || !password) refuse('bad-credentials');

  const attemptsRef = db.doc(`loginAttempts/${username}`);
  const now = Date.now();
  const attempts = (await attemptsRef.get()).data()?.failures ?? [];
  if (isLocked(attempts, now)) refuse('too-many-attempts');

  const fail = async () => {
    await attemptsRef.set({ failures: [...recentFailures(attempts, now), now], updatedAt: FieldValue.serverTimestamp() });
    refuse('bad-credentials');
  };

  const found = await db.collection('students').where('username', '==', username).limit(1).get();
  if (found.empty) return fail();
  const student = found.docs[0];
  const secret = (await db.doc(`studentSecrets/${student.id}`).get()).data();
  if (!verifyPassword(password, secret)) return fail();

  const { classId } = student.data();
  const cls = classId ? (await db.doc(`classes/${classId}`).get()).data() : null;
  if (cls?.archived) refuse('class-archived');

  await attemptsRef.delete();
  await student.ref.update({ lastLoginAt: FieldValue.serverTimestamp() });
  const token = await getAuth().createCustomToken(student.id, { role: 'student', classId: classId ?? null });
  return { token };
});

/**
 * advanceDay({ workspaceId, steps: 1 | 7 | 'end' }) – SPEC 6.1. Only a member of the workspace may step it.
 * Settings are read once; every day writes workspaces/{id}/days/{date}; state, budget and the simulated date
 * are updated in one transaction, so two members clicking at once cannot run the same day twice.
 */
export const advanceDay = onCall({ memory: '512MiB', timeoutSeconds: 120 }, async (req) => {
  const out = await runDays(req);
  try { await refreshSummary(String(req.data?.workspaceId ?? '')); } catch { /* the teacher's table catches up next time */ }
  return out;
});

async function runDays(req) {
  const uid = req.auth?.uid;
  if (!uid || req.auth.token.role !== 'student') refuse('not-allowed');
  const wsId = String(req.data?.workspaceId ?? '');
  if (!wsId) refuse('not-found');
  const wsRef = db.doc(`workspaces/${wsId}`);

  const [campaigns, adsets, ads, posts, inbox] = await Promise.all(['campaigns', 'adsets', 'ads', 'posts', 'inbox'].map(async (c) =>
    (await wsRef.collection(c).get()).docs.map((d) => ({ id: d.id, ...d.data() }))));
  const tree = buildTree(campaigns, adsets, ads);

  return db.runTransaction(async (tx) => {
    const wsSnap = await tx.get(wsRef);
    if (!wsSnap.exists) refuse('not-found');
    const ws = wsSnap.data();
    if (!(ws.memberUids ?? []).includes(uid)) refuse('not-allowed');
    if (ws.status !== 'active' && ws.status !== 'reopened') refuse('not-active');
    const assignment = (await tx.get(db.doc(`assignments/${ws.assignmentId}`))).data();
    if (!assignment) refuse('not-found');
    const market = assignment.market;
    const days = assignment.days ?? 14;
    if (req.data?.steps === 'end' && assignment.options?.allowRunToEnd === false) refuse('run-to-end-off');
    const stateRef = wsRef.collection('sim').doc('state');
    let state = (await tx.get(stateRef)).data()?.state ?? {};

    let simDay = ws.simDay ?? 0;
    let budgetLeft = ws.budgetLeft ?? assignment.budget ?? null;
    let followers = ws.followers ?? market.organic?.followers ?? { fb: 0, ig: 0 };
    const n = stepsToRun(req.data?.steps ?? 1, simDay, days);
    if (!n) refuse('finished');

    let spent = 0;
    for (let i = 0; i < n; i++) {
      const r = simulateDay({ market, workspaceId: wsId, day: simDay, campaigns: tree, state, budgetLeft });
      // Organic posts of the day (SPEC 6.8): published now, results onto the post and into the day.
      const o = organicDay({ market, workspaceId: wsId, day: simDay, posts: postsForDay(posts, simDay), followers, adFollowers: r.totals.adFollowers, community: communityFactor(inbox, simDay) });
      for (const pr of o.posts) {
        const { factors, id, ...results } = pr;
        tx.update(wsRef.collection('posts').doc(id), { status: 'published', publishedDay: simDay, organic: results });
      }
      followers = o.followers;
      tx.set(wsRef.collection('days').doc(r.date), {
        day: r.day, date: r.date, rows: r.rows, totals: r.totals,
        organic: { posts: o.posts.map(({ factors, ...x }) => x), followers: o.followers, gained: o.gained, totals: o.totals },
        createdAt: FieldValue.serverTimestamp(),
      });
      state = r.state;
      spent += r.totals.spend;
      if (budgetLeft != null) budgetLeft = Math.max(0, budgetLeft - r.totals.spend);
      simDay += 1;
    }
    tx.set(stateRef, { state, updatedAt: FieldValue.serverTimestamp() });
    tx.update(wsRef, {
      simDay, simDate: dateOf(market, simDay), budgetLeft, followers,
      log: FieldValue.arrayUnion({ uid, action: 'advance', days: n, toDay: simDay, at: Date.now() }),
      updatedAt: FieldValue.serverTimestamp(),
    });
    return { simDay, simDate: dateOf(market, simDay), spent, budgetLeft, ran: n };
  });
}
