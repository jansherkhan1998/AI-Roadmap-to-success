import { NextRequest, NextResponse } from 'next/server';
import { FieldValue } from 'firebase-admin/firestore';
import { z } from 'zod';
import { requireUser, adminDb } from '@/lib/firebase-admin';
import { patternInputSchema } from '@/lib/exam-pattern';
import { getActivePattern, saveUserPattern } from '@/lib/pattern-store';
import { PublicError } from '@/lib/ai';

export const runtime = 'nodejs';

export async function GET(request: NextRequest) {
  try {
    const user = await requireUser(request.headers.get('authorization'));
    const examId = request.nextUrl.searchParams.get('examId');
    if (!examId) return NextResponse.json({ error: 'Select an exam first.' }, { status: 400 });
    const active = await getActivePattern(adminDb(), user.uid, examId);
    return NextResponse.json({ active });
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    return NextResponse.json({ error: message === 'UNAUTHENTICATED' ? 'Please sign in again.' : 'Pattern configuration could not be loaded.' }, { status: message === 'UNAUTHENTICATED' ? 401 : 500 });
  }
}

const bodySchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('custom'), examId: z.string().min(1).max(100), cycle: z.string().max(80).optional(), config: patternInputSchema }),
  z.object({ action: z.literal('decision'), proposalId: z.string().min(1).max(150), decision: z.enum(['correct', 'incorrect']), customConfig: patternInputSchema.optional(), cycle: z.string().max(80).optional() }),
]);

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser(request.headers.get('authorization'));
    const parsed = bodySchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: 'Invalid pattern configuration.' }, { status: 400 });
    const body = parsed.data;
    const db = adminDb();

    if (body.action === 'custom') {
      const exam = await db.collection('exams').doc(body.examId).get();
      if (exam.exists && exam.data()?.active === false) throw new PublicError('This exam is not active.', 400);
      const saved = await saveUserPattern(db, user.uid, body.examId, body.config, {
        cycle: body.cycle, provenance: 'manually-customized', verificationStatus: 'provisional',
      });
      return NextResponse.json({ active: saved });
    }

    const ref = db.collection('patternProposals').doc(body.proposalId);
    const snapshot = await ref.get();
    if (!snapshot.exists || snapshot.data()?.ownerUid !== user.uid) throw new PublicError('Pattern proposal not found.', 404);
    const proposal = snapshot.data()!;
    if (proposal.status !== 'pending') throw new PublicError('This proposal has already been reviewed.', 409);

    if (body.decision === 'incorrect') {
      let active = null;
      if (body.customConfig) {
        active = await saveUserPattern(db, user.uid, proposal.examId, body.customConfig, {
          cycle: body.cycle || proposal.cycle, provenance: 'manually-customized', verificationStatus: 'provisional',
        });
      }
      await ref.update({ status: 'rejected', decision: 'incorrect', decidedAt: FieldValue.serverTimestamp() });
      return NextResponse.json({ saved: true, active });
    }

    if (proposal.complete !== true || proposal.questionCount == null || proposal.durationMinutes == null
      || proposal.correctMarks == null || proposal.negativeMarking == null
      || proposal.unansweredPolicy == null || proposal.unansweredPenalty == null) {
      throw new PublicError('This proposal is incomplete. Fill in every missing scoring and timing field manually before accepting it.', 422);
    }

    const config = patternInputSchema.parse({
      questionCount: proposal.questionCount,
      durationMinutes: proposal.durationMinutes,
      negativeMarking: proposal.negativeMarking,
      weights: proposal.weights,
      correctMarks: proposal.correctMarks,
      unansweredPolicy: proposal.unansweredPolicy,
      unansweredPenalty: proposal.unansweredPenalty || 0,
    });
    // Learner confirmation is not an official review. Only a separate trusted
    // reviewer workflow may ever assign official-source-verified.
    const active = await saveUserPattern(db, user.uid, proposal.examId, config, {
      cycle: proposal.cycle || 'unspecified',
      patternId: `proposal-${body.proposalId}`,
      provenance: 'learner-confirmed-unverified',
      verificationStatus: 'unverified',
    });
    await ref.update({ status: 'accepted', decision: 'correct', decidedAt: FieldValue.serverTimestamp() });
    return NextResponse.json({ saved: true, active });
  } catch (error) {
    if (error instanceof PublicError) return NextResponse.json({ error: error.message }, { status: error.status });
    const message = error instanceof Error ? error.message : '';
    console.error('Pattern configuration failed.', message);
    const unauthenticated = message === 'UNAUTHENTICATED';
    return NextResponse.json({ error: unauthenticated ? 'Please sign in again.' : 'The pattern configuration could not be saved.' }, { status: unauthenticated ? 401 : 500 });
  }
}
