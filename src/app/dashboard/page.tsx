'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { useRouter } from 'next/navigation';
import { auth, db } from '@/lib/firebase';
import { getExamCatalog, type Exam } from '@/lib/catalog';

type Profile = { fullName?: string; activeExamId?: string; description?: string };

export default function Dashboard() {
  const router = useRouter();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [exams, setExams] = useState<Exam[]>([]);

  useEffect(() => onAuthStateChanged(auth, async (user: User | null) => {
    if (!user) { router.replace('/login'); return; }
    const snapshot = await getDoc(doc(db, 'users', user.uid));
    if (!snapshot.exists()) { router.replace('/setup'); return; }
    setProfile(snapshot.data() as Profile);
    getExamCatalog().then(setExams).catch(console.error);
  }), [router]);

  const exam = exams.find((item) => item.id === profile?.activeExamId);
  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-8">
      <header className="flex items-center justify-between"><div><p className="text-sm font-bold text-brand">PREPPILOT</p><h1 className="mt-1 text-3xl font-bold">Hello{profile?.fullName ? ' ' + profile.fullName.split(' ')[0] : ''}!</h1><p className="mt-1 text-sm text-slate-500">Your exam preparation workspace.</p></div><button className="rounded-xl border px-3 py-2 text-sm" onClick={() => signOut(auth)}>Sign out</button></header>
      <section className="rounded-3xl bg-gradient-to-br from-indigo-600 to-brand p-7 text-white"><p className="text-xs font-bold tracking-widest">ACTIVE EXAM</p><h2 className="mt-3 text-2xl font-bold">{exam?.name || 'Select your exam'}</h2><p className="mt-2 text-sm text-white/80">{exam?.description || 'Choose an exam in settings.'}</p><div className="mt-5 flex flex-wrap gap-3"><Link className="rounded-xl bg-white px-4 py-3 text-sm font-bold text-brand" href="/study">Study Hub</Link><Link className="rounded-xl border border-white/50 px-4 py-3 text-sm font-bold" href="/mock">Mock Exam</Link></div></section>
      <div className="grid gap-4 sm:grid-cols-2"><Link className="card" href="/practice"><h3 className="font-bold">Practice MCQs</h3><p className="mt-2 text-sm text-slate-500">Subject-wise practice with explanations.</p></Link><Link className="card" href="/analytics"><h3 className="font-bold">Analytics & Mistake Bank</h3><p className="mt-2 text-sm text-slate-500">Review attempts and weak areas.</p></Link><Link className="card block" href="/roadmap"><h3 className="font-bold">AI Study Roadmap</h3><p className="mt-2 text-sm text-slate-500">Generate a personalized five-stage preparation plan.</p></Link></div>
    </main>
  );
}