'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db } from '@/lib/firebase';
import { getExamCatalog, type Exam } from '@/lib/catalog';

export default function Setup() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [exams, setExams] = useState<Exam[]>([]);
  const [name, setName] = useState('');
  const [exam, setExam] = useState('tesco-etea');
  const [date, setDate] = useState('');
  const [goal, setGoal] = useState(30);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (!currentUser) { router.replace('/login'); return; }
      if (!active) return;
      setUser(currentUser);
      setName(currentUser.displayName || '');
      try {
        const catalog = await getExamCatalog();
        if (!active) return;
        setExams(catalog);
        if (!catalog.some((item) => item.id === 'tesco-etea') && catalog[0]) setExam(catalog[0].id);
      } catch {
        if (active) setError('We could not load the exam list. You can still select a starter exam and try again.');
      } finally { if (active) setLoading(false); }
    });
    return () => { active = false; unsubscribe(); };
  }, [router]);

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user) { setError('Your sign-in session is missing. Please sign in again.'); return; }
    if (!name.trim() || !exam || !Number.isInteger(goal) || goal < 1 || goal > 500) {
      setError('Enter your name, select an exam, and choose a daily goal between 1 and 500.'); return;
    }
    setSaving(true); setError('');
    try {
      await setDoc(doc(db, 'users', user.uid), {
        uid: user.uid, email: user.email, fullName: name.trim(), activeExamId: exam, examIds: [exam],
        targetExamDate: date || null, dailyMcqGoal: goal,
        ...(user.metadata.creationTime ? { createdAt: new Date(user.metadata.creationTime) } : {}),
        updatedAt: serverTimestamp(),
      }, { merge: true });
      router.replace('/dashboard');
    } catch (caught) {
      console.error('Account setup save failed.', caught);
      const code = caught && typeof caught === 'object' && 'code' in caught ? String(caught.code) : '';
      setError(code === 'permission-denied'
        ? 'Firebase denied saving your profile. Please check your Firestore user-profile rules.'
        : 'We could not save your setup. Check your internet connection and try again.');
    } finally { setSaving(false); }
  }

  return <main className="mx-auto max-w-xl px-4 py-12"><section className="card"><p className="text-xs font-bold text-brand">ACCOUNT SETUP</p><h1 className="mt-2 text-2xl font-bold">Personalize your preparation</h1>
    <form className="mt-6 space-y-4" onSubmit={save}>
      <div><label className="label">Full name</label><input className="input" required value={name} onChange={(event) => setName(event.target.value)} /></div>
      <div><label className="label">Target exam</label><select className="input" required disabled={loading || exams.length === 0} value={exam} onChange={(event) => setExam(event.target.value)}><option value="" disabled>{loading ? 'Loading exams…' : 'Select your target exam'}</option>{exams.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</select>{!loading && exams.length === 0 && <p className="mt-1 text-sm text-red-600">No exams are available. Please refresh and try again.</p>}</div>
      <div><label className="label">Target exam date</label><input className="input" type="date" min={new Date().toISOString().slice(0,10)} value={date} onChange={(event) => setDate(event.target.value)} /></div>
      <div><label className="label">Daily MCQ goal</label><input className="input" type="number" min="1" max="500" required value={goal} onChange={(event) => setGoal(Number(event.target.value))} /></div>
      {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950/30 dark:text-red-300">{error}</p>}
      <button className="btn w-full" disabled={loading || saving || exams.length === 0}>{saving ? 'Saving…' : 'Save and continue'}</button>
    </form>
  </section></main>;
}
