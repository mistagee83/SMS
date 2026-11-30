// SMS Cloud Functions (codebase `sms`, europe-west1).
// F1: studentSignIn – username + password -> custom token (SPEC 11.). Student accounts are created by the
// teacher's functions in F6; until then scripts/dev-seed.mjs makes a test student in the emulator.
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { setGlobalOptions } from 'firebase-functions/v2';
import { normalizeUsername, verifyPassword, recentFailures, isLocked } from './lib/auth-core.js';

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
