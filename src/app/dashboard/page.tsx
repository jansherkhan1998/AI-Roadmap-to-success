'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { collection, doc, getDoc, getDocs, limit, query } from 'firebase/firestore';
import { useRouter } from 'next/navigation';
import {
  ArrowRight, BookOpen, Brain, CalendarDays, ChartNoAxesCombined, CheckCircle2,
  ClipboardList, Clock3, Flame, GraduationCap, LogOut, Settings2, Sparkles, Target,
} from 'lucide-react';
import { auth, db } from '@/lib/firebase';
import { getExamCatalog, type Exam } from '@/lib/catalog';

type Profile = {
  fullName?: string;
  activeExamId?: string;
  targetExamDate?: string;
  dailyMcqGoal?: number;
  roadmap?: string;
};
type Attempt = {
  id: string;
  examName?: string;
  examId?: string;
  mode?: string;
  correct?: number;
  questionCount?: number;
  accuracy?: number;
  createdAt?: { toDate?: () => Date } | Date | string | number;
};
type MaterialProgress = { id: string; complete?: boolean };

function asDate(value: Attempt['createdAt']): Date | null {
  if (!value) return null;
  if (value instanceof Date) return value;
  if (typeof value === 'object' && typeof value.toDate === 'function') return value.toDate();
  const date = new Date(value as string | number);
  return Number.isNaN(date.getTime()) ? null : date;
}

function formatDate(value?: string) {
  if (!value) return 'Not set';
  const date = new Date(value + (value.length === 10 ? 'T00:00:00' : ''));
  return Number.isNaN(date.getTime()) ? 'Not set' : new Intl.DateTimeFormat('en', { day: 'numeric', month: 'long', year: 'numeric' }).format(date);
}

export default function Dashboard() {
  const router = useRouter();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [exams, setExams] = useState<Exam[]>([]);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [materials, setMaterials] = useState<MaterialProgress[]>([]);
  const [mistakeCount, setMistakeCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const unsubscribe = onAuthStateChanged(auth, async (user: User | null) => {
      if (!user) { router.replace('/login'); return; }
      setLoading(true);
      setError('');
      try {
        const [profileSnapshot, examCatalog] = await Promise.all([
          getDoc(doc(db, 'users', user.uid)),
          getExamCatalog(),
        ]);
        if (!profileSnapshot.exists()) { router.replace('/setup'); return; }
        const savedProfile = profileSnapshot.data() as Profile;
        const [attemptSnapshot, materialSnapshot, mistakeSnapshot] = await Promise.all([
          getDocs(query(collection(db, 'users', user.uid, 'attempts'), limit(50))),
          getDocs(collection(db, 'users', user.uid, 'materialProgress')),
          getDocs(collection(db, 'users', user.uid, 'mistakes')),
        ]);
        if (!active) return;
        setProfile(savedProfile);
        setExams(examCatalog);
        setAttempts(attemptSnapshot.docs.map((item) => ({ id: item.id, ...item.data() } as Attempt)).sort((a, b) =>
          (asDate(b.createdAt)?.getTime() || 0) - (asDate(a.createdAt)?.getTime() || 0)));
        setMaterials(materialSnapshot.docs.map((item) => ({ id: item.id, ...item.data() } as MaterialProgress)));
        setMistakeCount(mistakeSnapshot.size);
      } catch (caught) {
        if (active) setError(caught instanceof Error ? caught.message : 'We could not load your dashboard. Please refresh.');
      } finally {
        if (active) setLoading(false);
      }
    });
    return () => { active = false; unsubscribe(); };
  }, [router]);

  const exam = exams.find((item) => item.id === profile?.activeExamId);
  const todayCount = attempts.reduce((total, attempt) => {
    const date = asDate(attempt.createdAt);
    if (!date) return total;
    const now = new Date();
    const isToday = date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth() && date.getDate() === now.getDate();
    return total + (isToday ? Number(attempt.questionCount || 0) : 0);
  }, 0);
  const dailyGoal = Math.max(1, Number(profile?.dailyMcqGoal || 30));
  const dailyPercent = Math.min(100, Math.round((todayCount / dailyGoal) * 100));
  const completedMaterials = materials.filter((item) => item.complete).length;
  const targetDate = profile?.targetExamDate ? new Date(profile.targetExamDate + (profile.targetExamDate.length === 10 ? 'T00:00:00' : '')) : null;
  const daysLeft = targetDate && !Number.isNaN(targetDate.getTime())
    ? Math.max(0, Math.ceil((new Date(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate()).getTime() - new Date(new Date().getFullYear(), new Date().getMonth(), new Date().getDate()).getTime()) / 86400000))
    : null;
  const nextSubject = useMemo(() => exam?.subjects?.length
    ? [...exam.subjects].sort((a, b) => (b.weight || 0) - (a.weight || 0))[0]
    : null, [exam]);
  const averageAccuracy = attempts.length
    ? Math.round(attempts.reduce((sum, attempt) => sum + Number(attempt.accuracy || 0), 0) / attempts.length)
    : null;

  if (loading) return <main className="mx-auto max-w-6xl px-4 py-10"><div className="animate-pulse space-y-5"><div className="h-8 w-48 rounded bg-slate-200 dark:bg-slate-800" /><div className="h-40 rounded-3xl bg-slate-200 dark:bg-slate-800" /><div className="grid gap-4 sm:grid-cols-3"><div className="h-28 rounded-2xl bg-slate-200 dark:bg-slate-800" /><div className="h-28 rounded-2xl bg-slate-200 dark:bg-slate-800" /><div className="h-28 rounded-2xl bg-slate-200 dark:bg-slate-800" /></div></div></main>;

  return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 pb-28 md:py-9">
      <header className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-brand text-white"><GraduationCap size={23} /></div>
          <div><p className="text-sm font-bold tracking-tight text-brand">ROADMAP TO SUCCESS</p><p className="text-xs text-slate-500">Your preparation workspace</p></div>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/settings" aria-label="Settings" className="rounded-xl border border-slate-200 p-2.5 text-slate-600 hover:bg-slate-100 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-900"><Settings2 size={18}/></Link>
          <button aria-label="Sign out" className="rounded-xl border border-slate-200 p-2.5 text-slate-600 hover:bg-slate-100 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-900" onClick={() => void signOut(auth)}><LogOut size={18}/></button>
        </div>
      </header>

      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div><p className="text-sm font-medium text-slate-500">YOUR LEARNING JOURNEY</p><h1 className="mt-1 text-3xl font-bold tracking-tight sm:text-4xl">Welcome back{profile?.fullName ? `, ${profile.fullName.split(' ')[0]}` : ''}!</h1><p className="mt-2 text-sm text-slate-500">Small, consistent steps make a successful preparation.</p></div>
        <Link href="/roadmap" className="inline-flex items-center justify-center gap-2 self-start rounded-xl bg-brand px-4 py-3 text-sm font-semibold text-white shadow-sm hover:opacity-90 sm:self-auto"><Sparkles size={17}/> View my AI roadmap <ArrowRight size={16}/></Link>
      </section>

      {error && <section role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300">{error} Your saved information has not been changed.</section>}

      <section className="overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-700 via-indigo-600 to-violet-600 p-5 text-white shadow-lg shadow-indigo-900/10 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-indigo-100"><Target size={15}/> Active exam</div>
            <h2 className="mt-3 text-2xl font-bold leading-tight sm:text-3xl">{exam?.name || 'Choose your target exam'}</h2>
            <p className="mt-2 max-w-xl text-sm leading-6 text-indigo-100">{exam?.description || 'Select an exam in Settings to personalize your preparation.'}</p>
          </div>
          <Link href="/settings" className="rounded-xl border border-white/30 bg-white/10 px-3 py-2 text-sm font-semibold hover:bg-white/20">Change exam</Link>
        </div>
        <div className="mt-6 grid gap-3 border-t border-white/20 pt-4 sm:grid-cols-2">
          <div className="flex items-center gap-3"><CalendarDays size={19} className="text-indigo-100"/><div><p className="text-xs text-indigo-100">Target exam date</p><p className="text-sm font-semibold">{formatDate(profile?.targetExamDate)}</p></div></div>
          <div className="flex items-center gap-3"><Clock3 size={19} className="text-indigo-100"/><div><p className="text-xs text-indigo-100">Countdown</p><p className="text-sm font-semibold">{daysLeft === null ? 'Set your exam date' : daysLeft === 0 ? 'Exam day' : `${daysLeft} days remaining`}</p></div></div>
        </div>
      </section>

      <section className="grid gap-3 sm:grid-cols-3">
        <article className="card flex items-start justify-between gap-3"><div><p className="text-sm text-slate-500">Daily MCQ goal</p><p className="mt-2 text-3xl font-bold tabular-nums">{todayCount}<span className="text-lg font-medium text-slate-400"> / {dailyGoal}</span></p><p className="mt-1 text-xs text-slate-500">Questions recorded today</p></div><div className="rounded-xl bg-indigo-50 p-3 text-indigo-600 dark:bg-indigo-950/50 dark:text-indigo-300"><Target size={21}/></div></article>
        <article className="card flex items-start justify-between gap-3"><div><p className="text-sm text-slate-500">Study materials done</p><p className="mt-2 text-3xl font-bold tabular-nums">{completedMaterials}</p><p className="mt-1 text-xs text-slate-500">Saved completed materials</p></div><div className="rounded-xl bg-emerald-50 p-3 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-300"><CheckCircle2 size={21}/></div></article>
        <article className="card flex items-start justify-between gap-3"><div><p className="text-sm text-slate-500">Practice history</p><p className="mt-2 text-3xl font-bold tabular-nums">{attempts.length}</p><p className="mt-1 text-xs text-slate-500">Saved attempts · {averageAccuracy === null ? 'No accuracy yet' : `${averageAccuracy}% average accuracy`}</p></div><div className="rounded-xl bg-amber-50 p-3 text-amber-600 dark:bg-amber-950/50 dark:text-amber-300"><Brain size={21}/></div></article>
      </section>

      <section className="card space-y-3">
        <div className="flex items-center justify-between gap-3"><div><h2 className="font-bold">Today&apos;s target</h2><p className="mt-1 text-xs text-slate-500">Progress is calculated from your saved question attempts.</p></div><span className="text-lg font-bold tabular-nums text-brand">{dailyPercent}%</span></div>
        <div className="h-3 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"><div className="h-full rounded-full bg-brand transition-all" style={{ width: `${dailyPercent}%` }}/></div>
        <p className="text-xs text-slate-500">{todayCount >= dailyGoal ? 'Daily goal achieved. Excellent work!' : `${Math.max(0, dailyGoal - todayCount)} more questions to reach today’s goal.`}</p>
      </section>

      <section className="space-y-3">
        <div><h2 className="text-xl font-bold">Pick up where you left off</h2><p className="mt-1 text-sm text-slate-500">Jump straight into your next preparation activity.</p></div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Link href="/study" className="card group transition hover:-translate-y-0.5 hover:border-brand/40"><div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-50 text-sky-600 dark:bg-sky-950/50 dark:text-sky-300"><BookOpen size={21}/></div><h3 className="mt-4 font-bold">Study</h3><p className="mt-1 text-sm text-slate-500">Learn and complete your study materials.</p><span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-brand">Open Study <ArrowRight size={15}/></span></Link>
          <Link href="/practice" className="card group transition hover:-translate-y-0.5 hover:border-brand/40"><div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-50 text-violet-600 dark:bg-violet-950/50 dark:text-violet-300"><Brain size={21}/></div><h3 className="mt-4 font-bold">Practice</h3><p className="mt-1 text-sm text-slate-500">Solve MCQs and learn from explanations.</p><span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-brand">Start practice <ArrowRight size={15}/></span></Link>
          <Link href="/mock" className="card group transition hover:-translate-y-0.5 hover:border-brand/40"><div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-300"><ClipboardList size={21}/></div><h3 className="mt-4 font-bold">Mock exam</h3><p className="mt-1 text-sm text-slate-500">Attempt a timed exam using its configured pattern.</p><span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-brand">Take a mock <ArrowRight size={15}/></span></Link>
          <Link href="/analytics" className="card group transition hover:-translate-y-0.5 hover:border-brand/40"><div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-300"><ChartNoAxesCombined size={21}/></div><h3 className="mt-4 font-bold">Progress</h3><p className="mt-1 text-sm text-slate-500">Review attempts, accuracy and mistakes.</p><span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-brand">View progress <ArrowRight size={15}/></span></Link>
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-5">
        <article className="card lg:col-span-3">
          <div className="flex items-center justify-between gap-3"><div><h2 className="font-bold">Your next study focus</h2><p className="mt-1 text-xs text-slate-500">Based on the selected exam catalogue.</p></div><BookOpen size={19} className="text-brand"/></div>
          {nextSubject ? <div className="mt-4 rounded-xl bg-slate-50 p-4 dark:bg-slate-800/70"><p className="text-xs font-semibold uppercase tracking-wide text-brand">Suggested subject</p><h3 className="mt-1 font-bold">{nextSubject.name}</h3><p className="mt-1 text-sm text-slate-500">{typeof nextSubject.weight === 'number' ? `${nextSubject.weight}% of the configured exam distribution` : 'Subject listed in your exam catalogue'}</p><Link href="/study" className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-brand">Explore study materials <ArrowRight size={15}/></Link></div> : <div className="mt-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-500 dark:bg-slate-800/70">No subject blueprint is configured for this exam yet. You can still explore Study, or review your exam settings.</div>}
        </article>
        <article className="card lg:col-span-2">
          <div className="flex items-center justify-between"><h2 className="font-bold">Recent activity</h2><Clock3 size={18} className="text-slate-400"/></div>
          {attempts.length ? <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">{attempts.slice(0, 3).map((attempt) => <div key={attempt.id} className="flex items-center justify-between gap-3 py-3"><div className="min-w-0"><p className="truncate text-sm font-semibold">{attempt.examName || attempt.examId || 'Practice attempt'}</p><p className="text-xs text-slate-500">{attempt.mode || 'Attempt'} · {asDate(attempt.createdAt)?.toLocaleDateString() || 'Saved attempt'}</p></div><span className="shrink-0 text-sm font-bold">{typeof attempt.accuracy === 'number' ? `${attempt.accuracy}%` : `${attempt.correct || 0}/${attempt.questionCount || 0}`}</span></div>)}</div> : <div className="mt-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-500 dark:bg-slate-800/70">Your saved attempts will appear here after you complete practice or a mock exam.</div>}
          <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3 text-sm dark:border-slate-800"><span className="text-slate-500">Questions in mistake bank</span><strong>{mistakeCount}</strong></div>
        </article>
      </section>
    </main>
  );
}
