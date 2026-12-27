import { NextRequest, NextResponse } from 'next/server';
import { FieldValue } from 'firebase-admin/firestore';
import { z } from 'zod';
import { requireUser, adminDb } from '@/lib/firebase-admin';
import { callGroq, checkRateLimit, parseJsonContent, PublicError } from '@/lib/ai';
import { patternProposalContentSchema } from '@/lib/ai-schemas';
import { parsePatternInput } from '@/lib/exam-pattern';

export const runtime = 'nodejs';

const OFFICIAL_DOMAINS: Record<string, string[]> = {
  'nust-net': ['nust.edu.pk'],
  fast: ['nu.edu.pk'],
  giki: ['giki.edu.pk'],
  pieas: ['pieas.edu.pk'],
  'nts-nat': ['nts.org.pk'],
  mdcat: ['pmdc.pk', 'health.punjab.gov.pk'],
  nums: ['nums.edu.pk'],
  'kmu-cat': ['kmu.edu.pk'],
  'etea-engineering': ['etea.edu.pk'],
  ecat: ['ecat.edu.pk', 'uet.edu.pk'],
  'tesco-etea': ['etea.edu.pk', 'teso.com.pk', 'pesco.com.pk'],
  kppsc: ['kppsc.gov.pk'],
};

const requestSchema = z.object({ examId: z.string().min(1).max(100), cycle: z.string().trim().max(80).optional() });

function officialFor(examId: string, url: string) {
  try {
    const host = new URL(url).hostname.toLowerCase();
    return (OFFICIAL_DOMAINS[examId] || []).some((domain) => host === domain || host.endsWith(`.${domain}`));
  } catch { return false; }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser(request.headers.get('authorization'));
    checkRateLimit(`pattern-discovery:${user.uid}`, 5, 60_000);
    const parsed = requestSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: 'Invalid discovery request.' }, { status: 400 });
    const { examId } = parsed.data;
    const knownNames: Record<string, string> = { 'tesco-etea': 'TESCO Paid Internship (ETEA)', 'nust-net': 'NUST NET', fast: 'FAST-NUCES Admission Test', giki: 'GIKI Admission Test', pieas: 'PIEAS Admission Test', 'nts-nat': 'NTS NAT', mdcat: 'MDCAT', nums: 'NUMS', 'kmu-cat': 'KMU-CAT', 'etea-engineering': 'ETEA Engineering (KPK)', ecat: 'ECAT/UET Admission Test', kppsc: 'KPPSC Recruitment Examinations' };
    const fallback = knownNames[examId] ? { name: knownNames[examId], subjects: [] } : null;
    const examSnapshot = await adminDb().collection('exams').doc(examId).get();
    const examData = examSnapshot.exists ? examSnapshot.data() : fallback;
    if (!examData) return NextResponse.json({ error: 'Select a valid exam first.' }, { status: 400 });

    const apiKey = process.env.TAVILY_API_KEY;
    if (!apiKey) return NextResponse.json({ error: 'Pattern search is not configured. You can still create a manual pattern.' }, { status: 503 });

    const query = `${examData.name} ${parsed.data.cycle || 'latest'} official exam test pattern prospectus notification question count duration marks subjects negative marking`;
    let searchResponse: Response;
    try {
      searchResponse = await fetch('https://api.tavily.com/search', {
        method: 'POST',
        signal: AbortSignal.timeout(20_000),
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ api_key: apiKey, query, search_depth: 'advanced', max_results: 5, include_answer: false }),
      });
    } catch {
      throw new PublicError('Pattern sources could not be retrieved. Try again or customize manually.', 502);
    }
    if (!searchResponse.ok) throw new PublicError('Pattern sources could not be retrieved. Try again or customize manually.', 502);
    const searchData = await searchResponse.json() as { results?: Array<{ title?: string; url?: string; content?: string; published_date?: string }> };
    const sources = (searchData.results || []).filter((item) => item.url && item.title && item.content).slice(0, 5).map((item) => ({
      title: item.title!, url: item.url!, content: item.content!.slice(0, 3500), publishedDate: item.published_date || null,
      officialDomain: officialFor(examId, item.url!),
    }));
    if (!sources.length) return NextResponse.json({ error: 'No current pattern sources were found. No proposal was created.' }, { status: 404 });

    const prompt = [
      'You are extracting facts, not predicting or recommending an exam pattern.',
      'Use ONLY the supplied source excerpts. Never use model memory, common exam conventions, assumptions, estimates, or guesses.',
      'For every field not explicitly supported by the evidence, return JSON null. Never fill a missing value with a typical or conservative estimate.',
      'Use a cycle or effective date only when explicitly stated. If the source does not state it, return null.',
      'Use subject IDs from the supplied exam subject list for weights. If section distribution is not explicitly stated, return an empty weights object.',
      'A source being on an official domain does not itself prove that the excerpt applies to the requested exam cycle. Explain ambiguity in sourceNotes.',
      'Return exactly the requested JSON schema. Keep confidence low when evidence is incomplete or contradictory.',
      `Exam: ${examData.name}. Requested cycle: ${parsed.data.cycle || 'latest available'}.`,
      `Known subjects: ${JSON.stringify(examData.subjects || [])}`,
      `Evidence: ${JSON.stringify(sources)}`,
    ].join('\n');
    const content = await callGroq({ prompt, json: true, maxTokens: 3000 });
    const extracted = patternProposalContentSchema.parse(parseJsonContent(content));
    const examSubjects: Array<{ id?: string; name?: string }> = Array.isArray(examData.subjects) ? examData.subjects : [];
    const weights: Record<string, number> = {};
    for (const [key, value] of Object.entries(extracted.weights)) {
      const match = examSubjects.find((subject) => subject.id?.toLowerCase() === key.toLowerCase() || subject.name?.toLowerCase() === key.toLowerCase());
      if (!match?.id) throw new PublicError('The AI returned a section that does not match this exam catalogue. No pattern was saved.', 422);
      weights[match.id] = value;
    }

    const complete = extracted.questionCount !== null
      && extracted.durationMinutes !== null
      && extracted.correctMarks !== null
      && extracted.negativeMarking !== null
      && extracted.unansweredPolicy !== null
      && extracted.unansweredPenalty !== null;
    if (complete) {
      try {
        parsePatternInput({
          questionCount: extracted.questionCount,
          durationMinutes: Math.round(extracted.durationMinutes!),
          negativeMarking: extracted.negativeMarking,
          weights,
          correctMarks: extracted.correctMarks,
          unansweredPolicy: extracted.unansweredPolicy,
          unansweredPenalty: extracted.unansweredPenalty,
        });
      } catch {
        throw new PublicError('The extracted values do not form a valid exam configuration. No pattern was saved.', 422);
      }
    }

    const proposalRef = adminDb().collection('patternProposals').doc();
    const retrievedAtIso = new Date().toISOString();
    const record = {
      ...extracted,
      weights,
      id: proposalRef.id,
      examId,
      examName: examData.name,
      ownerUid: user.uid,
      sources: sources.map(({ title, url, officialDomain, publishedDate }) => ({ title, url, officialDomain, publishedDate })),
      retrievedAt: retrievedAtIso,
      retrievedAtIso,
      complete,
      sourceNotes: extracted.sourceNotes,
      status: 'pending',
      verificationStatus: 'provisional',
      provenance: 'ai-extracted-pending-confirmation',
      hasOfficialSource: sources.some((source) => source.officialDomain),
      officialSourceVerified: false,
      reviewStatus: 'pending-review',
      version: 1,
    };
    await proposalRef.set({ ...record, retrievedAt: FieldValue.serverTimestamp() });
    return NextResponse.json({ proposal: record }, { status: 201 });
  } catch (error) {
    if (error instanceof PublicError) return NextResponse.json({ error: error.message }, { status: error.status });
    const message = error instanceof Error ? error.message : '';
    if (message === 'UNAUTHENTICATED') return NextResponse.json({ error: 'Please sign in again.' }, { status: 401 });
    console.error('Pattern discovery failed.', message || 'unknown');
    return NextResponse.json({ error: 'Pattern discovery failed. No pattern was applied; you can retry or customize manually.' }, { status: 500 });
  }
}
