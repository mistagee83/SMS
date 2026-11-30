// Who is signed in: a student (custom token with role claim) or the teacher (Google, email in settings/teacher).
import { onAuthStateChanged, signOut } from 'https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js';
import { doc, getDoc } from 'https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js';
import { auth, db } from './firebase.js';

/** Resolves once with the current user (or null). */
export function currentUser() {
  return new Promise((resolve) => {
    const stop = onAuthStateChanged(auth, (u) => { stop(); resolve(u); });
  });
}

/**
 * 'student' | 'teacher' | null. The teacher check reads settings/teacher: the rules let only the account whose
 * verified email matches read it, so a successful read is the proof.
 */
export async function roleOf(user) {
  if (!user) return null;
  const token = await user.getIdTokenResult();
  if (token.claims.role === 'student') return 'student';
  if (user.email && user.emailVerified) {
    try {
      const snap = await getDoc(doc(db, 'settings', 'teacher'));
      if (snap.exists()) return 'teacher';
    } catch { /* permission denied: not the teacher */ }
  }
  return null;
}

export async function signOutTo(path = '/') {
  await signOut(auth);
  location.replace(path);
}
