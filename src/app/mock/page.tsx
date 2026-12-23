'use client';
import { useCallback, useEffect, useState } from 'react';
import { getDoc, doc } from 'firebase/firestore';
import { useAuth } from '@/components/AuthProvider';
import { auth, db } from '@/lib/firebase';
import { getExamCatalog, type Exam } from '@/lib/catalog';

type Question = { id: string; examId: string; subjectId: string; subjectName?: string; prompt: string; options: string[]; answerIndex?: number; explanation?: string; selected?: number | null; correct?: boolean };
type GradingResult = { correct: number; wrong: number; blank: number; score: number; accuracy: number; results: (Question & { answerIndex: number; selected: number | null; correct: boolean })[] };

export default function Mock() {
  const { user } = useAuth();
  const [examId, setExamId] = useState('tesco-etea');
  const [count, setCount] = useState(100);
  const [minutes, setMinutes] = useState(120);
  const [negative, setNegative] = useState(0);
  const [weights, setWeights] = useState<Record<string, number>>({ 'electrical-electronics': 70, 'information-technology': 10, 'pakistan-studies': 5, 'general-knowledge': 5, 'islamic-studies': 5, 'current-affairs': 5 });
  const [questions, setQuestions] = useState<Question[]>([]);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [seconds, setSeconds] = useState(0);
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [exams, setExams] = useState<Exam[]>([]);
  const [result, setResult] = useState<GradingResult | null>(null);
  const [error, setError] = useState('');
  useEffect(() => { void getExamCatalog().then(setExams); }, []);
  useEffect(() => {
    if (!user) return;
    void getDoc(doc(db, 'users', user.uid)).then((snapshot) => {
      if (snapshot.exists() && snapshot.data().activeExamId) {
        const activeId = snapshot.data().activeExamId; setExamId(activeId);
        if (activeId !== 'tesco-etea') { setCount(30); setMinutes(40); setNegative(0); setWeights({}); }
      }
    }).catch(() => setError('Could not load your saved exam preference.'));
  }, [user]);
  const exam = exams.find((item) => item.id === examId);
  const tesco = examId === 'tesco-etea';
  useEffect(() => {
    if (!questions.length || submitted) return;
    const timer = window.setInterval(() => setSeconds((current) => Math.max(0, current - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [questions.length, submitted]);
  const submit = useCallback(async () => {
    if (!auth.currentUser || submitted || submitting || !questions.length) return;
    setSubmitting(true); setError('');
    try {
      const token = await auth.currentUser.getIdToken();
      const response = await fetch('/api/questions', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
        body: JSON.stringify({ examId, mode: 'mock', questionIds: questions.map((item) => item.id), answers, negativeMarking: negative,
          patternSnapshot: { questionCount: count, durationMinutes: minutes, negativeMarking: negative, weights } }) });
      const data = await response.json() as GradingResult & { error?: string };
      if (!response.ok) throw new Error(data.error || 'Your exam could not be submitted.');
      setResult(data); setQuestions(data.results); setSubmitted(true);
    } catch (caught) { setError(caught instanceof Error ? caught.message : 'Your exam could not be submitted.'); }
    finally { setSubmitting(false); }
  }, [submitted, submitting, questions, examId, answers, negative, count, minutes, weights]);
  useEffect(() => {
    if (questions.length && seconds === 0 && !submitted && !submitting) void submit();
  }, [seconds, questions.length, submitted, submitting, submit]);
  async function start() {
    setError('');
    if (!auth.currentUser) { setError('Please sign in again.'); return; }
    if (!Number.isInteger(count) || count < 5 || count > 200 || !Number.isInteger(minutes) || minutes < 5 || minutes > 240) {
      setError('Choose 5–200 questions and a duration of 5–240 minutes.'); return;
    }
    const configuredTotal = Object.values(weights).reduce((total, value) => total + value, 0);
    if (!tesco && configuredTotal !== 0 && configuredTotal !== 100) { setError('Subject weights must total exactly 100%, or all be zero for a mixed pool.'); return; }
    setSubmitting(true);
    try {
      const token = await auth.currentUser.getIdToken();
      const response = await fetch('/api/questions?'+new URLSearchParams({ examId, count: '200' }), { headers: { Authorization: 'Bearer ' + token } });
      const data = await response.json() as { questions?: Question[]; error?: string };
      if (!response.ok) throw new Error(data.error || 'Could not load the question bank.');
      const pool = data.questions || [];
      if (!pool.length) throw new Error('No saved MCQs are available for this exam yet. Add verified questions to the question bank before starting a mock exam.');
      let selected: Question[] = [];
      const total = Object.values(weights).reduce((sum, value) => sum + value, 0);
      if (total === 100 && Object.keys(weights).length) {
        for (const [subjectId, weight] of Object.entries(weights)) {
          const group = pool.filter((question) => question.subjectId === subjectId).sort(() => Math.random() - 0.5);
          selected.push(...group.slice(0, Math.round(count * weight / 100)));
        }
      } else selected = [...pool].sort(() => Math.random() - 0.5).slice(0, count);
      selected = selected.sort(() => Math.random() - 0.5).slice(0, count);
      if (!selected.length) throw new Error('There are no questions matching this exam pattern.');
      setQuestions(selected); setAnswers({}); setSeconds(minutes * 60); setSubmitted(false); setResult(null);
    } catch (caught) { setError(caught instanceof Error ? caught.message : 'Could not start the exam.'); }
    finally { setSubmitting(false); }
  }
  function changeExam(id: string) {
    setExamId(id);
    if (id === 'tesco-etea') { setCount(100); setMinutes(120); setNegative(0); setWeights({ 'electrical-electronics': 70, 'information-technology': 10, 'pakistan-studies': 5, 'general-knowledge': 5, 'islamic-studies': 5, 'current-affairs': 5 }); }
    else { setCount(30); setMinutes(40); setNegative(0); setWeights({}); }
  }
  return <main className="mx-auto max-w-4xl space-y-5 px-4 py-8"><p className="text-sm font-bold text-brand">MOCK EXAM SIMULATOR</p><h1 className="text-3xl font-bold">Timed examination</h1>
    {!questions.length ? <section className="card space-y-4"><div><label className="label">Exam</label><select className="input" value={examId} onChange={(event) => changeExam(event.target.value)}>{exams.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></div>
      <div className="grid gap-3 sm:grid-cols-3"><div><label className="label">Question count</label><input className="input" type="number" min="5" max="200" value={count} onChange={(event) => setCount(Number(event.target.value))} /></div><div><label className="label">Duration (minutes)</label><input className="input" type="number" min="5" max="240" value={minutes} onChange={(event) => setMinutes(Number(event.target.value))} /></div><div><label className="label">Penalty per wrong answer</label><input className="input" type="number" min="0" max="2" step="0.25" value={negative} onChange={(event) => setNegative(Number(event.target.value))} /></div></div>
      <div className="rounded-xl bg-slate-50 p-4 text-sm dark:bg-slate-800"><b>Subject weights</b>{tesco ? <p className="mt-2">Electrical/Electronics 70% · IT 10% · Pakistan Studies 5% · General Knowledge 5% · Islamic Studies 5% · Current Affairs 5%</p> : <><p className="mt-2 text-slate-500">This exam has no default weighting. Set subject percentages to total 100%, or leave all at zero for a mixed pool.</p>{(exam?.subjects || []).map((subject) => <label key={subject.id} className="mt-2 flex items-center justify-between gap-3">{subject.name}<input className="input max-w-24" type="number" min="0" max="100" value={weights[subject.id] || 0} onChange={(event) => setWeights((current) => ({ ...current, [subject.id]: Number(event.target.value) }))} /></label>)}</>}</div>
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}<button className="btn w-full" disabled={submitting} onClick={() => void start()}>{submitting ? 'Preparing exam…' : 'Start mock test'}</button>
    </section> : <><div className="card flex justify-between"><b>{exam?.name}</b><b className="font-mono text-brand">{submitted ? 'Submitted' : Math.floor(seconds / 60)+':'+String(seconds % 60).padStart(2,'0')}</b></div>
      {questions.map((question, questionIndex) => <article className="card" key={question.id}><p className="text-xs font-bold text-brand">QUESTION {questionIndex+1} · {question.subjectName || question.subjectId}</p><h2 className="my-4 font-semibold">{question.prompt}</h2><div className="grid gap-2 sm:grid-cols-2">{question.options.map((option, optionIndex) => <button disabled={submitted || submitting} key={optionIndex} onClick={() => setAnswers((current) => ({ ...current, [question.id]: optionIndex }))} className={'rounded-xl border p-3 text-left text-sm '+(answers[question.id]===optionIndex?'border-brand bg-brand/5':'border-slate-200 dark:border-slate-700')}>{String.fromCharCode(65+optionIndex)}. {option}</button>)}</div>{submitted && <p className="mt-3 text-sm"><b>{question.selected === null ? 'Not answered' : question.correct ? 'Correct' : 'Incorrect'}</b> · Correct answer: {typeof question.answerIndex === 'number' ? question.options[question.answerIndex] : 'Unavailable'}. {question.explanation}</p>}</article>)}
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      {!submitted ? <button className="btn w-full" disabled={submitting} onClick={() => void submit()}>{submitting ? 'Submitting…' : 'Submit exam'}</button> : <section className="card"><h2 className="text-xl font-bold">Your score: {result?.score ?? 0}</h2><p className="mt-2 text-sm text-slate-500">Correct {result?.correct ?? 0} · Wrong {result?.wrong ?? 0} · Blank {result?.blank ?? 0} · Accuracy {result?.accuracy ?? 0}%</p><button className="btn mt-4" onClick={() => { setQuestions([]); setAnswers({}); setResult(null); setError(''); }}>Finish</button></section>}
    </>}
  </main>;
}