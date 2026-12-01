// The teacher's live data (SPEC 8.): classes, students, tasks and workspaces, plus calls to the teacher functions.
import {
  collection, doc, onSnapshot, addDoc, updateDoc, deleteDoc, getDoc, getDocs, setDoc, query, orderBy, serverTimestamp, arrayUnion,
} from 'https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js';
import { db, call } from '../firebase.js';

export function createTeacherStore() {
  // Intro missions (SPEC 8.4) live in the same collections; the teacher's task lists never show them, only the
  // students' progress (introWorkspaces).
  const s = { loading: true, classes: [], students: [], assignments: [], workspaces: [], introWorkspaces: [], settings: {}, tutorial: {} };
  const listeners = new Set();
  const emit = () => listeners.forEach((f) => f(s));
  let pending = 4;
  const sub = (name, coll) => onSnapshot(collection(db, coll), (q) => {
    const all = q.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (a.createdAt?.seconds ?? 9e12) - (b.createdAt?.seconds ?? 9e12));
    s[name] = name === 'assignments' || name === 'workspaces' ? all.filter((x) => !x.tutorial) : all;
    if (name === 'workspaces') s.introWorkspaces = all.filter((x) => x.tutorial);
    if (pending > 0) pending--;
    s.loading = pending > 0;
    emit();
  }, () => { pending = Math.max(0, pending - 1); s.loading = pending > 0; emit(); });
  sub('classes', 'classes');
  sub('students', 'students');
  sub('assignments', 'assignments');
  sub('workspaces', 'workspaces');
  onSnapshot(doc(db, 'settings/sim'), (d) => { s.settings = d.data() ?? {}; emit(); }, () => {});
  onSnapshot(doc(db, 'settings/teacherTutorial'), (d) => { s.tutorial = d.data() ?? {}; emit(); }, () => {});

  return {
    get state() { return s; },
    onChange(f) { listeners.add(f); return () => listeners.delete(f); },
    call,
    addAssignment: async (data) => (await addDoc(collection(db, 'assignments'), { ...data, createdAt: serverTimestamp(), updatedAt: serverTimestamp() })).id,
    updateAssignment: (id, data) => updateDoc(doc(db, 'assignments', id), { ...data, updatedAt: serverTimestamp() }),
    deleteAssignment: (id) => deleteDoc(doc(db, 'assignments', id)),
    updateClass: (id, data) => updateDoc(doc(db, 'classes', id), data),
    updateWorkspace: (id, data) => updateDoc(doc(db, 'workspaces', id), { ...data, updatedAt: serverTimestamp() }),
    saveSettings: (data) => setDoc(doc(db, 'settings/sim'), data, { merge: true }),
    /** The teacher's intro panel (SPEC 8.4): close/open it, and remember what was opened. */
    setTutorialClosed: (closed) => setDoc(doc(db, 'settings/teacherTutorial'), { closed }, { merge: true }),
    markSeen(key) {
      if ((s.tutorial.seen ?? []).includes(key)) return;
      s.tutorial = { ...s.tutorial, seen: [...(s.tutorial.seen ?? []), key] };
      setDoc(doc(db, 'settings/teacherTutorial'), { seen: arrayUnion(key) }, { merge: true }).catch(() => {});
    },
    /** One workspace's lists, read once (for the read-only view and the comparison). */
    async readWorkspace(id) {
      const read = async (c, ord) => (await getDocs(ord ? query(collection(db, `workspaces/${id}/${c}`), orderBy(ord)) : collection(db, `workspaces/${id}/${c}`))).docs.map((d) => ({ id: d.id, ...d.data() }));
      const [days, campaigns, adsets, ads, posts, inbox, debriefs] = await Promise.all([
        read('days', 'day'), read('campaigns'), read('adsets'), read('ads'), read('posts'), read('inbox'), read('debriefs'),
      ]);
      return { days, campaigns, adsets, ads, posts, inbox, debriefs };
    },
    getAssignment: async (id) => (await getDoc(doc(db, 'assignments', id))).data(),
  };
}
