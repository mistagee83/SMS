// The teacher's live data (SPEC 8.): classes, students, tasks and workspaces, plus calls to the teacher functions.
import {
  collection, doc, onSnapshot, addDoc, updateDoc, deleteDoc, getDoc, getDocs, setDoc, query, orderBy, serverTimestamp,
} from 'https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js';
import { db, call } from '../firebase.js';

export function createTeacherStore() {
  const s = { loading: true, classes: [], students: [], assignments: [], workspaces: [], settings: {} };
  const listeners = new Set();
  const emit = () => listeners.forEach((f) => f(s));
  let pending = 4;
  const sub = (name, coll) => onSnapshot(collection(db, coll), (q) => {
    s[name] = q.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (a.createdAt?.seconds ?? 9e12) - (b.createdAt?.seconds ?? 9e12));
    if (pending > 0) pending--;
    s.loading = pending > 0;
    emit();
  }, () => { pending = Math.max(0, pending - 1); s.loading = pending > 0; emit(); });
  sub('classes', 'classes');
  sub('students', 'students');
  sub('assignments', 'assignments');
  sub('workspaces', 'workspaces');
  onSnapshot(doc(db, 'settings/sim'), (d) => { s.settings = d.data() ?? {}; emit(); }, () => {});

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
