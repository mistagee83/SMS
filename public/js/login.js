// Sign-in page. Student: username + password -> studentSignIn (custom token, session-only persistence, as
// school PCs are shared). Teacher: Google popup, then the settings/teacher check (session.js).
import {
  signInWithCustomToken, signInWithPopup, GoogleAuthProvider, setPersistence,
  browserSessionPersistence, browserLocalPersistence, signOut,
} from 'https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js';
import { auth, call } from './firebase.js';
import { currentUser, roleOf } from './session.js';
import { renderBackdrop } from './login-backdrop.js';

renderBackdrop(document.getElementById('backdrop'));

const HOME = { student: '/app', teacher: '/tanar' };

// Already signed in: go straight to the right place.
const existing = await currentUser();
const role = await roleOf(existing);
if (role) location.replace(HOME[role]);

/* ---------- tabs ---------- */
const tabs = [...document.querySelectorAll('[role="tab"]')];
function select(tab) {
  tabs.forEach((t) => {
    const on = t === tab;
    t.setAttribute('aria-selected', String(on));
    t.tabIndex = on ? 0 : -1;
    document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
  });
}
tabs.forEach((t) => t.addEventListener('click', () => select(t)));
document.querySelector('[role="tablist"]').addEventListener('keydown', (e) => {
  if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
  const next = tabs[(tabs.indexOf(document.activeElement) + 1) % tabs.length];
  select(next); next.focus();
});

/* ---------- student ---------- */
const form = document.getElementById('pane-student');
const sErr = document.getElementById('student-error');
const sBtn = document.getElementById('student-submit');
const MSG = {
  'bad-credentials': 'Hibás felhasználónév vagy jelszó.',
  'too-many-attempts': 'Túl sok sikertelen próbálkozás. Próbáld újra 10 perc múlva.',
  'class-archived': 'Ez az osztály már archivált, a fiók nem használható.',
  'missing': 'Add meg a felhasználónevet és a jelszót.',
  network: 'Nem érem el a szervert. Ellenőrizd az internetkapcsolatot, és próbáld újra.',
  unknown: 'Valami hiba történt a belépésnél. Próbáld újra.',
};
form.addEventListener('submit', async (e) => {
  e.preventDefault();
  sErr.hidden = true;
  const username = form.username.value.trim();
  const password = form.password.value;
  if (!username || !password) { showError(sErr, MSG.missing); return; }
  sBtn.disabled = true; sBtn.textContent = 'Belépés…';
  try {
    const { token } = await call('studentSignIn', { username, password });
    await setPersistence(auth, browserSessionPersistence);
    await signInWithCustomToken(auth, token);
    location.replace(HOME.student);
  } catch (err) {
    showError(sErr, MSG[err.reason] ?? MSG.unknown);
    form.password.value = '';
    form.password.focus();
  } finally {
    sBtn.disabled = false; sBtn.textContent = 'Belépés';
  }
});

/* ---------- teacher ---------- */
const tErr = document.getElementById('teacher-error');
const tBtn = document.getElementById('teacher-submit');
tBtn.addEventListener('click', async () => {
  tErr.hidden = true;
  tBtn.disabled = true;
  try {
    await setPersistence(auth, browserLocalPersistence);
    const { user } = await signInWithPopup(auth, new GoogleAuthProvider());
    if (await roleOf(user) === 'teacher') { location.replace(HOME.teacher); return; }
    await signOut(auth);
    showError(tErr, 'Ez a Google-fiók nem tanári fiók. Diákként a felhasználóneveddel lépj be.');
  } catch (err) {
    if (err?.code !== 'auth/popup-closed-by-user' && err?.code !== 'auth/cancelled-popup-request') {
      showError(tErr, 'A Google-belépés nem sikerült. Próbáld újra.');
    }
  } finally {
    tBtn.disabled = false;
  }
});

function showError(el, text) { el.textContent = text; el.hidden = false; }
