'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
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
  id: string; examName: string; cycle: string | null; effectiveDate: string | null;
  questionCount: number | null; durationMinutes: number | null; correctMarks: number | null;
  negativeMarking: number | null; unansweredPolicy: 'zero' | 'penalty' | null; unansweredPenalty: number | null;
  weights: Record<string, number>; sources: Array<{ title: string; url: string; officialDomain: boolean; publishedDate?: string | null }>;
  confidence: number; officialSourceVerified: boolean; hasOfficialSource: boolean; sourceNotes?: string;
  retrievedAtIso: string; complete: boolean;
};

const STORAGE_KEY = 'active-mock-session-id';

export default function Mock() {
  const { user } = useAuth();
  const [examId, setExamId] = useState('tesco-etea');
  const [exams, setExams] = useState<Exam[]>([]);
  const [count, setCount] = useState(100);
  const [minutes, setMinutes] = useState(120);
  const [negative, setNegative] = useState(0);
  const [correctMarks, setCorrectMarks] = useState(1);
  const [unansweredPolicy, setUnansweredPolicy] = useState<'zero' | 'penalty'>('zero');
  const [unansweredPenalty, setUnansweredPenalty] = useState(0);
  const [weights, setWeights] = useState<Record<string, number>>({});
  const [acceptedPattern, setAcceptedPattern] = useState<PatternSnapshot | null>(null);
  const answerRevision = useRef(0);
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
    setNegative(pattern?.negativeMarking ?? 0);
    setCorrectMarks(pattern?.correctMarks ?? 1);
    setUnansweredPolicy(pattern?.unansweredPolicy ?? 'zero');
    setUnansweredPenalty(pattern?.unansweredPenalty ?? 0);
    setWeights(pattern ? { ...pattern.weights } : {});
    setAcceptedPattern(null);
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
      const data = await response.json() as { result?: GradingResult; error?: string; expired?: boolean };
      if (!response.ok || !data.result) throw new Error(data.error || 'Your exam could not be submitted.');
      setResult(data.result); setQuestions(data.result.results); setSubmitted(true);
      localStorage.removeItem(STORAGE_KEY);
      if (isExpiry || data.expired) setMessage('Time expired; your previously saved answers were submitted automatically.');
    } catch (caught) { setError(caught instanceof Error ? caught.message : 'Your exam could not be submitted. Retry submission.'); }
    finally { setSubmitting(false); }
  }, [session, submitted, submitting, answers]);

  useEffect(() => {
    // Do not treat the initial zero state as expiry while the timer is initializing.
    // The server's end timestamp is authoritative.
    if (session && Date.now() >= session.endsAtMs && !submitted && !submitting) void submit(true);
  }, [seconds, session, submitted, submitting, submit]);

  async function saveConfiguration() {
    const token = await auth.currentUser!.getIdToken();
    const config: PatternInput = {
      questionCount: count, durationMinutes: minutes, negativeMarking: negative, weights,
      correctMarks, unansweredPolicy, unansweredPenalty,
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
      const active = acceptedPattern || await saveConfiguration();
      setMessage(`Using configuration version ${active.version} (${provenanceLabel(active.provenance)}).`);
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
      if (decision === 'correct' && data.active) {
        const active = data.active as PatternSnapshot;
        setAcceptedPattern(active);
        setCount(active.questionCount); setMinutes(active.durationMinutes); setNegative(active.negativeMarking);
        setCorrectMarks(active.correctMarks); setUnansweredPolicy(active.unansweredPolicy); setUnansweredPenalty(active.unansweredPenalty);
        setWeights({ ...active.weights });
      }
      setProposal(null);
      setMessage(decision === 'correct' ? 'Pattern accepted and loaded into the mock settings. It will be used without overwriting it with old values.' : 'Proposal rejected and not applied. Edit manually below or run a new lookup.');
    } catch (caught) { setError(caught instanceof Error ? caught.message : 'Decision could not be saved.'); }
    finally { setBusy(false); }
  }

  async function persistAnswers(nextAnswers: Record<string, number>) {
    if (!auth.currentUser || !session || submitted) return;
    try {
      const token = await auth.currentUser.getIdToken();
      const response = await fetch('/api/mock', {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ action: 'save', sessionId: session.sessionId, answers: nextAnswers, revision: (answerRevision.current = Math.max(Date.now(), answerRevision.current + 1)) }),
      });
      if (response.status === 409) { void submit(true); return; }
      if (!response.ok) throw new Error('Your latest answer could not be saved. Check your connection.');
    } catch (caught) { setError(caught instanceof Error ? caught.message : 'Your answer could not be saved.'); }
  }

  return (
    <main className="mx-auto max-w-4xl space-y-5 px-4 py-8">
      <p className="text-sm font-bold text-brand">MOCK EXAM SIMULATOR</p>
      <h1 className="text-3xl font-bold">Timed examination</h1>

      {!questions.length ? (
        <section className="card space-y-4">
          <ExamSelector exams={exams} value={examId} onChange={changeExam} label="Exam for mock test" id="mock-exam" />
          <div className="grid gap-3 sm:grid-cols-3">
            <div><label className="label" htmlFor="mock-count">Question count</label><input id="mock-count" className="input" type="number" min="5" max="200" value={count} onChange={(event) => { setAcceptedPattern(null); setCount(Number(event.target.value)); }} /></div>
            <div><label className="label" htmlFor="mock-minutes">Duration (minutes)</label><input id="mock-minutes" className="input" type="number" min="5" max="240" value={minutes} onChange={(event) => { setAcceptedPattern(null); setMinutes(Number(event.target.value)); }} /></div>
            <div><label className="label" htmlFor="mock-negative">Penalty per wrong answer</label><input id="mock-negative" className="input" type="number" min="0" max="10" step="0.25" value={negative} onChange={(event) => { setAcceptedPattern(null); setNegative(Number(event.target.value)); }} /></div>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div><label className="label" htmlFor="mock-correct-marks">Marks per correct answer</label><input id="mock-correct-marks" className="input" type="number" min="0.25" max="10" step="0.25" value={correctMarks} onChange={(event) => { setAcceptedPattern(null); setCorrectMarks(Number(event.target.value)); }} /></div>
            <div><label className="label" htmlFor="mock-unanswered-policy">Unanswered questions</label><select id="mock-unanswered-policy" className="input" value={unansweredPolicy} onChange={(event) => { setAcceptedPattern(null); setUnansweredPolicy(event.target.value as 'zero' | 'penalty'); }}><option value="zero">No penalty</option><option value="penalty">Apply penalty</option></select></div>
            <div><label className="label" htmlFor="mock-unanswered-penalty">Unanswered penalty</label><input id="mock-unanswered-penalty" className="input" type="number" min="0" max="10" step="0.25" value={unansweredPenalty} disabled={unansweredPolicy === 'zero'} onChange={(event) => { setAcceptedPattern(null); setUnansweredPenalty(Number(event.target.value)); }} /></div>
          </div>
          <div className="rounded-xl bg-slate-50 p-4 text-sm dark:bg-slate-800">
            <b>Manual subject weights</b>
            <p className="mt-1 text-slate-500">Weights must total 100%, or all be zero for a mixed pool. Saving does not change the shared exam default.</p>
            {(exam?.subjects || []).map((subject) => (
              <label key={subject.id} className="mt-2 flex items-center justify-between gap-3">{subject.name}<input className="input max-w-24" type="number" min="0" max="100" value={weights[subject.id] || 0} onChange={(event) => { setAcceptedPattern(null); setWeights((current) => ({ ...current, [subject.id]: Number(event.target.value) })); }} /></label>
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
              <h3 className="font-bold">{proposal.examName} — {proposal.cycle || 'Cycle not stated in sources'}</h3>
              <p className="text-sm">Effective date: {proposal.effectiveDate || 'Not stated'} · Retrieved: {new Date(proposal.retrievedAtIso).toLocaleString()}</p>
              <p className="text-sm">Questions: {proposal.questionCount ?? 'Not available'} · Duration: {proposal.durationMinutes ?? 'Not available'} minutes</p>
              <p className="text-sm">Marks per correct: {proposal.correctMarks ?? 'Not available'} · Negative marking: {proposal.negativeMarking ?? 'Not available'}</p>
              <p className="text-sm">Unanswered policy: {proposal.unansweredPolicy ?? 'Not available'} · Penalty: {proposal.unansweredPenalty ?? 'Not available'}</p>
              <div className="text-sm"><b>Section distribution</b>{Object.keys(proposal.weights).length ? Object.entries(proposal.weights).map(([id, weight]) => <p key={id}>{exam?.subjects.find((subject) => subject.id === id)?.name || id}: {weight}%</p>) : <p>Not stated in retrieved sources.</p>}</div>
              <p className="text-xs">Evidence status: <b>{proposal.hasOfficialSource ? 'An official-domain source was found; facts still require independent verification.' : 'No official-domain source found.'}</b> Learner confirmation will never mark it officially verified.</p>
              <p className="text-xs">Completeness: <b>{proposal.complete ? 'All required configuration fields found' : 'Incomplete — missing facts must be entered manually'}</b></p>
              {proposal.sourceNotes && <p className="text-xs">Source notes: {proposal.sourceNotes}</p>}
              <div className="space-y-1 text-xs">
                {proposal.sources.map((source) => <a key={source.url} href={source.url} target="_blank" rel="noreferrer" className="block break-all text-brand underline">{source.title} {source.officialDomain ? '(official domain)' : ''}</a>)}
              </div>
              <p className="font-semibold">Is this pattern correct?</p>
              <div className="flex flex-wrap gap-2"><button type="button" className="btn" disabled={busy || !proposal.complete} onClick={() => void decide('correct')}>Correct</button><button type="button" className="btn btn-secondary" disabled={busy} onClick={() => void decide('incorrect')}>Incorrect</button></div>
              {!proposal.complete && <p className="text-xs text-amber-800">This proposal cannot be accepted yet. Enter missing values in the manual configuration fields above, then start a customized mock.</p>}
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
                  <button type="button" aria-pressed={answers[question.id] === optionIndex} disabled={submitted || submitting} key={optionIndex} onClick={() => { const next = { ...answers, [question.id]: optionIndex }; setAnswers(next); void persistAnswers(next); }} className={`rounded-xl border p-3 text-left text-sm ${answers[question.id] === optionIndex ? 'border-brand bg-brand/5' : 'border-slate-200 dark:border-slate-700'}`}>{String.fromCharCode(65 + optionIndex)}. {option}</button>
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
