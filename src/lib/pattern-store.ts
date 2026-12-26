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
  const collection = db.collection('users').doc(uid).collection('patternConfigs');
  const activeRef = collection.doc(`active-${examId}`);

  const record = await db.runTransaction(async (transaction) => {
    const existing = await transaction.get(activeRef);
    const previous = existing.exists ? existing.data() as SavedPattern : null;
    const previousVersionRef = previous ? collection.doc(`version-${examId}-${previous.version}`) : null;
    const previousVersionSnapshot = previousVersionRef ? await transaction.get(previousVersionRef) : null;
    const version = Number(previous?.version || 0) + 1;
    const snapshot = toPatternSnapshot(config, {
      patternId: options.patternId || `user-${uid}-${examId}`,
      version,
      cycle: options.cycle || 'current',
      provenance: options.provenance || 'manually-customized',
      verificationStatus: options.verificationStatus || 'provisional',
    });
    const saved: SavedPattern = { ...snapshot, examId, isActive: true };
    const now = FieldValue.serverTimestamp();

    // Keep each revision as a separate immutable document. The active pointer is
    // updated in the same transaction so concurrent saves cannot reuse a version.
    if (previous && previousVersionRef && !previousVersionSnapshot?.exists) {
      transaction.create(previousVersionRef, { ...previous, isActive: false, createdAt: now });
    }
    const versionRef = collection.doc(`version-${examId}-${version}`);
    transaction.create(versionRef, { ...saved, isActive: false, createdAt: now });
    transaction.set(activeRef, { ...saved, updatedAt: now, ...(previous ? {} : { createdAt: now }) }, { merge: false });
    return saved;
  });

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
    if (parsed) {
      const explicitlyVerified = exam.defaultPatternVerificationStatus === 'verified'
        && typeof exam.defaultPatternSourceUrl === 'string'
        && typeof exam.defaultPatternVerifiedAt === 'string';
      return toPatternSnapshot(parsed, {
        patternId: `exam-${examId}`,
        version: 1,
        cycle: typeof exam.defaultPatternCycle === 'string' ? exam.defaultPatternCycle : 'unspecified',
        provenance: explicitlyVerified ? 'official-source-verified' : 'catalogue-default-unverified',
        verificationStatus: explicitlyVerified ? 'verified' : 'provisional',
      }) as SavedPattern;
    }
  }
  return null;
}

function patternInputSafe(value: unknown): PatternInput | null {
  try { return parsePatternInput(value); } catch { return null; }
}

export function serializePattern(value: SavedPattern) {
  return JSON.parse(JSON.stringify(value)) as SavedPattern;
}
