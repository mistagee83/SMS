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
import { runDays } from './sim-run.js';
export { onAdWritten, onPostWritten, debrief, onDayCreated, onInboxWritten, generateAssignment } from './ai-functions.js';
export { createClass, createStudents, resetStudentPassword, deleteStudent, deleteClass, publishAssignment, submitWorkspace } from './teacher.js';
export { startMission } from './tutorial.js';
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
 * The days run in sim-run.js.
 */
export const advanceDay = onCall({ memory: '512MiB', timeoutSeconds: 120 }, async (req) => {
  if (!req.auth?.uid || req.auth.token.role !== 'student') refuse('not-allowed');
  const out = await runDays(String(req.data?.workspaceId ?? ''), req.auth.uid, req.data?.steps ?? 1);
  try { await refreshSummary(String(req.data?.workspaceId ?? '')); } catch { /* the teacher's table catches up next time */ }
  return out;
});

