// firebase-admin for the local scripts, loaded from functions/node_modules (the scripts have no deps of their own).
// emulator=true points it at the local emulators; otherwise it uses Application Default Credentials
// (`gcloud auth application-default login` with the teacher's Google account).
import { createRequire } from 'node:module';

const require = createRequire(new URL('../../functions/package.json', import.meta.url));

export function admin({ emulator }) {
  if (emulator) {
    process.env.FIRESTORE_EMULATOR_HOST ??= '127.0.0.1:8090';
    process.env.FIREBASE_AUTH_EMULATOR_HOST ??= '127.0.0.1:9109';
  }
  const { initializeApp, applicationDefault } = require('firebase-admin/app');
  const { getFirestore, FieldValue } = require('firebase-admin/firestore');
  const app = initializeApp(emulator ? { projectId: 'smsimulator' } : { projectId: 'smsimulator', credential: applicationDefault() });
  return { db: getFirestore(app), FieldValue };
}
