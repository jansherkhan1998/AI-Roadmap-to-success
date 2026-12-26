'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { collection, doc, getDoc, getDocs, limit, query } from 'firebase/firestore';
import { useRouter } from 'next/navigation';
import { auth, db } from '@/lib/firebase';
import { getExamCatalog, type Exam } from '@/lib/catalog';
import { weightedAccuracy } from '@/lib/exam-pattern';

type Profile = { fullName?: string; activeExamId?: string; targetExamDate?: string; dailyMcqGoal?: number };
type Attempt = { id: string; examId?: string; examName?: string; mode?: string; correct?: number; wrong?: number; questionCount?: number; accuracy?: number; createdAt?: { toDate?: () => Date } };

export default function Dashboard() {
  const router = useRouter();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [exams, setExams] = useState<Exam[]>([]);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [mistakes, setMistakes] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => onAuthStateChanged(auth, async (user) => {
    if (!user) { router.replace('/login'); return; }
    try {
      const [profileSnap, catalog] = await Promise.all([getDoc(doc(db, 'users', user.uid)), getExamCatalog()]);
      if (!profileSnap.exists()) { router.replace('/setup'); return; }
      const [attemptSnap, mistakeSnap] = await Promise.all([
        getDocs(query(collection(db, 'users', user.uid, 'attempts'), limit(50))),
        getDocs(collection(db, 'users', user.uid, 'mistakes')),
      ]);
      setProfile(profileSnap.data() as Profile); setExams(catalog);
      setAttempts(attemptSnap.docs.map((item) => ({ id: item.id, ...item.data() } as Attempt)));
      setMistakes(mistakeSnap.size);
    } catch { setError('Your dashboard could not be loaded. Please refresh.'); }
    finally { setLoading(false); }
  }), [router]);

  const exam = exams.find((item) => item.id === profile?.activeExamId);
  const todayCount = attempts.reduce((total, item) => {
    const value = item.createdAt?.toDate?.();
    const today = value && value.toDateString() === new Date().toDateString();
    return total + (today ? Number(item.questionCount || 0) : 0);
  }, 0);
  const goal = Number(profile?.dailyMcqGoal || 30);
  const accuracy = weightedAccuracy(attempts);

  if (loading) return <main className="p-8 text-sm text-slate-500">Loading your workspace…</main>;

  return <main className="mx-auto max-w-6xl space-y-6 px-4 py-8">
    <header className="flex items-center justify-between"><div><p className="text-sm font-bold text-brand">AI-ROADMAP-TO-SUCCESS</p><h1 className="text-3xl font-bold">Welcome{profile?.fullName ? `, ${profile.fullName.split(' ')[0]}` : ''}</h1></div><button type="button" className="btn btn-secondary" onClick={() => void signOut(auth)}>Sign out</button></header>
    {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    <section className="rounded-3xl bg-gradient-to-r from-indigo-700 to-violet-600 p-6 text-white"><p className="text-xs uppercase">Active exam</p><h2 className="mt-2 text-2xl font-bold">{exam?.name || 'Choose your target exam'}</h2><p className="mt-2 text-sm text-indigo-100">{profile?.targetExamDate ? `Target date: ${profile.targetExamDate}` : 'Set your target date in Settings.'}</p><Link href="/settings" className="mt-4 inline-block rounded-xl bg-white/15 px-3 py-2 text-sm font-semibold">Change preferences</Link></section>
    <div className="grid gap-4 sm:grid-cols-3"><section className="card"><p className="text-sm text-slate-500">Daily MCQ goal</p><p className="mt-2 text-2xl font-bold">{todayCount} / {goal}</p></section><section className="card"><p className="text-sm text-slate-500">Weighted accuracy</p><p className="mt-2 text-2xl font-bold">{attempts.length ? `${accuracy}%` : '—'}</p></section><section className="card"><p className="text-sm text-slate-500">Saved mistakes</p><p className="mt-2 text-2xl font-bold">{mistakes}</p></section></div>
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">{[
      ['Study', 'Read materials and track completion', '/study'],
      ['Practice', 'Practise MCQs with explanations', '/practice'],
      ['Mock', 'Take a timed, exam-specific test', '/mock'],
      ['Roadmap', 'Generate your five-stage plan', '/roadmap'],
      ['Progress', 'Review attempts and mistakes', '/analytics'],
    ].map(([title, text, href]) => <Link key={href} href={href} className="card hover:border-brand"><h3 className="font-bold text-brand">{title}</h3><p className="mt-2 text-sm text-slate-500">{text}</p></Link>)}</div>
  </main>;
}
