// Emulator seed for manual testing (run while `npm run emulators` is up):
//   npm run dev:seed
// Teacher: sign in with Google in the Auth emulator popup as tanar@example.com.
// Student: username `proba-diak`, password `proba-jelszo` (test values for the emulator only).
import { admin } from './lib/admin.mjs';
import { hashPassword } from '../functions/lib/auth-core.js';

const TEACHER_EMAIL = 'tanar@example.com';
const STUDENT = { uid: 'dev-student-1', username: 'proba-diak', displayName: 'Próba Diák', password: 'proba-jelszo' };
const CLASS_ID = 'dev-class';

const { db, FieldValue } = admin({ emulator: true });

await db.doc('settings/teacher').set({ email: TEACHER_EMAIL });
await db.doc(`classes/${CLASS_ID}`).set({ name: 'Próba osztály', year: '2026/27', code: 'proba', archived: false, createdAt: FieldValue.serverTimestamp() });
await db.doc(`students/${STUDENT.uid}`).set({ classId: CLASS_ID, username: STUDENT.username, displayName: STUDENT.displayName, createdAt: FieldValue.serverTimestamp() });
await db.doc(`studentSecrets/${STUDENT.uid}`).set(hashPassword(STUDENT.password));

console.log(`Emulator seeded: teacher ${TEACHER_EMAIL}; student ${STUDENT.username} / ${STUDENT.password}`);
