'use client';

import { useCallback, useEffect, useState } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import { useAuth } from '@/components/AuthProvider';
import { auth, db } from '@/lib/firebase';
import { getExamCatalog, type Exam } from '@/lib/catalog';
import ExamSelector from '@/components/ExamSelector';
import { provenanceLabel, type PatternInput, type PatternSnapshot } from '@/lib/exam-pattern';

type Question = { id: string; examId: string; subjectId: string; subjectName?: string; prompt: string; options: string[]; answerIndex?: number; explanation?: string; selected?: number | null; correct?: boolean };
type GradingResult = { correct: number; wrong: number; blank: number; score: number; accuracy: number; results: Array<Question & { answerIndex: number; selected: number | null; correct: boolean }> };
type Session = { sessionId: string; examId: string; status: string; endsAtMs: number; patternSnapshot: PatternSnapshot };
type Proposal = {
  id: string; examName: string; cycle: string; questionCount: number; durationMinutes: number; negativeMarking: number;
  weights: Record<string, number>; sources: Array<{ title: string; url: string; officialDomain: boolean }>;
  confidence: number; officialSourceVerified: boolean; sourceNotes?: string;
};

const STORAGE_KEY = 'active-mock-session-id';

export default function Mock() {
  const { user } = useAuth();
  const [examId, setExamId] = useState('tesco-etea');
  const [exams, setExams] = useState<Exam[]>([]);
  const [count, setCount] = useState(100);
  const [minutes, setMinutes] = useState(120);
  const [negative, setNegative] = useState(0);
  const [weights, setWeights] = useState<Record<string, number>>({});
  const [questions, setQuestions] = useState<Question[]>([]);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [session, setSession] = useState<Session | null>(null);
  const [seconds, setSeconds] = useState(0);
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<GradingResult | null>(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [proposal, setProposal] = useState<Proposal | null>(null);

  const exam = exams.find((item) => item.id === examId);

  useEffect(() => {
    void getExamCatalog().then((catalog) => {
      setExams(catalog);
      const current = catalog.find((item) => item.id === examId) || catalog[0];
      if (current) applyExamDefaults(current);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!user) return;
    void getDoc(doc(db, 'users', user.uid)).then((snapshot) => {
      const saved = snapshot.data()?.activeExamId;
      const selected = typeof saved === 'string' ? exams.find((item) => item.id === saved) : undefined;
      if (selected && !session) { setExamId(selected.id); applyExamDefaults(selected); }
    }).catch(() => setError('Could not load your saved exam preference.'));
  }, [user, exams, session]);

  useEffect(() => {
    const savedId = localStorage.getItem(STORAGE_KEY);
    if (!savedId || !auth.currentUser || session) return;
    void (async () => {
      try {
        const token = await auth.currentUser!.getIdToken();
        const response = await fetch(`/api/mock?sessionId=${encodeURIComponent(savedId)}`, { headers: { Authorization: `Bearer ${token}` } });
        const data = await response.json();
        if (!response.ok || !data.session) { localStorage.removeItem(STORAGE_KEY); return; }
        setSession(data.session);
        setExamId(data.session.examId);
        setQuestions(data.questions || []);
        if (data.session.status === 'submitted' && data.result) {
          setResult(data.result); setQuestions(data.result.results || []); setSubmitted(true);
        }
      } catch { localStorage.removeItem(STORAGE_KEY); }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  function applyExamDefaults(selected: Exam) {
    const pattern = selected.defaultPattern;
    setCount(pattern?.questionCount || 30);
    setMinutes(pattern?.durationMinutes || 40);
    setNegative(pattern?.negativeMarking || 0);
    setWeights(pattern ? { ...pattern.weights } : {});
    setProposal(null); setMessage(''); setError('');
  }

  function changeExam(id: string) {
    setExamId(id);
    const selected = exams.find((item) => item.id === id);
    if (selected) applyExamDefaults(selected);
  }

  useEffect(() => {
    if (!session || submitted) return;
    const update = () => setSeconds(Math.max(0, Math.ceil((session.endsAtMs - Date.now()) / 1000)));
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, [session, submitted]);

  const submit = useCallback(async (isExpiry = false) => {
    if (!auth.currentUser || !session || submitted || submitting) return;
    setSubmitting(true); setError('');
    try {
      const token = await auth.currentUser.getIdToken();
      const response = await fetch('/api/mock', {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ action: 'submit', sessionId: session.sessionId, answers }),
      });
      const data = await response.json() as { result?: GradingResult; error?: string };
      if (!response.ok || !data.result) throw new Error(data.error || 'Your exam could not be submitted.');
      setResult(data.result); setQuestions(data.result.results); setSubmitted(true);
      localStorage.removeItem(STORAGE_KEY);
      if (isExpiry) setMessage('Time expired; your exam was submitted automatically.');
    } catch (caught) { setError(caught instanceof Error ? caught.message : 'Your exam could not be submitted. Retry submission.'); }
    finally { setSubmitting(false); }
  }, [session, submitted, submitting, answers]);

  useEffect(() => {
    if (session && seconds === 0 && !submitted && !submitting) void submit(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seconds === 0, session?.sessionId]);

  async function saveConfiguration() {
    const token = await auth.currentUser!.getIdToken();
    const config: PatternInput = {
      questionCount: count, durationMinutes: minutes, negativeMarking: negative, weights,
      correctMarks: 1, unansweredPolicy: 'zero', unansweredPenalty: 0,
    };
    const response = await fetch('/api/patterns', {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ action: 'custom', examId, config }),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Configuration could not be saved.');
    return data.active as PatternSnapshot;
  }

  async function start() {
    if (!auth.currentUser) { setError('Please sign in again.'); return; }
    setBusy(true); setError(''); setMessage('');
    try {
      const active = await saveConfiguration();
      setMessage(`Using configuration version ${active.version} (${active.provenance}).`);
      const token = await auth.currentUser.getIdToken();
      const response = await fetch('/api/mock', {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ action: 'start', examId }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Mock exam could not be started.');
      setSession(data.session); setQuestions(data.questions); setAnswers({}); setResult(null); setSubmitted(false);
      localStorage.setItem(STORAGE_KEY, data.session.sessionId);
    } catch (caught) { setError(caught instanceof Error ? caught.message : 'Mock exam could not be started.'); }
    finally { setBusy(false); }
  }

  async function discover() {
    if (!auth.currentUser) return;
    setBusy(true); setError(''); setProposal(null);
    try {
      const token = await auth.currentUser.getIdToken();
      const response = await fetch('/api/patterns/discover', {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ examId }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Pattern discovery failed.');
      setProposal(data.proposal);
    } catch (caught) { setError(caught instanceof Error ? caught.message : 'Pattern discovery failed.'); }
    finally { setBusy(false); }
  }

  async function decide(decision: 'correct' | 'incorrect') {
    if (!proposal || !auth.currentUser) return;
    setBusy(true); setError('');
    try {
      const token = await auth.currentUser.getIdToken();
      const response = await fetch('/api/patterns', {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ action: 'decision', proposalId: proposal.id, decision }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Decision could not be saved.');
      setProposal(null);
      setMessage(decision === 'correct' ? 'Pattern accepted for your future mocks. Its verification label is preserved.' : 'Proposal rejected and not applied. Edit manually below or run a new lookup.');
    } catch (caught) { setError(caught instanceof Error ? caught.message : 'Decision could not be saved.'); }
    finally { setBusy(false); }
  }

  return (
    <main className="mx-auto max-w-4xl space-y-5 px-4 py-8">
      <p className="text-sm font-bold text-brand">MOCK EXAM SIMULATOR</p>
      <h1 className="text-3xl font-bold">Timed examination</h1>

      {!questions.length ? (
        <section className="card space-y-4">
          <ExamSelector exams={exams} value={examId} onChange={changeExam} label="Exam for mock test" id="mock-exam" />
          <div className="grid gap-3 sm:grid-cols-3">
            <div><label className="label" htmlFor="mock-count">Question count</label><input id="mock-count" className="input" type="number" min="5" max="200" value={count} onChange={(event) => setCount(Number(event.target.value))} /></div>
            <div><label className="label" htmlFor="mock-minutes">Duration (minutes)</label><input id="mock-minutes" className="input" type="number" min="5" max="240" value={minutes} onChange={(event) => setMinutes(Number(event.target.value))} /></div>
            <div><label className="label" htmlFor="mock-negative">Penalty per wrong answer</label><input id="mock-negative" className="input" type="number" min="0" max="10" step="0.25" value={negative} onChange={(event) => setNegative(Number(event.target.value))} /></div>
          </div>
          <div className="rounded-xl bg-slate-50 p-4 text-sm dark:bg-slate-800">
            <b>Manual subject weights</b>
            <p className="mt-1 text-slate-500">Weights must total 100%, or all be zero for a mixed pool. Saving does not change the shared exam default.</p>
            {(exam?.subjects || []).map((subject) => (
              <label key={subject.id} className="mt-2 flex items-center justify-between gap-3">{subject.name}<input className="input max-w-24" type="number" min="0" max="100" value={weights[subject.id] || 0} onChange={(event) => setWeights((current) => ({ ...current, [subject.id]: Number(event.target.value) }))} /></label>
            ))}
          </div>

          <div className="rounded-2xl border border-indigo-200 bg-indigo-50/60 p-4 dark:border-indigo-900 dark:bg-indigo-950/20">
            <h2 className="font-bold">AI-assisted latest-pattern lookup</h2>
            <p className="mt-1 text-xs leading-5 text-slate-600 dark:text-slate-300">Searches sources on the server and extracts a proposal with Groq. Nothing is applied until you choose Correct. Manual configuration above always works.</p>
            <button type="button" className="btn btn-secondary mt-3" disabled={busy} onClick={() => void discover()}>{busy ? 'Working…' : 'Find latest pattern'}</button>
          </div>

          {proposal && (
            <div className="space-y-3 rounded-2xl border border-amber-300 bg-amber-50/60 p-4 dark:border-amber-800 dark:bg-amber-950/20">
              <p className="text-xs font-bold uppercase tracking-wide text-amber-700">AI-extracted proposal · pending confirmation</p>
              <h3 className="font-bold">{proposal.examName} — {proposal.cycle}</h3>
              <p className="text-sm">{proposal.questionCount} questions · {proposal.durationMinutes} minutes · negative {proposal.negativeMarking} · confidence {Math.round(proposal.confidence * 100)}%</p>
              <p className="text-xs">Source verification status: <b>{proposal.officialSourceVerified ? 'Official domain present; content still needs review' : 'Unverified sources'}</b>. Confirming never changes this label to an unsupported official claim.</p>
              <div className="space-y-1 text-xs">
                {proposal.sources.map((source) => <a key={source.url} href={source.url} target="_blank" rel="noreferrer" className="block break-all text-brand underline">{source.title} {source.officialDomain ? '(official domain)' : ''}</a>)}
              </div>
              <p className="font-semibold">Is this pattern correct?</p>
              <div className="flex flex-wrap gap-2"><button type="button" className="btn" disabled={busy} onClick={() => void decide('correct')}>Correct</button><button type="button" className="btn btn-secondary" disabled={busy} onClick={() => void decide('incorrect')}>Incorrect</button></div>
            </div>
          )}

          {message && <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">{message}</p>}
          {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
          <button className="btn w-full" disabled={busy} onClick={() => void start()}>{busy ? 'Preparing exam…' : 'Save configuration and start mock'}</button>
        </section>
      ) : (
        <>
          <div className="card flex items-center justify-between gap-3">
            <div><b>{exam?.name}</b>{session?.patternSnapshot && <p className="text-xs text-slate-500">Version {session.patternSnapshot.version} · {provenanceLabel(session.patternSnapshot.provenance)}</p>}</div>
            <b className="font-mono text-brand">{submitted ? 'Submitted' : `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`}</b>
          </div>
          {questions.map((question, questionIndex) => (
            <article className="card" key={question.id}>
              <p className="text-xs font-bold text-brand">QUESTION {questionIndex + 1} · {question.subjectName || question.subjectId}</p>
              <h2 className="my-4 font-semibold">{question.prompt}</h2>
              <div className="grid gap-2 sm:grid-cols-2">
                {question.options.map((option, optionIndex) => (
                  <button type="button" aria-pressed={answers[question.id] === optionIndex} disabled={submitted || submitting} key={optionIndex} onClick={() => setAnswers((current) => ({ ...current, [question.id]: optionIndex }))} className={`rounded-xl border p-3 text-left text-sm ${answers[question.id] === optionIndex ? 'border-brand bg-brand/5' : 'border-slate-200 dark:border-slate-700'}`}>{String.fromCharCode(65 + optionIndex)}. {option}</button>
                ))}
              </div>
              {submitted && <p className="mt-3 text-sm"><b>{question.selected === null ? 'Not answered' : question.correct ? 'Correct' : 'Incorrect'}</b> · Correct answer: {typeof question.answerIndex === 'number' ? question.options[question.answerIndex] : 'Unavailable'}. {question.explanation}</p>}
            </article>
          ))}
          {message && <p role="status" className="text-sm text-emerald-700">{message}</p>}
          {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
          {!submitted ? (
            <button type="button" className="btn w-full" disabled={submitting} onClick={() => void submit(false)}>{submitting ? 'Submitting…' : seconds === 0 && session ? 'Retry submission' : 'Submit exam'}</button>
          ) : (
            <section className="card">
              <h2 className="text-xl font-bold">Your score: {result?.score ?? 0}</h2>
              <p className="mt-2 text-sm text-slate-500">Correct {result?.correct ?? 0} · Wrong {result?.wrong ?? 0} · Blank {result?.blank ?? 0} · Accuracy {result?.accuracy ?? 0}%</p>
              <button type="button" className="btn mt-4" onClick={() => { setQuestions([]); setAnswers({}); setResult(null); setSession(null); setError(''); setMessage(''); localStorage.removeItem(STORAGE_KEY); }}>Finish</button>
            </section>
          )}
        </>
      )}
    </main>
  );
}
