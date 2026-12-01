// The student's workspace in the browser: the workspace document, its task, and live lists of campaigns,
// ad sets, ads, audiences and simulated days (SPEC 10.). Views subscribe with onChange().
import {
  collection, doc, onSnapshot, query, where, orderBy, addDoc, updateDoc, deleteDoc, getDoc, serverTimestamp, arrayUnion,
} from 'https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js';
import { db, call } from './firebase.js';

const LISTS = ['campaigns', 'adsets', 'ads', 'audiences', 'posts', 'inbox', 'debriefs'];

export function createStore(uid) {
  const s = {
    loading: true, error: null, workspaces: [], ws: null, assignment: null,
    campaigns: [], adsets: [], ads: [], audiences: [], posts: [], inbox: [], debriefs: [], days: [],
  };
  const listeners = new Set();
  const emit = () => listeners.forEach((f) => f(s));
  let unsubs = [];

  const open = async (w) => {
    unsubs.forEach((u) => u()); unsubs = [];
    s.ws = w; s.assignment = null; s.days = [];
    for (const k of LISTS) s[k] = [];
    if (!w) { emit(); return; }
    try { s.assignment = (await getDoc(doc(db, 'assignments', w.assignmentId))).data() ?? null; } catch { s.assignment = null; }
    const base = `workspaces/${w.id}`;
    unsubs.push(onSnapshot(doc(db, base), (d) => { s.ws = { id: d.id, ...d.data() }; emit(); }));
    for (const k of LISTS) {
      unsubs.push(onSnapshot(collection(db, `${base}/${k}`), (q) => {
        s[k] = q.docs.map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => (a.createdAt?.seconds ?? 9e12) - (b.createdAt?.seconds ?? 9e12));
        emit();
      }));
    }
    unsubs.push(onSnapshot(query(collection(db, `${base}/days`), orderBy('day')), (q) => {
      s.days = q.docs.map((d) => d.data());
      emit();
    }));
    emit();
  };

  // All workspaces of this student; the first active one opens (the task switcher picks another, F6). A task from
  // the teacher comes before an intro mission (SPEC 8.4); a mission just started opens as soon as it arrives.
  let pendingOpen = null;
  onSnapshot(query(collection(db, 'workspaces'), where('memberUids', 'array-contains', uid)), (q) => {
    s.workspaces = q.docs.map((d) => ({ id: d.id, ...d.data() }));
    s.loading = false;
    const wanted = pendingOpen && s.workspaces.find((w) => w.id === pendingOpen);
    if (wanted) { pendingOpen = null; open(wanted); return; }
    if (!s.ws || !s.workspaces.some((w) => w.id === s.ws.id)) {
      const activeOf = (list) => list.find((w) => w.status === 'active' || w.status === 'reopened');
      const tasks = s.workspaces.filter((w) => !w.tutorial);
      const missions = s.workspaces.filter((w) => w.tutorial).sort((a, b) => a.tutorial.mission - b.tutorial.mission);
      const unfinished = missions.filter((w) => !(w.tutorial.seen ?? []).includes('complete'));
      const pick = activeOf(tasks) ?? activeOf(unfinished) ?? tasks[0] ?? missions[missions.length - 1] ?? null;
      open(pick);
    } else emit();
  }, (e) => { s.loading = false; s.error = e; emit(); });

  const path = (k) => `workspaces/${s.ws.id}/${k}`;
  return {
    get state() { return s; },
    onChange(f) { listeners.add(f); return () => listeners.delete(f); },
    open: (id) => open(s.workspaces.find((w) => w.id === id) ?? null),
    canEdit: () => Boolean(s.ws && ['active', 'reopened'].includes(s.ws.status)),
    async add(kind, data) {
      const ref = await addDoc(collection(db, path(kind)), { ...data, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
      return ref.id;
    },
    update: (kind, id, data) => updateDoc(doc(db, path(kind), id), { ...data, updatedAt: serverTimestamp() }),
    remove: (kind, id) => deleteDoc(doc(db, path(kind), id)),
    updatePage: (page) => updateDoc(doc(db, `workspaces/${s.ws.id}`), { page, updatedAt: serverTimestamp() }),
    advance: (steps) => call('advanceDay', { workspaceId: s.ws.id, steps }),
    reply: (id, reply) => updateDoc(doc(db, path('inbox'), id), { reply }),
    debrief: (campaignId) => call('debrief', { workspaceId: s.ws.id, campaignId }),
    /** Intro missions (SPEC 8.4): start (or restart) mission n and open it once it arrives. */
    async startMission(n, restart = false) {
      const r = await call('startMission', { n, restart });
      // The new (or recreated) workspace may already be in the list before the call returns.
      const found = s.workspaces.find((w) => w.id === r.id);
      if (found) await open(found); else pendingOpen = r.id;
      return r;
    },
    /** Records something the page saw (opened the report, a term…) on the open mission workspace. */
    markSeen(key) {
      const t = s.ws?.tutorial;
      if (!t || (t.seen ?? []).includes(key)) return;
      t.seen = [...(t.seen ?? []), key];
      updateDoc(doc(db, `workspaces/${s.ws.id}`), { 'tutorial.seen': arrayUnion(key), updatedAt: serverTimestamp() }).catch(() => {});
    },
    uid,
  };
}
