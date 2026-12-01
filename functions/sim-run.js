// Running simulated days (SPEC 6.1): used by the advanceDay callable and by startMission (mission 3 starts with
// three days already run, SPEC 8.4). Settings are read once; every day writes workspaces/{id}/days/{date}; state,
// budget and the simulated date are updated in one transaction, so two members clicking at once cannot run the
// same day twice. The caller checks who may step; here the uid must be a member.
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { HttpsError } from 'firebase-functions/v2/https';
import { buildTree, stepsToRun, postsForDay } from './lib/tree.js';
import { simulateDay, organicDay, dateOf } from './engines/sim/index.js';
import { communityFactor } from './ai/schemas.js';

const refuse = (reason) => { throw new HttpsError('failed-precondition', reason, { reason }); };

export async function runDays(wsId, uid, steps) {
  const db = getFirestore();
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
    if (steps === 'end' && assignment.options?.allowRunToEnd === false) refuse('run-to-end-off');
    const stateRef = wsRef.collection('sim').doc('state');
    let state = (await tx.get(stateRef)).data()?.state ?? {};

    let simDay = ws.simDay ?? 0;
    let budgetLeft = ws.budgetLeft ?? assignment.budget ?? null;
    let followers = ws.followers ?? market.organic?.followers ?? { fb: 0, ig: 0 };
    const n = stepsToRun(steps ?? 1, simDay, days);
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
