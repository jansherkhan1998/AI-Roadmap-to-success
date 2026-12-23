'use client';
import { useEffect, useState } from 'react';
import { getDoc, doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { useAuth } from '@/components/AuthProvider';
import { auth, db } from '@/lib/firebase';
import { getExamCatalog, type Exam } from '@/lib/catalog';

type Question = { id: string; examId: string; subjectId: string; subjectName?: string; prompt: string; options: string[]; answerIndex?: number; explanation?: string; generated?: boolean };
type GeneratedQuestion = { subjectId: string; prompt: string; options: string[]; answerIndex: number; explanation: string };
type BankResponse = { questions?: Omit<Question, 'answerIndex' | 'explanation'>[]; error?: string };

export default function Practice() {
  const { user } = useAuth();
  const [examId, setExamId] = useState('tesco-etea');
  const [subjectId, setSubjectId] = useState('');
  const [questions, setQuestions] = useState<Question[]>([]);
  const [index, setIndex] = useState(0);
  const [choice, setChoice] = useState<number | null>(null);
  const [checked, setChecked] = useState(false);
  const [exams, setExams] = useState<Exam[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => { void getExamCatalog().then(setExams); }, []);
  useEffect(() => {
    if (!user) return;
    void getDoc(doc(db, 'users', user.uid)).then((snapshot) => {
      if (snapshot.exists() && snapshot.data().activeExamId) setExamId(snapshot.data().activeExamId);
    }).catch(() => setError('Could not load your saved exam preference.'));
  }, [user]);
  const question = questions[index];
  async function load() {
    if (!auth.currentUser) { setError('Please sign in again.'); return; }
    setBusy(true); setError('');
    try {
      const token = await auth.currentUser.getIdToken();
      const params = new URLSearchParams({ examId, count: '200' });
      if (subjectId.trim()) params.set('subjectId', subjectId.trim());
      const response = await fetch('/api/questions?' + params, { headers: { Authorization: 'Bearer ' + token } });
      const data = await response.json() as BankResponse;
      if (!response.ok) throw new Error(data.error || 'Could not load saved questions.');
      const loaded = data.questions || [];
      setQuestions(loaded); setIndex(0); setChoice(null); setChecked(false);
      if (!loaded.length) setError('No saved MCQs are available for this exam/subject yet. Use AI generation below or add verified questions to the question bank.');
    } catch (caught) { setError(caught instanceof Error ? caught.message : 'Unable to load questions.'); }
    finally { setBusy(false); }
  }
  async function generate() {
    if (!auth.currentUser) { setError('Please sign in again.'); return; }
    setBusy(true); setError('');
    try {
      const token = await auth.currentUser.getIdToken();
      const subject = exams.find((item) => item.id === examId)?.subjects.find((item) => item.id === subjectId);
      const prompt = 'Return valid JSON only with a top-level questions array of 10 multiple-choice questions. Each item must contain subjectId, prompt, options (exactly four strings), answerIndex (0-3), and a concise explanation. Exam: ' + examId + '. Subject: ' + (subject?.name || subjectId || 'mixed subjects') + '. Topics: ' + (subject?.topics || []).join(', ') + '. Difficulty: mixed. Ensure one unambiguous correct answer and do not claim these are official past-paper questions.';
      const response = await fetch('/api/ai', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token }, body: JSON.stringify({ task: 'mcq', prompt }) });
      const data = await response.json() as { error?: string; content?: string };
      if (!response.ok) throw new Error(data.error || 'AI generation failed');
      const parsed = JSON.parse(data.content || '{}') as { questions?: GeneratedQuestion[] };
      const generated = (parsed.questions || []).filter((item) => item && typeof item.prompt === 'string' && Array.isArray(item.options) && Number.isInteger(item.answerIndex) && item.answerIndex >= 0 && item.answerIndex < item.options.length)
        .map((item, itemIndex) => ({ ...item, id: 'ai-' + Date.now() + '-' + itemIndex, examId, generated: true }));
      if (!generated.length) throw new Error('The AI did not return valid questions.');
      setQuestions(generated); setIndex(0); setChoice(null); setChecked(false);
    } catch (caught) { setError(caught instanceof Error ? caught.message : 'Unable to generate questions.'); }
    finally { setBusy(false); }
  }
  async function check() {
    if (choice === null || !question || !auth.currentUser) return;
    setBusy(true); setError('');
    try {
      if (question.generated) {
        setChecked(true);
        if (choice !== question.answerIndex && user) await setDoc(doc(db, 'users', user.uid, 'mistakes', question.id), {
          questionId: question.id, examId, subjectId: question.subjectId, prompt: question.prompt, options: question.options,
          answerIndex: question.answerIndex, explanation: question.explanation || '', updatedAt: serverTimestamp(),
        }, { merge: true });
      } else {
        const token = await auth.currentUser.getIdToken();
        const response = await fetch('/api/questions', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
          body: JSON.stringify({ examId, mode: 'practice', questionIds: [question.id], answers: { [question.id]: choice } }) });
        const data = await response.json() as { error?: string; results?: { answerIndex: number; explanation: string }[] };
        if (!response.ok || !data.results?.[0]) throw new Error(data.error || 'Could not check your answer.');
        setQuestions((current) => current.map((item) => item.id === question.id ? { ...item, answerIndex: data.results![0].answerIndex, explanation: data.results![0].explanation } : item));
        setChecked(true);
      }
    } catch (caught) { setError(caught instanceof Error ? caught.message : 'Unable to check answer.'); }
    finally { setBusy(false); }
  }
  return <main className="mx-auto max-w-3xl space-y-5 px-4 py-8"><p className="text-sm font-bold text-brand">PRACTICE MODE</p><h1 className="text-3xl font-bold">Practice by subject</h1>
    <section className="card grid gap-3 sm:grid-cols-2"><div><label className="label">Exam</label><select className="input" value={examId} onChange={(event) => setExamId(event.target.value)}>{exams.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></div><div><label className="label">Subject ID (optional)</label><input className="input" placeholder="e.g. electrical-electronics" value={subjectId} onChange={(event) => setSubjectId(event.target.value)} /></div><button className="btn" disabled={busy} onClick={() => void load()}>{busy ? 'Loading…' : 'Load saved questions'}</button><button className="btn sm:col-span-2" disabled={busy} onClick={() => void generate()}>{busy ? 'Working…' : 'Generate 10 MCQs with AI'}</button>{error && <p role="alert" className="text-sm text-red-600 sm:col-span-2">{error}</p>}</section>
    {question ? <section className="card"><p className="text-xs font-bold text-brand">QUESTION {index + 1} / {questions.length}{question.generated ? ' · AI GENERATED' : ''}</p><h2 className="my-5 text-lg font-semibold">{question.prompt}</h2><div className="space-y-2">{question.options.map((option, optionIndex) => <button key={optionIndex} disabled={checked || busy} onClick={() => setChoice(optionIndex)} className={'w-full rounded-xl border p-3 text-left text-sm ' + (checked && optionIndex === question.answerIndex ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/30' : choice === optionIndex ? 'border-brand bg-brand/5' : 'border-slate-200 dark:border-slate-700')}>{String.fromCharCode(65 + optionIndex)}. {option}</button>)}</div>
      {checked && <div className="mt-4 rounded-xl bg-slate-100 p-4 text-sm dark:bg-slate-800"><b>{choice === question.answerIndex ? 'Correct!' : 'Incorrect.'}</b><p className="mt-1">{question.explanation}</p></div>}
      <div className="mt-5 flex justify-end">{!checked ? <button className="btn" disabled={choice === null || busy} onClick={() => void check()}>{busy ? 'Checking…' : 'Check answer'}</button> : <button className="btn" onClick={() => { setIndex((current) => (current + 1) % questions.length); setChoice(null); setChecked(false); }}>Next question</button>}</div>
    </section> : <p className="text-sm text-slate-500">Load saved questions or generate a fresh AI practice set. AI-generated questions are temporary and are not official past-paper questions.</p>}
  </main>;
}