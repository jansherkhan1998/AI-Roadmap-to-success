import { FieldValue, type Firestore } from 'firebase-admin/firestore';
import { parsePatternInput, toPatternSnapshot, type PatternInput, type PatternProvenance, type PatternSnapshot } from './exam-pattern';

export type SavedPattern = PatternSnapshot & { examId: string; isActive: boolean };

export async function saveUserPattern(
  db: Firestore,
  uid: string,
  examId: string,
  input: PatternInput,
  options: { cycle?: string; provenance?: PatternProvenance; verificationStatus?: PatternSnapshot['verificationStatus']; patternId?: string } = {},
) {
  const config = parsePatternInput(input);
  const ref = db.collection('users').doc(uid).collection('patternConfigs').doc(`active-${examId}`);
  const existing = await ref.get();
  const previousVersion = existing.exists ? Number(existing.data()?.version || 1) : 0;
  const snapshot = toPatternSnapshot(config, {
    patternId: options.patternId || `user-${uid}-${examId}`,
    version: previousVersion + 1,
    cycle: options.cycle || 'current',
    provenance: options.provenance || 'manually-customized',
    verificationStatus: options.verificationStatus || 'provisional',
  });
  const record: SavedPattern = { ...snapshot, examId, isActive: true };
  await ref.set({ ...record, updatedAt: FieldValue.serverTimestamp(), ...(existing.exists ? {} : { createdAt: FieldValue.serverTimestamp() }) }, { merge: false });
  return record;
}

export async function getActivePattern(db: Firestore, uid: string, examId: string): Promise<SavedPattern | null> {
  const userSnapshot = await db.collection('users').doc(uid).collection('patternConfigs').doc(`active-${examId}`).get();
  if (userSnapshot.exists) {
    const data = userSnapshot.data() as SavedPattern;
    const parsed = patternInputSafe(data);
    if (parsed) return { ...data, ...parsed };
  }

  const examSnapshot = await db.collection('exams').doc(examId).get();
  const exam = examSnapshot.exists ? examSnapshot.data() : null;
  if (exam?.defaultPattern) {
    const parsed = patternInputSafe(exam.defaultPattern);
    if (parsed) return toPatternSnapshot(parsed, {
      patternId: `exam-${examId}`,
      version: 1,
      cycle: 'default',
      provenance: 'official-source-verified',
      verificationStatus: examId === 'tesco-etea' ? 'verified' : 'provisional',
    }) as SavedPattern;
  }
  return null;
}

function patternInputSafe(value: unknown): PatternInput | null {
  try { return parsePatternInput(value); } catch { return null; }
}

export function serializePattern(value: SavedPattern) {
  return JSON.parse(JSON.stringify(value)) as SavedPattern;
}
