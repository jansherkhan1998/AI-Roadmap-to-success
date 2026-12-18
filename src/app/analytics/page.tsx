'use client';
import { useEffect, useState } from 'react';
import { collection, getDocs, query, orderBy, limit } from 'firebase/firestore';
import { useAuth } from '@/components/AuthProvider';
import { db } from '@/lib/firebase';

type Attempt = { id: string; accuracy?: number; examName?: string; examId?: string; mode?: string; correct?: number; questionCount?: number };
type Mistake = { id: string; prompt?: string; options?: string[]; answerIndex?: number; explanation?: string };

export default function Analytics() {
  const { user } = useAuth();
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [mistakes, setMistakes] = useState<Mistake[]>([]);

  useEffect(() => {
    if (!user) return;
    Promise.all([
      getDocs(query(collection(db, 'users', user.uid, 'attempts'), orderBy('createdAt', 'desc'), limit(50))),
      getDocs(collection(db, 'users', user.uid, 'mistakes')),
    ]).then(([attemptSnapshot, mistakeSnapshot]) => {
      setAttempts(attemptSnapshot.docs.map((item) => ({ id: item.id, ...item.data() } as Attempt)));
      setMistakes(mistakeSnapshot.docs.map((item) => ({ id: item.id, ...item.data() } as Mistake)));
    }).catch(console.error);
  }, [user]);

  const accuracy = attempts.length
    ? Math.round(attempts.reduce((total, attempt) => total + (Number(attempt.accuracy) || 0), 0) / attempts.length)
    : 0;
  const readiness = Math.round(accuracy * 0.7 + Math.min(100, attempts.length * 5) * 0.3);

  return (
    <main className="mx-auto max-w-5xl space-y-5 px-4 py-8">
      <p className="text-sm font-bold text-brand">TRAINING EVALUATION</p>
      <h1 className="text-3xl font-bold">Your progress</h1>
      <div className="grid gap-4 sm:grid-cols-3">
        <section className="card"><p className="text-sm text-slate-500">Readiness estimate</p><p className="mt-2 text-3xl font-bold">{readiness}%</p><p className="mt-1 text-xs text-slate-400">Provisional indicator based on accuracy and test activity.</p></section>
        <section className="card"><p className="text-sm text-slate-500">Average accuracy</p><p className="mt-2 text-3xl font-bold">{accuracy}%</p></section>
        <section className="card"><p className="text-sm text-slate-500">Mistake bank</p><p className="mt-2 text-3xl font-bold">{mistakes.length}</p></section>
      </div>
      <section className="card"><h2 className="font-bold">Recent attempts</h2>{attempts.length ? attempts.map((attempt) => <div key={attempt.id} className="flex justify-between border-b py-3 text-sm dark:border-slate-800"><div><b>{attempt.examName || attempt.examId}</b><p className="text-xs text-slate-500">{attempt.mode} · {attempt.correct}/{attempt.questionCount} correct</p></div><b>{attempt.accuracy}%</b></div>) : <p className="mt-3 text-sm text-slate-500">Complete a mock exam to populate your history.</p>}</section>
      <section className="card"><h2 className="font-bold">Mistake bank</h2>{mistakes.length ? mistakes.map((mistake) => <div key={mistake.id} className="border-b py-3 text-sm dark:border-slate-800"><b>{mistake.prompt}</b><p className="mt-1 text-slate-500">Correct answer: {mistake.options?.[mistake.answerIndex ?? -1]}. {mistake.explanation}</p></div>) : <p className="mt-3 text-sm text-slate-500">Incorrect answers from practice and mock tests will be saved here.</p>}</section>
    </main>
  );
}