'use client';

import { useEffect, useMemo, useState } from 'react';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { useAuth } from '@/components/AuthProvider';
import { auth, db } from '@/lib/firebase';
import { getExamCatalog, type Exam } from '@/lib/catalog';

type Question = { id: string; examId: string; subjectId: string; subjectName?: string; prompt: string; options: string[]; answerIndex?: number; explanation?: string; generated?: boolean };
type GeneratedQuestion = { subjectId?: string; prompt: string; options: string[]; answerIndex: number; explanation: string };
type Difficulty = 'mixed' | 'easy' | 'medium' | 'hard';

export default function Practice() {
  const { user } = useAuth();
  const [exams, setExams] = useState<Exam[]>([]);
  const [examId, setExamId] = useState('tesco-etea');
  const [subjectId, setSubjectId] = useState('all');
  const [count, setCount] = useState('10');
  const [difficulty, setDifficulty] = useState<Difficulty>('mixed');
  const [questions, setQuestions] = useState<Question[]>([]);
  const [index, setIndex] = useState(0);
  const [choice, setChoice] = useState<number | null>(null);
  const [checked, setChecked] = useState(false);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [correct, setCorrect] = useState(0);
  const [wrong, setWrong] = useState(0);
  const [source, setSource] = useState<'bank' | 'ai' | null>(null);
  const [busy, setBusy] = useState(false);
  const [finished, setFinished] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => { void getExamCatalog().then(setExams); }, []);
  useEffect(() => {
    if (!user) return;
    void getDoc(doc(db, 'users', user.uid)).then((snap) => {
      const saved = snap.exists() ? snap.data().activeExamId : null;
      if (typeof saved === 'string') setExamId(saved);
    }).catch(() => setError('Could not load your saved exam preference.'));
  }, [user]);

  const exam = exams.find((item) => item.id === examId);
  const subjects = exam?.subjects || [];
  const subject = subjects.find((item) => item.id === subjectId);
  const current = questions[index];
  const accuracy = correct + wrong ? Math.round(correct / (correct + wrong) * 100) : 0;
  const answered = Object.keys(answers).length;
  const progress = questions.length ? Math.round(answered / questions.length * 100) : 0;
  const subjectTitle = useMemo(() => subject?.name || 'All available subjects', [subject]);

  function clearSession() {
    setQuestions([]); setIndex(0); setChoice(null); setChecked(false); setAnswers({});
    setCorrect(0); setWrong(0); setSource(null); setFinished(false); setError(''); setMessage('');
  }

  async function loadSaved() {
    if (!auth.currentUser) { setError('Please sign in again.'); return; }
    clearSession(); setBusy(true);
    try {
      const token = await auth.currentUser.getIdToken();
      const params = new URLSearchParams({ examId, count });
      if (subjectId !== 'all') params.set('subjectId', subjectId);
      const response = await fetch('/api/questions?' + params, { headers: { Authorization: 'Bearer ' + token } });
      const data = await response.json() as { questions?: Omit<Question, 'answerIndex' | 'explanation'>[]; error?: string };
      if (!response.ok) throw new Error(data.error || 'Unable to load question bank.');
      const valid = (data.questions || []).filter((q) => q.prompt?.trim() && Array.isArray(q.options) && q.options.length >= 2 && q.options.every((v) => typeof v === 'string' && v.trim()));
      if (!valid.length) { setMessage('No saved questions are available for this selection yet. Try generating an AI practice set.'); return; }
      setQuestions(valid); setSource('bank');
      if (valid.length < Number(count)) setMessage('Only ' + valid.length + ' saved questions are currently available.');
    } catch (e) { setError(e instanceof Error ? e.message : 'Unable to load questions.'); }
    finally { setBusy(false); }
  }

  async function generate() {
    if (!auth.currentUser) { setError('Please sign in again.'); return; }
    clearSession(); setBusy(true);
    try {
      const token = await auth.currentUser.getIdToken();
      const topics = subject?.topics || subjects.flatMap((item) => item.topics || []);
      const prompt = 'Return valid JSON only with a top-level questions array of exactly ' + count + ' MCQs. Each item must have subjectId, prompt, exactly four distinct options, answerIndex (0-3), and a concise explanation. Exam: ' + (exam?.name || examId) + '. Subject: ' + (subject?.name || 'all available subjects') + '. Syllabus topics: ' + topics.join('; ') + '. Difficulty: ' + difficulty + '. Ensure one unambiguous correct answer. Do not copy copyrighted past-paper questions or claim questions are official or verified.';
      const response = await fetch('/api/ai', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token }, body: JSON.stringify({ task: 'mcq', prompt }) });
      const data = await response.json() as { content?: string; error?: string };
      if (!response.ok) throw new Error(data.error || 'AI generation failed.');
      const parsed = JSON.parse(data.content || '{}') as { questions?: GeneratedQuestion[] };
      const valid = (parsed.questions || []).filter((q) => q && typeof q.prompt === 'string' && q.prompt.trim() && Array.isArray(q.options) && q.options.length === 4 && q.options.every((v) => typeof v === 'string' && v.trim()) && new Set(q.options).size === 4 && Number.isInteger(q.answerIndex) && q.answerIndex >= 0 && q.answerIndex < 4)
        .slice(0, Number(count)).map((q, i) => ({ ...q, subjectId: q.subjectId || (subjectId === 'all' ? 'mixed' : subjectId), id: 'ai-' + Date.now() + '-' + i, examId, generated: true }));
      if (!valid.length) throw new Error('The AI response did not contain valid MCQs. Please try again.');
      setQuestions(valid); setSource('ai');
      if (valid.length < Number(count)) setMessage('The AI returned ' + valid.length + ' valid questions.');
    } catch (e) { setError(e instanceof Error ? e.message : 'Unable to generate questions.'); }
    finally { setBusy(false); }
  }

  async function checkAnswer() {
    if (!current || choice === null || !auth.currentUser || checked) return;
    setBusy(true); setError('');
    try {
      let answerIndex = current.answerIndex;
      let explanation = current.explanation || '';
      if (!current.generated) {
        const token = await auth.currentUser.getIdToken();
        const response = await fetch('/api/questions', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token }, body: JSON.stringify({ examId, mode: 'practice', questionIds: [current.id], answers: { [current.id]: choice } }) });
        const data = await response.json() as { error?: string; results?: { answerIndex: number; explanation: string }[] };
        if (!response.ok || !data.results?.[0]) throw new Error(data.error || 'Could not check your answer.');
        answerIndex = data.results[0].answerIndex; explanation = data.results[0].explanation || '';
        setQuestions((old) => old.map((q) => q.id === current.id ? { ...q, answerIndex, explanation } : q));
      }
      if (!Number.isInteger(answerIndex)) throw new Error('Correct answer is unavailable. Please restart this set.');
      const isCorrect = choice === answerIndex;
      setAnswers((old) => ({ ...old, [current.id]: choice }));
      if (isCorrect) setCorrect((n) => n + 1); else setWrong((n) => n + 1);
      if (current.generated && !isCorrect && user) {
        await setDoc(doc(db, 'users', user.uid, 'mistakes', current.id), { questionId: current.id, examId, subjectId: current.subjectId, prompt: current.prompt, options: current.options, answerIndex, explanation, source: 'ai-generated', updatedAt: serverTimestamp() }, { merge: true });
      }
      setChecked(true);
    } catch (e) { setError(e instanceof Error ? e.message : 'Unable to check your answer.'); }
    finally { setBusy(false); }
  }

  async function finish() {
    if (!user || !questions.length) return;
    setBusy(true); setError('');
    try {
      await setDoc(doc(db, 'users', user.uid, 'attempts', 'practice-' + Date.now()), {
        examId, examName: exam?.name || examId, mode: 'practice', source,
        subjectId: subjectId === 'all' ? null : subjectId, questionCount: questions.length,
        answeredCount: answered, correct, wrong, blank: questions.length - answered,
        accuracy, difficulty, createdAt: serverTimestamp(),
      });
      setFinished(true); setMessage('Your practice session has been saved to your account.');
    } catch { setError('Could not save your session. Your answers are still available here; please try again.'); }
    finally { setBusy(false); }
  }

  function next() {
    if (index < questions.length - 1) { setIndex((n) => n + 1); setChoice(null); setChecked(false); }
    else void finish();
  }

  return <main className="mx-auto max-w-5xl space-y-6 px-4 py-7 sm:py-9">
    <header className="space-y-2"><p className="text-xs font-bold uppercase tracking-[0.18em] text-brand">Practice centre</p><h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Build confidence, one question at a time.</h1><p className="max-w-2xl text-sm text-slate-600 dark:text-slate-300">Practise by exam and subject, get immediate explanations, and keep a record of your learning.</p></header>
    <section className="card space-y-4">
      <div><h2 className="text-lg font-semibold">Set up your practice</h2><p className="text-sm text-slate-500">Choose what you want to work on today.</p></div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div><label className="label" htmlFor="practice-exam">Target exam</label><select id="practice-exam" className="input" value={examId} disabled={busy} onChange={(e) => { setExamId(e.target.value); setSubjectId('all'); clearSession(); }}>{exams.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></div>
        <div><label className="label" htmlFor="practice-subject">Subject</label><select id="practice-subject" className="input" value={subjectId} disabled={busy} onChange={(e) => { setSubjectId(e.target.value); clearSession(); }}><option value="all">All available subjects</option>{subjects.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></div>
        <div><label className="label" htmlFor="practice-count">Question count</label><select id="practice-count" className="input" value={count} disabled={busy} onChange={(e) => setCount(e.target.value)}><option value="5">5 questions</option><option value="10">10 questions</option><option value="15">15 questions</option><option value="20">20 questions</option></select></div>
        <div><label className="label" htmlFor="practice-difficulty">AI question difficulty</label><select id="practice-difficulty" className="input" value={difficulty} disabled={busy} onChange={(e) => setDifficulty(e.target.value as Difficulty)}><option value="mixed">Mixed</option><option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option></select></div>
      </div>
      {subject?.topics?.length ? <div className="rounded-xl bg-slate-50 p-3 text-sm dark:bg-slate-800/60"><p className="font-semibold">Syllabus topics</p><p className="mt-1 text-slate-600 dark:text-slate-300">{subject.topics.join(' · ')}</p></div> : null}
      <div className="grid gap-3 sm:grid-cols-2"><button className="btn" disabled={busy || !exams.length} onClick={() => void loadSaved()}>{busy ? 'Please wait…' : 'Practise saved questions'}</button><button className="btn btn-secondary" disabled={busy || !exams.length} onClick={() => void generate()}>{busy ? 'Please wait…' : 'Generate AI practice set'}</button></div>
      <p className="text-xs text-slate-500">AI-generated questions are clearly identified and are not official or verified past-paper questions.</p>
      {message && <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-200">{message}</p>}
      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950/30 dark:text-red-200">{error}</p>}
    </section>

    {current && !finished && <section className="card space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-wider text-brand">{source === 'ai' ? 'AI-generated practice' : 'Question bank'} · {subjectTitle}</p><h2 className="mt-1 text-lg font-semibold">Question {index + 1} of {questions.length}</h2></div><div className="text-right text-sm"><p className="font-semibold">{correct} correct</p><p className="text-slate-500">{wrong} incorrect</p></div></div>
      <div className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-700"><div className="h-full rounded-full bg-brand transition-all" style={{ width: progress + '%' }} /></div>
      <h3 className="text-lg font-semibold leading-relaxed">{current.prompt}</h3>
      <div className="space-y-2">{current.options.map((option, i) => {
        const isCorrect = checked && i === current.answerIndex; const isSelected = choice === i; const isWrong = checked && isSelected && !isCorrect;
        return <button key={i} type="button" disabled={checked || busy} onClick={() => setChoice(i)} className={'w-full rounded-xl border p-4 text-left text-sm transition ' + (isCorrect ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/30 ' : isWrong ? 'border-red-400 bg-red-50 dark:bg-red-950/20 ' : isSelected ? 'border-brand bg-brand/5 ' : 'border-slate-200 hover:border-brand/50 dark:border-slate-700')}><span className="mr-3 inline-flex h-7 w-7 items-center justify-center rounded-lg bg-slate-100 text-xs font-bold dark:bg-slate-700">{String.fromCharCode(65 + i)}</span>{option}{isCorrect && <span className="float-right font-semibold text-emerald-700">Correct</span>}{isWrong && <span className="float-right font-semibold text-red-600">Your answer</span>}</button>;
      })}</div>
      {checked && <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm dark:border-slate-700 dark:bg-slate-800/60"><p className={'font-semibold ' + (choice === current.answerIndex ? 'text-emerald-700' : 'text-red-600')}>{choice === current.answerIndex ? 'Correct answer!' : 'Not quite — review this explanation.'}</p><p className="mt-2 leading-relaxed">{current.explanation || 'No explanation was provided for this question.'}</p></div>}
      <div className="flex flex-wrap justify-between gap-3"><button className="btn btn-secondary" disabled={index === 0 || busy} onClick={() => { setIndex((n) => n - 1); setChoice(null); setChecked(false); }}>Previous</button>{!checked ? <button className="btn" disabled={choice === null || busy} onClick={() => void checkAnswer()}>{busy ? 'Checking…' : 'Check answer'}</button> : <button className="btn" disabled={busy} onClick={next}>{index === questions.length - 1 ? (busy ? 'Saving…' : 'Finish practice') : 'Next question'}</button>}</div>
    </section>}

    {finished && <section className="card space-y-4"><p className="text-xs font-bold uppercase tracking-wider text-brand">Practice summary</p><h2 className="text-2xl font-bold">Session complete</h2><div className="grid grid-cols-2 gap-3 sm:grid-cols-4"><div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800"><p className="text-xs text-slate-500">Accuracy</p><p className="text-2xl font-bold">{accuracy}%</p></div><div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800"><p className="text-xs text-slate-500">Correct</p><p className="text-2xl font-bold text-emerald-600">{correct}</p></div><div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800"><p className="text-xs text-slate-500">Incorrect</p><p className="text-2xl font-bold text-red-600">{wrong}</p></div><div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800"><p className="text-xs text-slate-500">Unanswered</p><p className="text-2xl font-bold">{questions.length - answered}</p></div></div><p className="text-sm text-slate-600 dark:text-slate-300">Your practice session has been saved to your private attempt history.</p><button className="btn" onClick={clearSession}>Start another session</button></section>}
  </main>;
}
