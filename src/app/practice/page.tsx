'use client';
import { useEffect, useState } from 'react';
import { collection, getDocs, getDoc, query, where, doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { useAuth } from '@/components/AuthProvider';
import { auth, db } from '@/lib/firebase';
import { getExamCatalog, type Exam } from '@/lib/catalog';

type Question = { id: string; examId: string; subjectId: string; prompt: string; options: string[]; answerIndex: number; explanation: string };
type GeneratedQuestion = Omit<Question, 'id' | 'examId'>;
type GeneratedResponse = { questions?: GeneratedQuestion[] };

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

  useEffect(() => { getExamCatalog().then(setExams).catch(console.error); }, []);
  useEffect(() => {
    if (!user) return;
    getDoc(doc(db, 'users', user.uid)).then((snapshot) => {
      if (snapshot.exists() && snapshot.data().activeExamId) setExamId(snapshot.data().activeExamId);
    }).catch(console.error);
  }, [user]);

  const question = questions[index];
  async function load() {
    const constraints = subjectId ? [where('examId', '==', examId), where('subjectId', '==', subjectId)] : [where('examId', '==', examId)];
    const snapshot = await getDocs(query(collection(db, 'questions'), ...constraints));
    setQuestions(snapshot.docs.map((item) => ({ id: item.id, ...item.data() } as Question)).sort(() => Math.random() - 0.5));
    setIndex(0); setChoice(null); setChecked(false);
  }

  async function generate() {
    if (!auth.currentUser) return;
    setBusy(true); setError('');
    try {
      const token = await auth.currentUser.getIdToken();
      const subject = exams.find((item) => item.id === examId)?.subjects.find((item) => item.id === subjectId);
      const prompt = 'Return valid JSON only with a top-level questions array of 10 multiple-choice questions. Each item must contain subjectId, prompt, options (exactly four strings), answerIndex (0-3), and a concise explanation. Exam: ' + examId + '. Subject: ' + (subject?.name || subjectId || 'mixed subjects') + '. Topics: ' + (subject?.topics || []).join(', ') + '. Difficulty: mixed. Ensure one unambiguous correct answer and do not claim these are official past-paper questions.';
      const response = await fetch('/api/ai', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token }, body: JSON.stringify({ task: 'mcq', prompt }) });
      const data: { error?: string; content?: string } = await response.json();
      if (!response.ok) throw new Error(data.error || 'AI generation failed');
      const parsed = JSON.parse(data.content || '{}') as GeneratedResponse;
      const generated = (parsed.questions || []).map((item, itemIndex) => ({ ...item, id: 'ai-' + Date.now() + '-' + itemIndex, examId }));
      if (!generated.length) throw new Error('The AI did not return any questions.');
      setQuestions(generated); setIndex(0); setChoice(null); setChecked(false);
    } catch (caught: unknown) {
      setError(caught instanceof Error ? caught.message : 'Unable to generate questions.');
    } finally { setBusy(false); }
  }

  async function check() {
    if (choice === null || !question) return;
    setChecked(true);
    if (choice !== question.answerIndex && user) {
      await setDoc(doc(db, 'users', user.uid, 'mistakes', question.id), {
        questionId: question.id, examId, subjectId: question.subjectId, prompt: question.prompt,
        options: question.options, answerIndex: question.answerIndex, explanation: question.explanation, updatedAt: serverTimestamp(),
      }, { merge: true });
    }
  }

  return <main className="mx-auto max-w-3xl space-y-5 px-4 py-8"><p className="text-sm font-bold text-brand">PRACTICE MODE</p><h1 className="text-3xl font-bold">Practice by subject</h1>
    <section className="card grid gap-3 sm:grid-cols-2"><div><label className="label">Exam</label><select className="input" value={examId} onChange={(event) => setExamId(event.target.value)}>{exams.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></div><div><label className="label">Subject ID (optional)</label><input className="input" placeholder="e.g. electrical-electronics" value={subjectId} onChange={(event) => setSubjectId(event.target.value)} /></div><button className="btn" onClick={() => void load()}>Load saved questions</button><button className="btn sm:col-span-2" disabled={busy} onClick={() => void generate()}>{busy ? 'Generating…' : 'Generate 10 MCQs with AI'}</button>{error && <p className="text-sm text-red-600 sm:col-span-2">{error}</p>}</section>
    {question ? <section className="card"><p className="text-xs font-bold text-brand">QUESTION {index + 1} / {questions.length}</p><h2 className="my-5 text-lg font-semibold">{question.prompt}</h2><div className="space-y-2">{question.options.map((option, optionIndex) => <button key={optionIndex} disabled={checked} onClick={() => setChoice(optionIndex)} className={'w-full rounded-xl border p-3 text-left text-sm ' + (checked && optionIndex === question.answerIndex ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/30' : choice === optionIndex ? 'border-brand bg-brand/5' : 'border-slate-200 dark:border-slate-700')}>{String.fromCharCode(65 + optionIndex)}. {option}</button>)}</div>
      {checked && <div className="mt-4 rounded-xl bg-slate-100 p-4 text-sm dark:bg-slate-800"><b>{choice === question.answerIndex ? 'Correct!' : 'Incorrect.'}</b><p className="mt-1">{question.explanation}</p></div>}
      <div className="mt-5 flex justify-end">{!checked ? <button className="btn" disabled={choice === null} onClick={() => void check()}>Check answer</button> : <button className="btn" onClick={() => { setIndex((current) => (current + 1) % questions.length); setChoice(null); setChecked(false); }}>Next question</button>}</div>
    </section> : <p className="text-sm text-slate-500">Load saved questions or generate a fresh AI practice set. Generated questions are temporary until added to the shared question bank.</p>}
  </main>;
}