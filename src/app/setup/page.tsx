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
  const [goal, setGoal] = useState(20);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      if (!currentUser) router.replace('/login');
      else { setUser(currentUser); setName(currentUser.displayName || ''); getExamCatalog().then(setExams).catch(console.error); }
    });
    return () => unsubscribe();
  }, [router]);

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user) return;
    await setDoc(doc(db, 'users', user.uid), {
      uid: user.uid, email: user.email, fullName: name, activeExamId: exam, examIds: [exam],
      targetExamDate: date, dailyMcqGoal: goal, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
    }, { merge: true });
    router.replace('/dashboard');
  }

  return <main className="mx-auto max-w-xl px-4 py-12"><section className="card"><p className="text-xs font-bold text-brand">ACCOUNT SETUP</p><h1 className="mt-2 text-2xl font-bold">Personalize your preparation</h1>
    <form className="mt-6 space-y-4" onSubmit={save}>
      <div><label className="label">Full name</label><input className="input" required value={name} onChange={(event) => setName(event.target.value)} /></div>
      <div><label className="label">Target exam</label><select className="input" value={exam} onChange={(event) => setExam(event.target.value)}>{exams.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</select></div>
      <div><label className="label">Target exam date</label><input className="input" type="date" value={date} onChange={(event) => setDate(event.target.value)} /></div>
      <div><label className="label">Daily MCQ goal</label><input className="input" type="number" min="1" max="500" value={goal} onChange={(event) => setGoal(Number(event.target.value))} /></div>
      <button className="btn w-full">Save and continue</button>
    </form>
  </section></main>;
}