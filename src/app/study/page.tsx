'use client';
import { useEffect, useState } from 'react';
import { collection, getDocs, getDoc, doc, query, where, setDoc, serverTimestamp } from 'firebase/firestore';
import { useAuth } from '@/components/AuthProvider';
import { db } from '@/lib/firebase';
import { getExamCatalog, type Exam } from '@/lib/catalog';

type StudyMaterial = { id: string; examId: string; subjectName?: string; subjectId?: string; title: string; content: string };

export default function Study() {
  const { user } = useAuth();
  const [examId, setExamId] = useState('tesco-etea');
  const [items, setItems] = useState<StudyMaterial[]>([]);
  const [done, setDone] = useState<Record<string, boolean>>({});
  const [exams, setExams] = useState<Exam[]>([]);

  useEffect(() => { getExamCatalog().then(setExams).catch(console.error); }, []);
  useEffect(() => {
    if (!user) return;
    getDoc(doc(db, 'users', user.uid)).then((snapshot) => {
      if (snapshot.exists() && snapshot.data().activeExamId) setExamId(snapshot.data().activeExamId);
    }).catch(console.error);
    getDocs(query(collection(db, 'users', user.uid, 'materialProgress'))).then((snapshot) => {
      const progress: Record<string, boolean> = {};
      snapshot.docs.forEach((item) => { progress[item.id] = Boolean(item.data().complete); });
      setDone(progress);
    }).catch(console.error);
  }, [user]);

  useEffect(() => {
    getDocs(query(collection(db, 'studyMaterials'), where('examId', '==', examId)))
      .then((snapshot) => setItems(snapshot.docs.map((item) => ({ id: item.id, ...item.data() } as StudyMaterial))))
      .catch(console.error);
  }, [examId]);

  async function toggle(id: string) {
    if (!user) return;
    const value = !done[id];
    setDone((current) => ({ ...current, [id]: value }));
    await setDoc(doc(db, 'users', user.uid, 'materialProgress', id), { complete: value, updatedAt: serverTimestamp() }, { merge: true });
  }

  return <main className="mx-auto max-w-5xl space-y-5 px-4 py-8"><p className="text-sm font-bold text-brand">STUDY HUB</p><h1 className="text-3xl font-bold">Revision materials</h1>
    <select className="input max-w-md" value={examId} onChange={(event) => setExamId(event.target.value)}>{exams.map((exam) => <option key={exam.id} value={exam.id}>{exam.name}</option>)}</select>
    <div className="grid gap-4 md:grid-cols-2">{items.map((material) => <article className="card" key={material.id}><div className="flex items-start justify-between gap-3"><div><p className="text-xs font-bold text-brand">{material.subjectName || material.subjectId}</p><h2 className="mt-1 font-bold">{material.title}</h2></div><input type="checkbox" checked={!!done[material.id]} onChange={() => void toggle(material.id)} aria-label="Mark completed" /></div><p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-slate-600 dark:text-slate-300">{material.content}</p></article>)}</div>
    {items.length === 0 && <div className="card text-sm text-slate-500">No study materials have been seeded for this exam yet. Add records to the Firestore studyMaterials collection.</div>}
  </main>;
}