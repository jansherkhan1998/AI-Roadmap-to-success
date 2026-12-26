'use client';

import { useEffect, useMemo, useState } from 'react';
import { collection, getDocs, query, orderBy, limit } from 'firebase/firestore';
import { useAuth } from '@/components/AuthProvider';
import { db } from '@/lib/firebase';
import { weightedAccuracy } from '@/lib/exam-pattern';

type Attempt = { id: string; accuracy?: number; examName?: string; examId?: string; mode?: string; correct?: number; wrong?: number; answeredCount?: number; questionCount?: number };
type Mistake = { id: string; prompt?: string; options?: string[]; answerIndex?: number; explanation?: string };

export default function Analytics() {
  const { user } = useAuth();
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [mistakes, setMistakes] = useState<Mistake[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!user) return;
    Promise.all([
      getDocs(query(collection(db, 'users', user.uid, 'attempts'), orderBy('createdAt', 'desc'), limit(50))),
      getDocs(collection(db, 'users', user.uid, 'mistakes')),
    ]).then(([attemptSnapshot, mistakeSnapshot]) => {
      setAttempts(attemptSnapshot.docs.map((item) => ({ id: item.id, ...item.data() } as Attempt)));
      setMistakes(mistakeSnapshot.docs.map((item) => ({ id: item.id, ...item.data() } as Mistake)));
    }).catch(() => setError('Progress records could not be loaded. Please refresh and try again.'))
      .finally(() => setLoading(false));
  }, [user]);

  const accuracy = weightedAccuracy(attempts);
  const answeredTotal = attempts.reduce((sum, item) => sum + Number(item.answeredCount || (Number(item.correct || 0) + Number(item.wrong || 0))), 0);
  const readiness = attempts.length && answeredTotal ? Math.round(accuracy * 0.8 + Math.min(100, attempts.length * 5) * 0.2) : 0;
  const byExam = useMemo(() => {
    const groups = new Map<string, Attempt[]>();
    for (const attempt of attempts) {
      const key = attempt.examName || attempt.examId || 'Unknown exam';
      groups.set(key, [...(groups.get(key) || []), attempt]);
    }
    return Array.from(groups.entries()).map(([name, rows]) => ({ name, count: rows.length, accuracy: weightedAccuracy(rows) }));
  }, [attempts]);

  return (
    <main className="mx-auto max-w-5xl space-y-5 px-4 py-8">
      <p className="text-sm font-bold text-brand">TRAINING EVALUATION</p>
      <h1 className="text-3xl font-bold">Your progress</h1>
      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {loading ? <div className="card animate-pulse">Loading your saved progress…</div> : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <section className="card"><p className="text-sm text-slate-500">Provisional readiness estimate</p><p className="mt-2 text-3xl font-bold">{attempts.length ? `${readiness}%` : '—'}</p><p className="mt-1 text-xs text-slate-400">Not an official prediction.</p></section>
            <section className="card"><p className="text-sm text-slate-500">Weighted accuracy</p><p className="mt-2 text-3xl font-bold">{attempts.length ? `${accuracy}%` : '—'}</p><p className="mt-1 text-xs text-slate-400">Total correct ÷ total answered</p></section>
            <section className="card"><p className="text-sm text-slate-500">Mistake bank</p><p className="mt-2 text-3xl font-bold">{mistakes.length}</p></section>
          </div>
          <section className="card"><h2 className="font-bold">Performance by exam</h2>{byExam.length ? byExam.map((row) => <div key={row.name} className="flex justify-between border-b py-3 text-sm last:border-b-0 dark:border-slate-800"><span>{row.name} · {row.count} attempts</span><b>{row.accuracy}%</b></div>) : <p className="mt-3 text-sm text-slate-500">Complete practice or a mock exam to see exam-level results.</p>}</section>
          <section className="card"><h2 className="font-bold">Recent attempts</h2>{attempts.length ? attempts.map((attempt) => <div key={attempt.id} className="flex justify-between border-b py-3 text-sm last:border-b-0 dark:border-slate-800"><div><b>{attempt.examName || attempt.examId}</b><p className="text-xs text-slate-500">{attempt.mode} · {attempt.correct}/{attempt.questionCount} correct</p></div><b>{attempt.accuracy ?? 0}%</b></div>) : <p className="mt-3 text-sm text-slate-500">Complete a practice session or mock exam to populate your history.</p>}</section>
          <section className="card"><h2 className="font-bold">Mistake bank</h2>{mistakes.length ? mistakes.map((mistake) => <div key={mistake.id} className="border-b py-3 text-sm last:border-b-0 dark:border-slate-800"><b>{mistake.prompt}</b><p className="mt-1 text-slate-500">Correct answer: {mistake.options?.[mistake.answerIndex ?? -1]}. {mistake.explanation}</p></div>) : <p className="mt-3 text-sm text-slate-500">Incorrect answers from practice and mock tests will be saved here.</p>}</section>
        </>
      )}
    </main>
  );
}
