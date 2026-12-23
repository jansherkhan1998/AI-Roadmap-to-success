import { NextRequest, NextResponse } from 'next/server';
import { FieldValue } from 'firebase-admin/firestore';
import { adminDb, requireUser } from '@/lib/firebase-admin';

export const runtime = 'nodejs';

type BankQuestion = {
  examId: string; subjectId: string; subjectName?: string;
  prompt: string; options: string[]; answerIndex: number; explanation?: string;
};

function safeQuestion(id: string, data: BankQuestion) {
  return { id, examId: data.examId, subjectId: data.subjectId, subjectName: data.subjectName || '', prompt: data.prompt, options: data.options };
}

export async function GET(request: NextRequest) {
  try {
    await requireUser(request.headers.get('authorization'));
    const examId = request.nextUrl.searchParams.get('examId');
    const subjectId = request.nextUrl.searchParams.get('subjectId');
    const requested = Number(request.nextUrl.searchParams.get('count') || 100);
    const count = Number.isFinite(requested) ? Math.min(200, Math.max(1, Math.floor(requested))) : 100;
    if (!examId) return NextResponse.json({ error: 'Select an exam first.' }, { status: 400 });
    const snapshot = await adminDb().collection('questions').where('examId', '==', examId).get();
    const questions = snapshot.docs
      .map((item) => ({ id: item.id, data: item.data() as BankQuestion }))
      .filter(({ data }) => (!subjectId || data.subjectId === subjectId)
        && typeof data.prompt === 'string' && Array.isArray(data.options) && data.options.length >= 2
        && data.options.every((option) => typeof option === 'string')
        && Number.isInteger(data.answerIndex) && data.answerIndex >= 0 && data.answerIndex < data.options.length)
      .sort(() => Math.random() - 0.5).slice(0, count);
    return NextResponse.json({ questions: questions.map(({ id, data }) => safeQuestion(id, data)) });
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    const unauthenticated = message === 'UNAUTHENTICATED';
    console.error('Question retrieval failed.', unauthenticated ? 'unauthenticated' : message);
    return NextResponse.json({ error: unauthenticated ? 'Your session expired. Please sign in again.' : 'Questions could not be loaded. Please try again.' }, { status: unauthenticated ? 401 : 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser(request.headers.get('authorization'));
    const body = await request.json() as {
      examId?: string; mode?: string; answers?: Record<string, number>;
      questionIds?: string[]; negativeMarking?: number; patternSnapshot?: Record<string, unknown>;
    };
    if (!body.examId || !['practice', 'mock'].includes(body.mode || '') ||
      (body.answers !== undefined && (!body.answers || typeof body.answers !== 'object' || Array.isArray(body.answers)))) {
      return NextResponse.json({ error: 'Invalid grading request.' }, { status: 400 });
    }
    const ids = Array.isArray(body.questionIds) ? body.questionIds : Object.keys(body.answers || {});
    const answers = body.answers || {};
    if (!ids.length || ids.length > 200 || new Set(ids).size !== ids.length ||
      Object.keys(answers).some((id) => !ids.includes(id))) {
      return NextResponse.json({ error: 'Invalid question selection.' }, { status: 400 });
    }
    if (body.mode === 'practice' && (ids.length !== 1 || answers[ids[0]] === undefined)) {
      return NextResponse.json({ error: 'Practice grading accepts one answered question.' }, { status: 400 });
    }

    const db = adminDb();
    const docs = await Promise.all(ids.map((id) => db.collection('questions').doc(id).get()));
    const rows = docs.map((snapshot, index) => {
      if (!snapshot.exists) throw new Error('QUESTION_NOT_FOUND');
      const data = snapshot.data() as BankQuestion;
      if (data.examId !== body.examId || !Array.isArray(data.options) || !Number.isInteger(data.answerIndex)) throw new Error('QUESTION_NOT_FOUND');
      const selected = answers[ids[index]];
      if (selected !== undefined && (!Number.isInteger(selected) || selected < 0 || selected >= data.options.length)) throw new Error('INVALID_ANSWER');
      return { id: ids[index], data, selected: selected === undefined ? null : selected, correct: selected !== undefined && selected === data.answerIndex };
    });
    const correct = rows.filter((row) => row.correct).length;
    const wrong = rows.filter((row) => row.selected !== null && !row.correct).length;
    const blank = rows.length - correct - wrong;
    const negative = Math.min(2, Math.max(0, Number(body.negativeMarking) || 0));
    const results = rows.map(({ id, data, selected, correct: isCorrect }) => ({
      id, selected, correct: isCorrect, answerIndex: data.answerIndex, explanation: data.explanation || '',
      prompt: data.prompt, options: data.options, subjectId: data.subjectId, subjectName: data.subjectName || '',
    }));
    if (body.mode === 'mock') {
      const batch = db.batch();
      const attempt = db.collection('users').doc(user.uid).collection('attempts').doc();
      batch.set(attempt, {
        examId: body.examId, mode: 'mock', questionCount: rows.length, correct, wrong, blank,
        score: correct - wrong * negative, accuracy: Math.round(correct / rows.length * 100),
        negativeMarking: negative, patternSnapshot: body.patternSnapshot || {}, createdAt: FieldValue.serverTimestamp(),
      });
      for (const row of rows.filter((item) => item.selected !== null && !item.correct)) {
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
    return NextResponse.json({ correct, wrong, blank, score: correct - wrong * negative,
      accuracy: Math.round(correct / rows.length * 100), results });
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    const unauthenticated = message === 'UNAUTHENTICATED';
    const invalid = message === 'QUESTION_NOT_FOUND' || message === 'INVALID_ANSWER';
    console.error('Answer grading failed.', message);
    return NextResponse.json({ error: unauthenticated ? 'Your session expired. Please sign in again.' : invalid ? 'A question or answer was invalid. Please restart the test.' : 'Answers could not be saved. Please try again.' },
      { status: unauthenticated ? 401 : invalid ? 400 : 500 });
  }
}
