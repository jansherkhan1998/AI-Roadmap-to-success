import { NextRequest, NextResponse } from 'next/server';
import { FieldValue } from 'firebase-admin/firestore';
import { z } from 'zod';
import { adminDb, requireUser } from '@/lib/firebase-admin';
import { parsePatternInput, scoreAnswers, selectMockQuestions } from '@/lib/exam-pattern';
import { getActivePattern } from '@/lib/pattern-store';
import { PublicError } from '@/lib/ai';

export const runtime = 'nodejs';

type BankQuestion = {
  examId: string; subjectId: string; subjectName?: string; prompt: string;
  options: string[]; answerIndex: number; explanation?: string; difficulty?: string;
};

function publicQuestion(id: string, data: BankQuestion) {
  return { id, examId: data.examId, subjectId: data.subjectId, subjectName: data.subjectName || '', prompt: data.prompt, options: data.options };
}

function validBankQuestion(data: Partial<BankQuestion>): data is BankQuestion {
  return typeof data.examId === 'string' && typeof data.subjectId === 'string' && typeof data.prompt === 'string'
    && Array.isArray(data.options) && data.options.length >= 2 && data.options.every((option) => typeof option === 'string')
    && Number.isInteger(data.answerIndex) && Number(data.answerIndex) >= 0 && Number(data.answerIndex) < data.options.length;
}

async function loadQuestions(db: ReturnType<typeof adminDb>, ids: string[], examId: string) {
  const snapshots = await Promise.all(ids.map((id) => db.collection('questions').doc(id).get()));
  return snapshots.map((snapshot, index) => {
    const data = snapshot.data() as BankQuestion | undefined;
    if (!snapshot.exists || !data || !validBankQuestion(data) || data.examId !== examId) throw new PublicError('One or more exam questions are no longer available.', 409);
    return { id: ids[index], data };
  });
}

export async function GET(request: NextRequest) {
  try {
    const user = await requireUser(request.headers.get('authorization'));
    const sessionId = request.nextUrl.searchParams.get('sessionId');
    if (!sessionId) return NextResponse.json({ error: 'Session is required.' }, { status: 400 });
    const db = adminDb();
    const snapshot = await db.collection('mockSessions').doc(sessionId).get();
    if (!snapshot.exists || snapshot.data()?.ownerUid !== user.uid) throw new PublicError('Mock session not found.', 404);
    const session = snapshot.data()!;
    const loaded = await loadQuestions(db, session.questionIds || [], session.examId);
    return NextResponse.json({
      session: {
        sessionId, examId: session.examId, status: session.status,
        endsAtMs: session.endsAtMs, patternSnapshot: session.patternSnapshot,
      },
      questions: loaded.map(({ id, data }) => publicQuestion(id, data)),
      result: session.result || null,
    });
  } catch (error) {
    if (error instanceof PublicError) return NextResponse.json({ error: error.message }, { status: error.status });
    const message = error instanceof Error ? error.message : '';
    return NextResponse.json({ error: message === 'UNAUTHENTICATED' ? 'Please sign in again.' : 'Mock session could not be loaded.' }, { status: message === 'UNAUTHENTICATED' ? 401 : 500 });
  }
}

const bodySchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('start'), examId: z.string().min(1).max(100) }),
  z.object({ action: z.literal('submit'), sessionId: z.string().min(1).max(150), answers: z.record(z.string(), z.number().int()) }),
]);

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser(request.headers.get('authorization'));
    const parsed = bodySchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: 'Invalid mock request.' }, { status: 400 });
    const body = parsed.data;
    const db = adminDb();

    if (body.action === 'start') {
      const active = await getActivePattern(db, user.uid, body.examId);
      if (!active) throw new PublicError('Configure and confirm an exam pattern before starting this mock.', 400);
      const config = parsePatternInput(active);
      const examQuestions = await db.collection('questions').where('examId', '==', body.examId).get();
      const pool = examQuestions.docs.map((doc) => ({ id: doc.id, data: doc.data() as BankQuestion }))
        .filter(({ data }) => validBankQuestion(data))
        .map(({ id, data }) => ({ id, ...data }));
      let selected;
      try { selected = selectMockQuestions(pool, config); }
      catch (error) { throw new PublicError(error instanceof Error ? error.message : 'Question pool is insufficient.', 400); }

      const sessionRef = db.collection('mockSessions').doc();
      const now = Date.now();
      const patternSnapshot = JSON.parse(JSON.stringify(active));
      await sessionRef.set({
        ownerUid: user.uid, examId: body.examId, questionIds: selected.map((question) => question.id),
        patternSnapshot, status: 'active', startedAt: FieldValue.serverTimestamp(), endsAtMs: now + config.durationMinutes * 60_000,
      });
      return NextResponse.json({
        session: { sessionId: sessionRef.id, examId: body.examId, status: 'active', endsAtMs: now + config.durationMinutes * 60_000, patternSnapshot },
        questions: selected.map((question) => publicQuestion(question.id, question)),
      }, { status: 201 });
    }

    const sessionRef = db.collection('mockSessions').doc(body.sessionId);
    const sessionSnapshot = await sessionRef.get();
    if (!sessionSnapshot.exists || sessionSnapshot.data()?.ownerUid !== user.uid) throw new PublicError('Mock session not found.', 404);
    const session = sessionSnapshot.data()!;
    if (session.status === 'submitted' && session.result) return NextResponse.json({ result: session.result, saved: true });
    if (session.status !== 'active') throw new PublicError('This mock session can no longer be submitted.', 409);

    const loaded = await loadQuestions(db, session.questionIds, session.examId);
    const config = parsePatternInput(session.patternSnapshot);
    const result = scoreAnswers(loaded.map(({ id, data }) => ({ id, ...data })), body.answers, config);
    const batch = db.batch();
    const attemptRef = db.collection('users').doc(user.uid).collection('attempts').doc(`mock-${body.sessionId}`);
    batch.set(attemptRef, {
      examId: session.examId, mode: 'mock', questionCount: result.questionCount, answeredCount: result.answeredCount,
      correct: result.correct, wrong: result.wrong, blank: result.blank, score: result.score, maxScore: result.maxScore,
      accuracy: result.accuracy, negativeMarking: config.negativeMarking,
      patternSnapshot: JSON.parse(JSON.stringify(session.patternSnapshot)),
      submittedAfterTime: Date.now() > Number(session.endsAtMs), createdAt: FieldValue.serverTimestamp(),
    });
    for (const row of result.results.filter((item) => item.selected !== null && !item.correct)) {
      const ref = db.collection('users').doc(user.uid).collection('mistakes').doc(row.id);
      batch.set(ref, { ...row, questionId: row.id, examId: session.examId, source: 'question-bank', updatedAt: FieldValue.serverTimestamp() }, { merge: true });
    }
    batch.update(sessionRef, { status: 'submitted', submittedAt: FieldValue.serverTimestamp(), result, resultCorrect: result.correct });
    await batch.commit();
    return NextResponse.json({ result, saved: true });
  } catch (error) {
    if (error instanceof PublicError) return NextResponse.json({ error: error.message }, { status: error.status });
    const message = error instanceof Error ? error.message : '';
    const status = message === 'INVALID_ANSWER' ? 400 : 500;
    console.error('Mock operation failed.', message);
    return NextResponse.json({ error: status === 400 ? 'An answer selection was invalid.' : message === 'UNAUTHENTICATED' ? 'Please sign in again.' : 'The mock operation could not be completed. Please retry submission.' }, { status: message === 'UNAUTHENTICATED' ? 401 : status });
  }
}
