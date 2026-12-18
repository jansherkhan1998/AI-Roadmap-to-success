'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { collection, getDocs, getDoc, query, where, addDoc, doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { useAuth } from '@/components/AuthProvider';
import { db } from '@/lib/firebase';
import { getExamCatalog, type Exam } from '@/lib/catalog';

type Question = { id: string; examId: string; subjectId: string; subjectName?: string; prompt: string; options: string[]; answerIndex: number; explanation: string };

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
  const [exams, setExams] = useState<Exam[]>([]);

  useEffect(() => { getExamCatalog().then(setExams).catch(console.error); }, []);
  useEffect(() => {
    if (!user) return;
    getDoc(doc(db, 'users', user.uid)).then((snapshot) => {
      if (snapshot.exists() && snapshot.data().activeExamId) {
        const activeId = snapshot.data().activeExamId;
        setExamId(activeId);
        if (activeId !== 'tesco-etea') { setCount(30); setMinutes(40); setNegative(0); setWeights({}); }
      }
    }).catch(console.error);
  }, [user]);

  const exam = exams.find((item) => item.id === examId);
  const tesco = examId === 'tesco-etea';

  useEffect(() => {
    if (!questions.length || submitted) return;
    const timer = window.setInterval(() => setSeconds((current) => Math.max(0, current - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [questions.length, submitted]);

  const result = useMemo(() => {
    let correct = 0; let wrong = 0; let blank = 0;
    questions.forEach((question) => {
      if (answers[question.id] === undefined) blank++;
      else if (answers[question.id] === question.answerIndex) correct++;
      else wrong++;
    });
    return { correct, wrong, blank, score: correct - wrong * negative, accuracy: questions.length ? Math.round(correct / questions.length * 100) : 0 };
  }, [questions, answers, negative]);

  const submit = useCallback(async () => {
    if (!user || submitted) return;
    setSubmitted(true);
    await addDoc(collection(db, 'users', user.uid, 'attempts'), {
      examId, examName: exam?.name, mode: 'mock', questionCount: questions.length, ...result,
      negativeMarking: negative, patternSnapshot: { questionCount: count, durationMinutes: minutes, negativeMarking: negative, weights }, createdAt: serverTimestamp(),
    });
    for (const question of questions) {
      if (answers[question.id] !== undefined && answers[question.id] !== question.answerIndex) {
        await setDoc(doc(db, 'users', user.uid, 'mistakes', question.id), {
          questionId: question.id, examId, subjectId: question.subjectId, prompt: question.prompt,
          options: question.options, answerIndex: question.answerIndex, explanation: question.explanation, updatedAt: serverTimestamp(),
        }, { merge: true });
      }
    }
  }, [user, submitted, examId, exam?.name, questions, result, negative, count, minutes, weights, answers]);

  useEffect(() => {
    if (questions.length && seconds === 0 && !submitted) void submit();
  }, [seconds, questions.length, submitted, submit]);

  async function start() {
    const configuredTotal = Object.values(weights).reduce((total, value) => total + value, 0);
    if (!tesco && configuredTotal !== 0 && configuredTotal !== 100) { alert('Subject weights must total exactly 100%, or all be zero for a mixed pool.'); return; }
    const snapshot = await getDocs(query(collection(db, 'questions'), where('examId', '==', examId)));
    const pool = snapshot.docs.map((item) => ({ id: item.id, ...item.data() } as Question));
    if (!pool.length) { alert('No questions seeded for this exam yet.'); return; }
    let selected: Question[] = [];
    const total = Object.values(weights).reduce((sum, value) => sum + value, 0);
    if (total === 100 && Object.keys(weights).length) {
      for (const [subjectId, weight] of Object.entries(weights)) {
        const group = pool.filter((question) => question.subjectId === subjectId).sort(() => Math.random() - 0.5);
        selected.push(...group.slice(0, Math.round(count * weight / 100)));
      }
    } else selected = pool.sort(() => Math.random() - 0.5).slice(0, count);
    selected = selected.sort(() => Math.random() - 0.5).slice(0, count);
    setQuestions(selected); setAnswers({}); setSeconds(minutes * 60); setSubmitted(false);
  }

  function changeExam(id: string) {
    setExamId(id);
    if (id === 'tesco-etea') {
      setCount(100); setMinutes(120); setNegative(0);
      setWeights({ 'electrical-electronics': 70, 'information-technology': 10, 'pakistan-studies': 5, 'general-knowledge': 5, 'islamic-studies': 5, 'current-affairs': 5 });
    } else { setCount(30); setMinutes(40); setNegative(0); setWeights({}); }
  }

  return <main className="mx-auto max-w-4xl space-y-5 px-4 py-8"><p className="text-sm font-bold text-brand">MOCK EXAM SIMULATOR</p><h1 className="text-3xl font-bold">Timed examination</h1>
    {!questions.length ? <section className="card space-y-4"><div><label className="label">Exam</label><select className="input" value={examId} onChange={(event) => changeExam(event.target.value)}>{exams.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></div>
      <div className="grid gap-3 sm:grid-cols-3"><div><label className="label">Question count</label><input className="input" type="number" min="5" max="200" value={count} onChange={(event) => setCount(Number(event.target.value))} /></div><div><label className="label">Duration (minutes)</label><input className="input" type="number" min="5" max="240" value={minutes} onChange={(event) => setMinutes(Number(event.target.value))} /></div><div><label className="label">Penalty per wrong answer</label><input className="input" type="number" min="0" max="2" step="0.25" value={negative} onChange={(event) => setNegative(Number(event.target.value))} /></div></div>
      <div className="rounded-xl bg-slate-50 p-4 text-sm dark:bg-slate-800"><b>Subject weights</b>{tesco ? <p className="mt-2">Electrical/Electronics 70% · IT 10% · Pakistan Studies 5% · General Knowledge 5% · Islamic Studies 5% · Current Affairs 5%</p> : <><p className="mt-2 text-slate-500">This exam has no default weighting. Set the subject percentages below to total 100%, or leave all at zero for a mixed question pool.</p>{(exam?.subjects || []).map((subject) => <label key={subject.id} className="mt-2 flex items-center justify-between gap-3">{subject.name}<input className="input max-w-24" type="number" min="0" max="100" value={weights[subject.id] || 0} onChange={(event) => setWeights((current) => ({ ...current, [subject.id]: Number(event.target.value) }))} /></label>)}</>}</div>
      <button className="btn w-full" onClick={() => void start()}>Start mock test</button>
    </section> : <><div className="card flex justify-between"><b>{exam?.name}</b><b className="font-mono text-brand">{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}</b></div>
      {questions.map((question, questionIndex) => <article className="card" key={question.id}><p className="text-xs font-bold text-brand">QUESTION {questionIndex + 1} · {question.subjectName || question.subjectId}</p><h2 className="my-4 font-semibold">{question.prompt}</h2><div className="grid gap-2 sm:grid-cols-2">{question.options.map((option, optionIndex) => <button disabled={submitted} key={optionIndex} onClick={() => setAnswers((current) => ({ ...current, [question.id]: optionIndex }))} className={'rounded-xl border p-3 text-left text-sm ' + (answers[question.id] === optionIndex ? 'border-brand bg-brand/5' : 'border-slate-200 dark:border-slate-700')}>{String.fromCharCode(65 + optionIndex)}. {option}</button>)}</div>{submitted && <p className="mt-3 text-sm">Correct: {question.options[question.answerIndex]}. {question.explanation}</p>}</article>)}
      {!submitted ? <button className="btn w-full" onClick={() => void submit()}>Submit exam</button> : <section className="card"><h2 className="text-xl font-bold">Your score: {result.score}</h2><p className="mt-2 text-sm text-slate-500">Correct {result.correct} · Wrong {result.wrong} · Blank {result.blank} · Accuracy {result.accuracy}%</p><button className="btn mt-4" onClick={() => setQuestions([])}>Finish</button></section>}
    </>}
  </main>;
}