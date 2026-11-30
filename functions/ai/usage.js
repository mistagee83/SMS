// Daily AI limit (SPEC 7.6): per student per real day (default 40) and per class per day (default 600),
// both adjustable by the teacher in settings/sim. Counted in a transaction before the call.
import { FieldValue } from 'firebase-admin/firestore';

export const DEFAULT_LIMITS = { perStudent: 40, perClass: 600 };
const today = () => new Date().toISOString().slice(0, 10);

/** Reserves one AI call for uid; returns false when a limit is reached. */
export async function reserveAi(db, uid, classId) {
  const settings = (await db.doc('settings/sim').get()).data() ?? {};
  const limits = { perStudent: settings.aiDailyLimit ?? DEFAULT_LIMITS.perStudent, perClass: settings.aiClassDailyLimit ?? DEFAULT_LIMITS.perClass };
  const d = today();
  const uRef = db.doc(`aiUsage/${uid}_${d}`);
  const cRef = classId ? db.doc(`aiUsage/class_${classId}_${d}`) : null;
  return db.runTransaction(async (tx) => {
    const u = (await tx.get(uRef)).data()?.count ?? 0;
    const c = cRef ? (await tx.get(cRef)).data()?.count ?? 0 : 0;
    if (u >= limits.perStudent || (cRef && c >= limits.perClass)) return false;
    tx.set(uRef, { count: FieldValue.increment(1), uid, day: d }, { merge: true });
    if (cRef) tx.set(cRef, { count: FieldValue.increment(1), classId, day: d }, { merge: true });
    return true;
  });
}
