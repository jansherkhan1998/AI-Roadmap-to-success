'use client';

import { useEffect, useMemo, useState } from 'react';
import { collection, doc, getDoc, getDocs, query, serverTimestamp, setDoc, where } from 'firebase/firestore';
import { useAuth } from '@/components/AuthProvider';
import { auth, db } from '@/lib/firebase';
import { getExamCatalog, type Exam, type Subject } from '@/lib/catalog';
import ExamSelector from '@/components/ExamSelector';

type Material = { id: string; examId: string; subjectId?: string; subjectName?: string; topic?: string; title: string; content: string; source?: string; estimatedMinutes?: number };
type Pack = { id: string; title: string; content: string; subjectName: string; topicName: string };
const slug = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 70) || 'overview';

export default function Study() {
  const { user, loading: authLoading } = useAuth();
  const [exams, setExams] = useState<Exam[]>([]);
  const [examId, setExamId] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [topic, setTopic] = useState('');
  const [materials, setMaterials] = useState<Material[]>([]);
  const [done, setDone] = useState<Record<string, boolean>>({});
  const [activeId, setActiveId] = useState('');
  const [pack, setPack] = useState<Pack | null>(null);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (authLoading || !user) return;
    void Promise.all([
      getExamCatalog(), getDoc(doc(db, 'users', user.uid)), getDocs(collection(db, 'users', user.uid, 'materialProgress')),
    ]).then(([catalog, profileSnap, progressSnap]) => {
      setExams(catalog);
      const preferred = profileSnap.data()?.activeExamId;
      setExamId(catalog.some((item) => item.id === preferred) ? preferred : catalog[0]?.id || '');
      const progress: Record<string, boolean> = {};
      progressSnap.forEach((item) => { progress[item.id] = Boolean(item.data().complete); });
      setDone(progress);
    }).catch(() => setError('Your study profile could not be loaded. Please refresh.')).finally(() => setLoading(false));
  }, [user, authLoading]);

  const exam = exams.find((item) => item.id === examId);
  const subjects: Subject[] = exam?.subjects || [];
  const subject = subjects.find((item) => item.id === subjectId);

  useEffect(() => {
    if (!exam) return;
    if (!exam.subjects.some((item) => item.id === subjectId)) setSubjectId(exam.subjects[0]?.id || '');
    setTopic(''); setActiveId(''); setPack(null);
  }, [exam, subjectId]);

  useEffect(() => {
    if (!examId || !user) return;
    void getDocs(query(collection(db, 'studyMaterials'), where('examId', '==', examId)))
      .then((snap) => setMaterials(snap.docs.map((item) => ({ id: item.id, ...item.data() } as Material))))
      .catch(() => setError('Saved study materials could not be loaded. AI study packs remain available.'));
  }, [examId, user]);

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    return materials.filter((item) => (!subjectId || item.subjectId === subjectId) && (!term || `${item.title} ${item.content} ${item.topic || ''}`.toLowerCase().includes(term)));
  }, [materials, subjectId, search]);
  const active = visible.find((item) => item.id === activeId);

  async function toggle(id: string) {
    if (!user) return;
    const next = !done[id];
    await setDoc(doc(db, 'users', user.uid, 'materialProgress', id), { complete: next, updatedAt: serverTimestamp() }, { merge: true })
      .then(() => setDone((current) => ({ ...current, [id]: next })))
      .catch(() => setError('Completion status could not be saved.'));
  }

  async function generate() {
    if (!auth.currentUser || !exam || !subject) { setError('Choose an exam and subject first.'); return; }
    setBusy(true); setError(''); setPack(null); setActiveId('');
    try {
      const topicName = topic || 'Complete subject overview';
      const prompt = `Create a 500-700 word study pack for ${exam.name}, subject ${subject.name}, topic ${topicName}. Syllabus topics: ${(subject.topics || []).join('; ')}. Include objectives, concepts, formulas or facts where relevant, one worked example, common mistakes, and a revision checklist. Do not invent an official syllabus, pattern, past-paper claim, or citation. State when details depend on the official syllabus.`;
      const token = await auth.currentUser.getIdToken();
      const response = await fetch('/api/ai', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ task: 'study-pack', prompt }) });
      const data = await response.json() as { content?: string; error?: string };
      if (!response.ok || !data.content) throw new Error(data.error || 'Study pack generation failed.');
      setPack({ id: `ai-pack-${slug(examId + '-' + subjectId + '-' + topicName)}`, title: `${topicName} — Study Pack`, content: data.content, subjectName: subject.name, topicName });
    } catch (caught) { setError(caught instanceof Error ? caught.message : 'Study pack generation failed.'); }
    finally { setBusy(false); }
  }

  if (loading || authLoading) return <main className="p-8 text-sm text-slate-500">Loading your study library…</main>;

  return <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 pb-28">
    <header><p className="text-sm font-bold text-brand">YOUR LEARNING LIBRARY</p><h1 className="text-3xl font-bold">Study Hub</h1><p className="mt-2 text-sm text-slate-500">Explore exam subjects, revise topics, and build focused notes.</p></header>
    {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    <section className="card"><ExamSelector exams={exams} value={examId} onChange={setExamId} label="Study exam" id="study-exam" /></section>
    <div className="grid gap-5 lg:grid-cols-3">
      <aside className="space-y-4">
        <section className="card space-y-2"><h2 className="font-bold">Subjects</h2>{subjects.length ? subjects.map((item) => <button key={item.id} type="button" onClick={() => setSubjectId(item.id)} className={`block w-full rounded-xl border p-3 text-left text-sm ${subjectId === item.id ? 'border-brand bg-brand/5' : 'border-slate-200 dark:border-slate-700'}`}>{item.name}<span className="mt-1 block text-xs text-slate-500">{item.topics?.length || 0} topics</span></button>) : <p className="text-sm text-slate-500">No subjects configured yet.</p>}</section>
        <section className="card"><h2 className="font-bold">Topics</h2><div className="mt-3 flex flex-wrap gap-2"><button type="button" className="btn btn-secondary" onClick={() => setTopic('')}>All topics</button>{(subject?.topics || []).map((item) => <button key={item} type="button" onClick={() => setTopic(item)} className={`rounded-full px-3 py-2 text-xs font-semibold ${topic === item ? 'bg-brand text-white' : 'bg-slate-100 dark:bg-slate-800'}`}>{item}</button>)}</div></section>
      </aside>
      <div className="space-y-4 lg:col-span-2">
        <section className="card space-y-3">
          <div className="flex items-center justify-between"><h2 className="font-bold">Saved materials</h2><span className="text-xs text-slate-500">{visible.length} resources</span></div>
          <label className="label" htmlFor="study-search">Search materials</label><input id="study-search" className="input" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search notes and topics" />
          {visible.map((item) => <button key={item.id} type="button" onClick={() => { setActiveId(item.id); setPack(null); }} className={`block w-full rounded-xl border p-3 text-left ${activeId === item.id ? 'border-brand bg-brand/5' : 'border-slate-200 dark:border-slate-700'}`}><b className="text-sm">{item.title}</b>{done[item.id] && <span className="ml-2 text-xs text-emerald-600">Completed</span>}<span className="block text-xs text-slate-500">{item.subjectName || subject?.name}{item.topic ? ` · ${item.topic}` : ''}</span></button>)}
          {!visible.length && <p className="text-sm text-slate-500">No saved notes match this selection. You can generate a study pack below.</p>}
        </section>
        {active && <article className="card space-y-4"><h2 className="text-xl font-bold">{active.title}</h2><p className="whitespace-pre-wrap text-sm leading-7">{active.content}</p><button type="button" className="btn" onClick={() => void toggle(active.id)}>{done[active.id] ? 'Mark as not completed' : 'Mark as completed'}</button></article>}
        {pack && <article className="card space-y-4"><p className="text-xs font-bold text-amber-700">AI content · review carefully</p><h2 className="text-xl font-bold">{pack.title}</h2><p className="whitespace-pre-wrap text-sm leading-7">{pack.content}</p><button type="button" className="btn" onClick={() => void toggle(pack.id)}>{done[pack.id] ? 'Mark as not completed' : 'Mark as completed'}</button></article>}
        <section className="card"><h2 className="font-bold">Create an AI study pack</h2><p className="mt-1 text-sm text-slate-500">Generate labelled revision notes for the selected subject or topic.</p><button type="button" className="btn mt-4" disabled={busy || !subject} onClick={() => void generate()}>{busy ? 'Creating study pack…' : 'Generate study pack'}</button></section>
      </div>
    </div>
  </main>;
}
