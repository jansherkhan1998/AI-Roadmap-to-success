import { NextRequest, NextResponse } from 'next/server';
import { FieldValue } from 'firebase-admin/firestore';
import { adminDb, requireUser } from '@/lib/firebase-admin';

export const runtime = 'nodejs';

type BankQuestion = {
  examId: string; subjectId: string; subjectName?: string;
  prompt: string; options: string[]; answerIndex: number; explanation?: string;
};

function safeQuestion(id: string, data: BankQuestion) {
  return { id, examId: data.examId, subjectId: data.subjectId, subjectName: data.subjectName || '',
    prompt: data.prompt, options: data.options };
}

export async function GET(request: NextRequest) {
  try {
    await requireUser(request.headers.get('authorization'));
    const examId = request.nextUrl.searchParams.get('examId');
    const subjectId = request.nextUrl.searchParams.get('subjectId');
    const count = Math.min(200, Math.max(1, Number(request.nextUrl.searchParams.get('count') || 100)));
    if (!examId) return NextResponse.json({ error: 'examId is required.' }, { status: 400 });
    const snapshot = await adminDb().collection('questions').where('examId', '==', examId).get();
    let questions = snapshot.docs
      .map((item) => ({ id: item.id, data: item.data() as BankQuestion }))
      .filter(({ data }) => !subjectId || data.subjectId === subjectId)
      .filter(({ data }) => typeof data.prompt === 'string' && Array.isArray(data.options)
        && Number.isInteger(data.answerIndex) && data.answerIndex >= 0 && data.answerIndex < data.options.length);
    questions = questions.sort(() => Math.random() - 0.5).slice(0, count);
    return NextResponse.json({ questions: questions.map(({ id, data }) => safeQuestion(id, data)) });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unexpected server error.';
    return NextResponse.json({ error: message === 'UNAUTHENTICATED' ? 'Authentication required.' : 'Unable to load questions.' },
      { status: message === 'UNAUTHENTICATED' ? 401 : 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser(request.headers.get('authorization'));
    const body = await request.json() as { examId?: string; mode?: string; answers?: Record<string, number>; questionIds?: string[]; negativeMarking?: number; patternSnapshot?: Record<string, unknown> };
    if (!body.examId || !['practice', 'mock'].includes(body.mode || '') || !body.answers || typeof body.answers !== 'object') {
      return NextResponse.json({ error: 'Invalid grading request.' }, { status: 400 });
    }
    const ids = Object.keys(body.answers);
    if (!ids.length || ids.length > 200 || (body.questionIds && body.questionIds.some((id) => !ids.includes(id)))) {
      return NextResponse.json({ error: 'Invalid question selection.' }, { status: 400 });
    }
    const db = adminDb();
    const docs = await Promise.all(ids.map((id) => db.collection('questions').doc(id).get()));
    const rows = docs.map((snapshot, index) => {
      if (!snapshot.exists) throw new Error('QUESTION_NOT_FOUND');
      const data = snapshot.data() as BankQuestion;
      if (data.examId !== body.examId) throw new Error('QUESTION_NOT_FOUND');
      const selected = body.answers[ids[index]];
      if (!Number.isInteger(selected) || selected < 0 || selected >= data.options.length) throw new Error('INVALID_ANSWER');
      return { id: ids[index], data, selected, correct: selected === data.answerIndex };
    });
    if (body.mode === 'practice' && rows.length !== 1) {
      return NextResponse.json({ error: 'Practice grading accepts one question at a time.' }, { status: 400 });
    }
    const correct = rows.filter((row) => row.correct).length;
    const wrong = rows.length - correct;
    const negative = Math.min(2, Math.max(0, Number(body.negativeMarking) || 0));
    const results = rows.map(({ id, data, selected, correct: isCorrect }) => ({
      id, selected, correct: isCorrect, answerIndex: data.answerIndex, explanation: data.explanation || '',
      prompt: data.prompt, options: data.options, subjectId: data.subjectId,
    }));
    if (body.mode === 'mock') {
      const batch = db.batch();
      const attempt = db.collection('users').doc(user.uid).collection('attempts').doc();
      batch.set(attempt, {
        examId: body.examId, mode: 'mock', questionCount: rows.length, correct, wrong,
        blank: 0, score: correct - wrong * negative,
        accuracy: Math.round(correct / rows.length * 100), negativeMarking: negative,
        patternSnapshot: body.patternSnapshot || {}, createdAt: FieldValue.serverTimestamp(),
      });
      for (const row of rows.filter((item) => !item.correct)) {
        const ref = db.collection('users').doc(user.uid).collection('mistakes').doc(row.id);
        batch.set(ref, { questionId: row.id, examId: body.examId, subjectId: row.data.subjectId,
          prompt: row.data.prompt, options: row.data.options, answerIndex: row.data.answerIndex,
          explanation: row.data.explanation || '', updatedAt: FieldValue.serverTimestamp() }, { merge: true });
      }
      await batch.commit();
    } else if (!rows[0].correct) {
      const row = rows[0];
      await db.collection('users').doc(user.uid).collection('mistakes').doc(row.id).set({
        questionId: row.id, examId: body.examId, subjectId: row.data.subjectId, prompt: row.data.prompt,
        options: row.data.options, answerIndex: row.data.answerIndex, explanation: row.data.explanation || '',
        updatedAt: FieldValue.serverTimestamp(),
      }, { merge: true });
    }
    return NextResponse.json({ correct, wrong, score: correct - wrong * negative, accuracy: Math.round(correct / rows.length * 100), results });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unexpected server error.';
    const status = message === 'UNAUTHENTICATED' ? 401 : message === 'QUESTION_NOT_FOUND' || message === 'INVALID_ANSWER' ? 400 : 500;
    return NextResponse.json({ error: status === 401 ? 'Authentication required.' : status === 400 ? 'Question or answer is invalid.' : 'Unable to grade answers.' }, { status });
  }
}
