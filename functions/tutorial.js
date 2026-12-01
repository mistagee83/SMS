// Intro missions (SPEC 8.4): startMission({ n, restart }) gives the student their own workspace for mission n.
// Missions open in order (the previous one must be complete, checked here with the shared rules in
// engines/tutorial). The task document is per class (assignments/bevezeto-n-{classId}), so the existing
// functions (advanceDay, AI review, summary) work unchanged. Mission 3 starts with a badly set up campaign and
// three days already run. Restarting deletes the workspace and makes a fresh one.
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { missionOf, progress, missionAssignment, seedItems } from './engines/tutorial/index.js';
import { dateOf } from './engines/sim/index.js';
import { deleteWorkspace, refreshSummary } from './teacher.js';
import { runDays } from './sim-run.js';

const db = () => getFirestore();
const refuse = (reason) => { throw new HttpsError('failed-precondition', reason, { reason }); };
const LISTS = ['campaigns', 'adsets', 'ads', 'posts', 'inbox', 'debriefs'];

export const wsIdOf = (mission, uid) => `${mission.id}-${uid}`;

async function readAll(wsId) {
  const ref = db().doc(`workspaces/${wsId}`);
  const ws = (await ref.get()).data();
  if (!ws) return null;
  const lists = await Promise.all(LISTS.map(async (c) => (await ref.collection(c).get()).docs.map((d) => ({ id: d.id, ...d.data() }))));
  const assignment = (await db().doc(`assignments/${ws.assignmentId}`).get()).data() ?? {};
  return { ws, assignment, ...Object.fromEntries(LISTS.map((c, i) => [c, lists[i]])) };
}

export const startMission = onCall({ region: 'europe-west1', memory: '512MiB', timeoutSeconds: 120 }, async (req) => {
  const uid = req.auth?.uid;
  if (!uid || req.auth.token.role !== 'student') refuse('not-allowed');
  const classId = req.auth.token.classId;
  const mission = missionOf(req.data?.n);
  if (!mission || !classId) refuse('not-found');

  const wsId = wsIdOf(mission, uid);
  const wsRef = db().doc(`workspaces/${wsId}`);
  const exists = (await wsRef.get()).exists;
  if (exists && !req.data?.restart) return { id: wsId, created: false };
  // A new mission needs the previous one complete; a started one can always be restarted.
  if (!exists && mission.n > 1) {
    const prev = missionOf(mission.n - 1);
    const data = await readAll(wsIdOf(prev, uid));
    if (!data || !progress(prev, data).complete) refuse('locked');
  }

  const aId = `${mission.id}-${classId}`;
  const assignment = missionAssignment(mission, classId);
  await db().doc(`assignments/${aId}`).set({ ...assignment, updatedAt: FieldValue.serverTimestamp() }, { merge: true });

  if (exists) await deleteWorkspace(wsId);

  await wsRef.set({
    assignmentId: aId, classId, memberUids: [uid], status: 'active',
    simDay: 0, simDate: dateOf(assignment.market, 0), budgetLeft: assignment.budget,
    followers: assignment.market.organic?.followers ?? { fb: 0, ig: 0 },
    page: { name: assignment.company.name, category: 'Pékség', bio: '' },
    tutorial: { mission: mission.n, seen: [] },
    summary: null, log: [], createdAt: FieldValue.serverTimestamp(),
  });

  const seed = seedItems(mission);
  if (seed) {
    const batch = db().batch();
    for (const c of ['campaigns', 'adsets', 'ads']) {
      for (const { id, ...item } of seed[c]) batch.set(wsRef.collection(c).doc(id), { ...item, createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() });
    }
    // The page is "set up" in mission 3, so its steps are about the ads.
    batch.update(wsRef, { page: { name: assignment.company.name, category: 'Pékség', bio: 'Kézműves pékség Kalászdon, kovászos kenyér és friss péksütemény minden reggel.' } });
    await batch.commit();
    await runDays(wsId, uid, seed.runDays);
  }
  try { await refreshSummary(wsId); } catch { /* the teacher's table catches up later */ }
  return { id: wsId, created: true };
});
