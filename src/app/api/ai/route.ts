import { NextRequest, NextResponse } from 'next/server';
import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

export const runtime = 'nodejs';

function adminAuth() {
  if (!getApps().length) {
    const projectId = process.env.FIREBASE_ADMIN_PROJECT_ID;
    const clientEmail = process.env.FIREBASE_ADMIN_CLIENT_EMAIL;
    const privateKey = process.env.FIREBASE_ADMIN_PRIVATE_KEY?.replace(/\\n/g, '\n');
    if (!projectId || !clientEmail || !privateKey) throw new Error('Firebase Admin credentials are not configured.');
    initializeApp({ credential: cert({ projectId, clientEmail, privateKey }) });
  }
  return getAuth();
}

export async function POST(req: NextRequest) {
  try {
    const token = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
    if (!token) return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    await adminAuth().verifyIdToken(token);
    if (!process.env.GROQ_API_KEY) return NextResponse.json({ error: 'GROQ_API_KEY is not configured.' }, { status: 503 });

    const body: unknown = await req.json();
    if (!body || typeof body !== 'object') return NextResponse.json({ error: 'Invalid AI request.' }, { status: 400 });
    const requestBody = body as { task?: unknown; prompt?: unknown };
    const task = String(requestBody.task || '');
    const prompt = String(requestBody.prompt || '');
    if (!['roadmap', 'mcq', 'study-pack'].includes(task) || !prompt || prompt.length > 12000) {
      return NextResponse.json({ error: 'Invalid AI request.' }, { status: 400 });
    }

    const upstream = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + process.env.GROQ_API_KEY },
      body: JSON.stringify({
        model: 'openai/gpt-oss-120b',
        messages: [
          { role: 'system', content: 'You are a careful competitive-exam preparation assistant. Do not invent official exam patterns. State uncertainty and explain answers clearly.' },
          { role: 'user', content: prompt },
        ],
        temperature: 0.35,
        ...(task === 'mcq' ? { response_format: { type: 'json_object' } } : {}),
      }),
    });
    const data: unknown = await upstream.json();
    const responseData = data as { error?: { message?: string }; choices?: Array<{ message?: { content?: string } }> };
    if (!upstream.ok) return NextResponse.json({ error: responseData.error?.message || 'AI provider request failed.' }, { status: 502 });
    return NextResponse.json({ content: responseData.choices?.[0]?.message?.content || '' });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unexpected server error.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}