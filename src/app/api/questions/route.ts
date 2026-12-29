import { NextRequest, NextResponse } from 'next/server';
import { FieldValue } from 'firebase-admin/firestore';
import { adminDb, requireUser } from '@/lib/firebase-admin';
import { scoreAnswers } from '@/lib/exam-pattern';

export const runtime = 'nodejs';

type BankQuestion = {
  examId: string; subjectId: string; subjectName?: string; prompt: string;
  options: string[]; answerIndex: number; explanation?: string; difficulty?: string;
};

function safeQuestion(id: string, data: BankQuestion) {
  return { id, examId: data.examId, subjectId: data.subjectId, subjectName: data.subjectName || '', prompt: data.prompt, options: data.options };
}

export async function GET(request: NextRequest) {
  try {
    await requireUser(request.headers.get('authorization'));
    const examId = request.nextUrl.searchParams.get('examId');
    const subjectId = request.nextUrl.searchParams.get('subjectId');
    const difficulty = request.nextUrl.searchParams.get('difficulty');
    const requested = Number(request.nextUrl.searchParams.get('count') || 100);
    const count = Number.isFinite(requested) ? Math.min(200, Math.max(1, Math.floor(requested))) : 100;
    if (!examId) return NextResponse.json({ error: 'Select an exam first.' }, { status: 400 });
    const snapshot = await adminDb().collection('questions').where('examId', '==', examId).get();
    const questions = snapshot.docs
      .map((item) => ({ id: item.id, data: item.data() as BankQuestion }))
      .filter(({ data }) => (!subjectId || data.subjectId === subjectId)
        && (!difficulty || difficulty === 'mixed' || data.difficulty === difficulty)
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
    const body = await request.json() as { examId?: string; mode?: string; answers?: Record<string, number>; questionIds?: string[] };
    if (!body.examId || body.mode !== 'practice' || !body.answers || typeof body.answers !== 'object') {
      return NextResponse.json({ error: 'Invalid practice grading request.' }, { status: 400 });
    }
    const ids = Array.isArray(body.questionIds) ? body.questionIds : Object.keys(body.answers);
    if (ids.length !== 1 || body.answers[ids[0]] === undefined || Object.keys(body.answers).some((id) => id !== ids[0])) {
      return NextResponse.json({ error: 'Practice grading accepts one answered question.' }, { status: 400 });
    }
    const id = ids[0];
    const snapshot = await adminDb().collection('questions').doc(id).get();
    const data = snapshot.data() as BankQuestion | undefined;
    if (!snapshot.exists || !data || data.examId !== body.examId) return NextResponse.json({ error: 'Question is not available.' }, { status: 400 });
    const result = scoreAnswers([{ id, ...data }], { [id]: body.answers[id] }, { questionCount: 5, durationMinutes: 5, negativeMarking: 0, weights: {}, correctMarks: 1, unansweredPolicy: 'zero', unansweredPenalty: 0 });
    if (!result.results[0].correct) {
      await adminDb().collection('users').doc(user.uid).collection('mistakes').doc(id).set({
        questionId: id, examId: body.examId, subjectId: data.subjectId, prompt: data.prompt,
        options: data.options, answerIndex: data.answerIndex, explanation: data.explanation || '',
        source: 'question-bank', updatedAt: FieldValue.serverTimestamp(),
      }, { merge: true });
    }
    return NextResponse.json({ correct: result.correct, wrong: result.wrong, results: result.results });
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    const unauthenticated = message === 'UNAUTHENTICATED';
    return NextResponse.json({ error: unauthenticated ? 'Your session expired. Please sign in again.' : 'Your answer could not be checked.' }, { status: unauthenticated ? 401 : 500 });
  }
}
