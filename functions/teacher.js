// Teacher functions (SPEC 8.) and the student's submission (SPEC 9.). Student accounts, passwords, class
// deletion, publishing a task (creates the workspaces), submitting.
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { getAuth } from 'firebase-admin/auth';
import { getStorage } from 'firebase-admin/storage';
import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { logger } from 'firebase-functions';
import { hashPassword, generatePassword } from './lib/auth-core.js';
import { classCode, makeUsernames, parseNames, summarize } from './lib/teacher-core.js';
import { dateOf } from './engines/sim/index.js';

const db = () => getFirestore();
const opts = { region: 'europe-west1', timeoutSeconds: 120 };
const refuse = (reason) => { throw new HttpsError('failed-precondition', reason, { reason }); };

async function requireTeacher(req) {
  const email = req.auth?.token?.email;
  const teacher = (await db().doc('settings/teacher').get()).data()?.email;
  if (!email || !req.auth.token.email_verified || email !== teacher) refuse('not-allowed');
  return req.auth.uid;
}

/* ---------- classes and student accounts (SPEC 8.1) ---------- */

export const createClass = onCall(opts, async (req) => {
  const uid = await requireTeacher(req);
  const name = String(req.data?.name ?? '').trim().slice(0, 40);
  const code = classCode(req.data?.code ?? name);
  if (!name || !code) refuse('missing');
  const clash = await db().collection('classes').where('code', '==', code).limit(1).get();
  if (!clash.empty) refuse('code-taken');
  const ref = await db().collection('classes').add({ teacherUid: uid, name, code, year: String(req.data?.year ?? '').slice(0, 12), archived: false, createdAt: FieldValue.serverTimestamp() });
  return { id: ref.id, code };
});

/** names: pasted list. Returns [{ uid, name, username, password }] – the only time passwords are readable. */
export const createStudents = onCall(opts, async (req) => {
  await requireTeacher(req);
  const classId = String(req.data?.classId ?? '');
  const cls = (await db().doc(`classes/${classId}`).get()).data();
  if (!cls) refuse('not-found');
  const names = parseNames(req.data?.names);
  if (!names.length) refuse('missing');
  const taken = new Set((await db().collection('students').where('classId', '==', classId).get()).docs.map((d) => d.data().username));
  const usernames = makeUsernames(cls.code, names, taken);
  const batch = db().batch();
  const out = names.map((name, i) => {
    const ref = db().collection('students').doc();
    const password = generatePassword();
    batch.set(ref, { classId, username: usernames[i], displayName: name, createdAt: FieldValue.serverTimestamp() });
    batch.set(db().doc(`studentSecrets/${ref.id}`), hashPassword(password));
    return { uid: ref.id, name, username: usernames[i], password };
  });
  await batch.commit();
  return { students: out };
});

export const resetStudentPassword = onCall(opts, async (req) => {
  await requireTeacher(req);
  const uid = String(req.data?.uid ?? '');
  const st = (await db().doc(`students/${uid}`).get()).data();
  if (!st) refuse('not-found');
  const password = generatePassword();
  await db().doc(`studentSecrets/${uid}`).set(hashPassword(password));
  await db().doc(`loginAttempts/${st.username}`).delete();
  return { username: st.username, password };
});

export const deleteStudent = onCall(opts, async (req) => {
  await requireTeacher(req);
  const uid = String(req.data?.uid ?? '');
  await removeStudent(uid);
  return { ok: true };
});

async function removeStudent(uid) {
  const st = (await db().doc(`students/${uid}`).get()).data();
  if (!st) return;
  // Workspaces where the student is the only member go with them; group workspaces just lose the member.
  for (const w of (await db().collection('workspaces').where('memberUids', 'array-contains', uid).get()).docs) {
    if ((w.data().memberUids ?? []).length <= 1) await deleteWorkspace(w.id);
    else await w.ref.update({ memberUids: FieldValue.arrayRemove(uid) });
  }
  await db().doc(`studentSecrets/${uid}`).delete();
  await db().doc(`loginAttempts/${st.username}`).delete();
  await db().doc(`students/${uid}`).delete();
  try { await getAuth().deleteUser(uid); } catch { /* never signed in */ }
}

export async function deleteWorkspace(wsId) {
  await db().recursiveDelete(db().doc(`workspaces/${wsId}`));
  try { await getStorage().bucket().deleteFiles({ prefix: `workspaces/${wsId}/` }); } catch (e) { logger.warn('storage cleanup', { wsId, message: e.message }); }
}

/** Deletes a class with every student, task and workspace in it (SPEC 8.1). */
export const deleteClass = onCall({ ...opts, timeoutSeconds: 540 }, async (req) => {
  await requireTeacher(req);
  const classId = String(req.data?.classId ?? '');
  if (!(await db().doc(`classes/${classId}`).get()).exists) refuse('not-found');
  for (const a of (await db().collection('assignments').where('classId', '==', classId).get()).docs) {
    for (const w of (await db().collection('workspaces').where('assignmentId', '==', a.id).get()).docs) await deleteWorkspace(w.id);
    await a.ref.delete();
  }
  for (const s of (await db().collection('students').where('classId', '==', classId).get()).docs) await removeStudent(s.id);
  await db().doc(`classes/${classId}`).delete();
  return { ok: true };
});

/* ---------- publishing a task (SPEC 8.2) ---------- */

/**
 * publishAssignment({ assignmentId, groups: [[uid, …], …] }) – one workspace per group (a single student is a
 * group of one). Students who already have a workspace for this task are skipped, so it can be re-run to add
 * late joiners.
 */
export const publishAssignment = onCall(opts, async (req) => {
  await requireTeacher(req);
  const aRef = db().doc(`assignments/${String(req.data?.assignmentId ?? '')}`);
  const a = (await aRef.get()).data();
  if (!a) refuse('not-found');
  const groups = (req.data?.groups ?? []).map((g) => [...new Set((g ?? []).map(String))].slice(0, 3)).filter((g) => g.length);
  if (!groups.length) refuse('missing');
  const students = new Map((await db().collection('students').where('classId', '==', a.classId).get()).docs.map((d) => [d.id, d.data()]));
  const existing = (await db().collection('workspaces').where('assignmentId', '==', aRef.id).get()).docs.flatMap((d) => d.data().memberUids ?? []);
  const batch = db().batch();
  let created = 0;
  for (const g of groups) {
    const members = g.filter((u) => students.has(u) && !existing.includes(u));
    if (!members.length) continue;
    batch.set(db().collection('workspaces').doc(), {
      assignmentId: aRef.id, classId: a.classId, memberUids: members, status: 'active',
      simDay: 0, simDate: dateOf(a.market, 0), budgetLeft: a.budget,
      followers: a.market.organic?.followers ?? { fb: 0, ig: 0 },
      page: { name: a.company?.name ?? a.market.company ?? '', category: '', bio: '' },
      summary: null, log: [], createdAt: FieldValue.serverTimestamp(),
    });
    created++;
  }
  batch.update(aRef, { status: 'published', publishedAt: FieldValue.serverTimestamp() });
  await batch.commit();
  return { created };
});

/* ---------- submission (SPEC 9.7) ---------- */

export const submitWorkspace = onCall(opts, async (req) => {
  const uid = req.auth?.uid;
  if (!uid || req.auth.token.role !== 'student') refuse('not-allowed');
  const ref = db().doc(`workspaces/${String(req.data?.workspaceId ?? '')}`);
  const ws = (await ref.get()).data();
  if (!ws || !(ws.memberUids ?? []).includes(uid)) refuse('not-allowed');
  if (!['active', 'reopened'].includes(ws.status)) refuse('not-active');
  const text = String(req.data?.text ?? '').trim().slice(0, 2000);
  if (text.length < 20) refuse('too-short');
  await refreshSummary(ref.id);
  await ref.update({
    status: 'submitted', submission: { text, at: FieldValue.serverTimestamp(), by: uid },
    log: FieldValue.arrayUnion({ uid, action: 'submit', at: Date.now() }),
  });
  return { ok: true };
});

/** Recomputes workspaces/{id}.summary (also called by advanceDay). */
export async function refreshSummary(wsId, known = {}) {
  const ref = db().doc(`workspaces/${wsId}`);
  const ws = (await ref.get()).data();
  if (!ws) return null;
  const goal = (await db().doc(`assignments/${ws.assignmentId}`).get()).data()?.market?.goal;
  const read = async (c) => known[c] ?? (await ref.collection(c).get()).docs.map((d) => ({ id: d.id, ...d.data() }));
  const [days, campaigns, adsets, ads, posts, inbox, debriefs] = await Promise.all(['days', 'campaigns', 'adsets', 'ads', 'posts', 'inbox', 'debriefs'].map(read));
  const summary = summarize({ days, campaigns, adsets, ads, posts, inbox, debriefs, goal });
  await ref.update({ summary });
  return summary;
}
