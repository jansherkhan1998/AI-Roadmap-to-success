import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireUser } from '@/lib/firebase-admin';
import { callGroq, checkRateLimit, parseJsonContent, PublicError } from '@/lib/ai';
import { mcqResponseSchema, roadmapPlanSchema } from '@/lib/ai-schemas';

export const runtime = 'nodejs';

const bodySchema = z.object({
  task: z.enum(['roadmap', 'mcq', 'study-pack']),
  prompt: z.string().trim().min(1).max(12000),
});

export async function POST(req: NextRequest) {
  try {
    const user = await requireUser(req.headers.get('authorization'));
    checkRateLimit(`ai:${user.uid}`);
    const parsed = bodySchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: 'Invalid AI request.' }, { status: 400 });

    const { task, prompt } = parsed.data;

    if (task === 'mcq') {
      const content = await callGroq({ prompt: `${prompt}\nReturn JSON matching {\"questions\":[{\"subjectId\":string,\"prompt\":string,\"options\":[four strings],\"answerIndex\":0-3,\"explanation\":string}]}.`, json: true });
      const result = mcqResponseSchema.safeParse(parseJsonContent(content));
      if (!result.success) return NextResponse.json({ error: 'AI returned invalid practice questions. Please try again.' }, { status: 502 });
      return NextResponse.json({ data: result.data });
    }

    if (task === 'roadmap') {
      const content = await callGroq({ prompt: `${prompt}\nReturn JSON: {\"title\":string,\"summary\":string,\"stages\":[exactly five objects with title, objectives:string[], weeklySchedule:string, milestones:string[]]}.`, json: true, maxTokens: 4500 });
      const result = roadmapPlanSchema.safeParse(parseJsonContent(content));
      if (!result.success) return NextResponse.json({ error: 'AI returned an incomplete roadmap. Please try again.' }, { status: 502 });
      return NextResponse.json({ data: result.data });
    }

    const content = await callGroq({ prompt, maxTokens: 2200 });
    if (content.length < 80) return NextResponse.json({ error: 'The AI returned incomplete study notes. Please try again.' }, { status: 502 });
    return NextResponse.json({ content });
  } catch (error) {
    if (error instanceof PublicError) return NextResponse.json({ error: error.message }, { status: error.status });
    const message = error instanceof Error ? error.message : '';
    const unauthenticated = message === 'UNAUTHENTICATED' || message.includes('Firebase ID token') || message.includes('token');
    return NextResponse.json({ error: unauthenticated ? 'Your session expired. Please sign in again.' : 'The AI request could not be completed.' }, { status: unauthenticated ? 401 : 500 });
  }
}
