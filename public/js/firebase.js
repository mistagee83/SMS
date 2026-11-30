// Firebase for the browser (Firebase JS SDK 12.6.0 from gstatic, as the sister apps).
// On localhost and private LAN addresses the page talks to the local emulators.
import { initializeApp } from 'https://www.gstatic.com/firebasejs/12.6.0/firebase-app.js';
import { getAuth, connectAuthEmulator } from 'https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js';
import { getFirestore, connectFirestoreEmulator } from 'https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js';
import { getFunctions, connectFunctionsEmulator, httpsCallable } from 'https://www.gstatic.com/firebasejs/12.6.0/firebase-functions.js';
import { getStorage, connectStorageEmulator } from 'https://www.gstatic.com/firebasejs/12.6.0/firebase-storage.js';
import { firebaseConfig, FUNCTIONS_REGION } from './config.js';

const host = location.hostname;
const LAN = /^(10\.|192\.168\.|172\.(1[6-9]|2[0-9]|3[01])\.)/;
export const USE_EMULATORS = host === 'localhost' || host === '127.0.0.1' || LAN.test(host);

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
const fns = getFunctions(app, FUNCTIONS_REGION);
export const storage = getStorage(app);

if (USE_EMULATORS) {
  connectAuthEmulator(auth, `http://${host}:9109`, { disableWarnings: true });
  const emu = host === 'localhost' ? '127.0.0.1' : host;
  connectFirestoreEmulator(db, emu, 8090);
  connectFunctionsEmulator(fns, emu, 5011);
  connectStorageEmulator(storage, emu, 9209);
}

/** Calls a Cloud Function. A refusal throws an Error with `reason` (from details) and a short `code`. */
export async function call(name, data) {
  try {
    return (await httpsCallable(fns, name)(data)).data;
  } catch (e) {
    const err = new Error(e.message);
    err.code = String(e.code ?? 'unknown').replace(/^functions\//, '');
    err.reason = e.details?.reason
      ?? (err.code === 'unavailable' || err.code === 'internal' ? 'network' : 'unknown');
    err.details = e.details ?? null;
    throw err;
  }
}
