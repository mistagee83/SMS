// Sets the one teacher account in production (SPEC 2.): settings/teacher.email.
// The address is passed on the command line, so it never lands in this public repo.
//   gcloud auth application-default login      (once, with the project owner's Google account)
//   npm run seed:teacher -- you@example.com
import { admin } from './lib/admin.mjs';

const email = process.argv[2];
if (!email || !email.includes('@')) {
  console.error('Usage: npm run seed:teacher -- <teacher-google-email>');
  process.exit(1);
}
const { db } = admin({ emulator: false });
await db.doc('settings/teacher').set({ email: email.trim().toLowerCase() });
console.log('settings/teacher set.');
