'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db } from '@/lib/firebase';
import { getExamCatalog, type Exam } from '@/lib/catalog';

type Profile = { fullName?: string; activeExamId?: string; examIds?: string[]; targetExamDate?: string; dailyMcqGoal?: number };

export default function Settings() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [exams, setExams] = useState<Exam[]>([]);
  const [message, setMessage] = useState('');

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (!currentUser) { router.replace('/login'); return; }
      setUser(currentUser);
      const snapshot = await getDoc(doc(db, 'users', currentUser.uid));
      if (snapshot.exists()) setProfile(snapshot.data() as Profile);
      getExamCatalog().then(setExams).catch(console.error);
    });
    return () => unsubscribe();
  }, [router]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const savedTheme = localStorage.getItem('theme') || 'light';
    document.documentElement.classList.toggle('dark', savedTheme === 'dark');
  }, []);

  function changeTheme(value: 'light' | 'dark') {
    localStorage.setItem('theme', value);
    document.documentElement.classList.toggle('dark', value === 'dark');
  }

  async function save() {
    if (!user || !profile) return;
    await setDoc(doc(db, 'users', user.uid), {
      fullName: profile.fullName || '',
      activeExamId: profile.activeExamId || '',
      examIds: Array.from(new Set([...(profile.examIds || []), profile.activeExamId].filter((id): id is string => Boolean(id)))),
      targetExamDate: profile.targetExamDate || '',
      dailyMcqGoal: Number(profile.dailyMcqGoal || 20),
      updatedAt: serverTimestamp(),
    }, { merge: true });
    setMessage('Saved successfully.');
  }

  return <main className="mx-auto max-w-2xl space-y-5 px-4 py-8"><p className="text-sm font-bold text-brand">PREFERENCES</p><h1 className="text-3xl font-bold">Settings</h1>
    <section className="card space-y-4">
      <div><label className="label">Full name</label><input className="input" value={profile?.fullName || ''} onChange={(event) => setProfile((current) => current ? { ...current, fullName: event.target.value } : current)} /></div>
      <div><label className="label">Active exam</label><select className="input" value={profile?.activeExamId || 'tesco-etea'} onChange={(event) => setProfile((current) => current ? { ...current, activeExamId: event.target.value } : current)}>{exams.map((exam) => <option key={exam.id} value={exam.id}>{exam.name}</option>)}</select><p className="mt-1 text-xs text-slate-500">Changing the active exam does not alter another exam&apos;s saved pattern.</p></div>
      <div><label className="label">Target date</label><input className="input" type="date" value={profile?.targetExamDate || ''} onChange={(event) => setProfile((current) => current ? { ...current, targetExamDate: event.target.value } : current)} /></div>
      <div><label className="label">Daily MCQ goal</label><input className="input" type="number" min="1" max="500" value={profile?.dailyMcqGoal || 20} onChange={(event) => setProfile((current) => current ? { ...current, dailyMcqGoal: Number(event.target.value) } : current)} /></div>
      <div><label className="label">Appearance</label><div className="flex gap-2"><button className="rounded-xl border px-4 py-2 text-sm" onClick={() => changeTheme('light')}>Light</button><button className="rounded-xl border px-4 py-2 text-sm" onClick={() => changeTheme('dark')}>Dark</button></div></div>
      <button className="btn" onClick={() => void save()}>Save settings</button>{message && <p className="text-sm text-emerald-600">{message}</p>}
    </section>
  </main>;
}