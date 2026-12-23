'use client';

import { useEffect, useMemo, useState } from 'react';
import { collection, doc, getDoc, getDocs, query, serverTimestamp, setDoc, where } from 'firebase/firestore';
import { BookOpen, CheckCircle2, ChevronRight, Clock3, FileText, GraduationCap, Loader2, Search, Sparkles, Target } from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { auth, db } from '@/lib/firebase';
import { getExamCatalog, type Exam, type Subject } from '@/lib/catalog';

type StudyMaterial = {
  id: string;
  examId: string;
  subjectId?: string;
  subjectName?: string;
  topic?: string;
  topicId?: string;
  title: string;
  content: string;
  source?: string;
  estimatedMinutes?: number;
};

type GeneratedPack = {
  id: string;
  title: string;
  content: string;
  subjectName: string;
  topicName: string;
};

function slug(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 70) || 'overview';
}

export default function Study() {
  const { user, loading: authLoading } = useAuth();
  const [exams, setExams] = useState<Exam[]>([]);
  const [examId, setExamId] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [selectedTopic, setSelectedTopic] = useState('');
  const [materials, setMaterials] = useState<StudyMaterial[]>([]);
  const [done, setDone] = useState<Record<string, boolean>>({});
  const [activeMaterialId, setActiveMaterialId] = useState('');
  const [generatedPack, setGeneratedPack] = useState<GeneratedPack | null>(null);
  const [searchText, setSearchText] = useState('');
  const [loading, setLoading] = useState(true);
  const [materialsLoading, setMaterialsLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [savingId, setSavingId] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let mounted = true;
    if (authLoading) return;
    if (!user) {
      setLoading(false);
      return;
    }
    async function initialize() {
      try {
        const [catalog, profileSnapshot, progressSnapshot] = await Promise.all([
          getExamCatalog(),
          getDoc(doc(db, 'users', user!.uid)),
          getDocs(collection(db, 'users', user!.uid, 'materialProgress')),
        ]);
        if (!mounted) return;
        setExams(catalog);
        const profile = profileSnapshot.exists() ? profileSnapshot.data() : {};
        const preferredExam = typeof profile.activeExamId === 'string' ? profile.activeExamId : '';
        setExamId(catalog.some((item) => item.id === preferredExam) ? preferredExam : (catalog[0]?.id || ''));
        const progress: Record<string, boolean> = {};
        progressSnapshot.docs.forEach((item) => { progress[item.id] = Boolean(item.data().complete); });
        setDone(progress);
      } catch {
        if (mounted) setError('We could not load your study profile. Please refresh the page.');
      } finally {
        if (mounted) setLoading(false);
      }
    }
    void initialize();
    return () => { mounted = false; };
  }, [user, authLoading]);

  const activeExam = exams.find((item) => item.id === examId);
  const subjects: Subject[] = activeExam?.subjects || [];
  const activeSubject = subjects.find((item) => item.id === subjectId);

  useEffect(() => {
    if (!activeExam) return;
    if (!activeExam.subjects?.some((item) => item.id === subjectId)) {
      setSubjectId(activeExam.subjects?.[0]?.id || '');
      setSelectedTopic('');
      setActiveMaterialId('');
      setGeneratedPack(null);
    }
  }, [activeExam, subjectId]);

  useEffect(() => {
    if (!examId || !user) return;
    let mounted = true;
    setMaterialsLoading(true);
    setMaterials([]);
    setActiveMaterialId('');
    void getDocs(query(collection(db, 'studyMaterials'), where('examId', '==', examId)))
      .then((snapshot) => {
        if (!mounted) return;
        setMaterials(snapshot.docs.map((item) => ({ id: item.id, ...item.data() } as StudyMaterial)));
      })
      .catch(() => {
        if (mounted) setError('Saved study materials could not be loaded. You can still generate an AI study pack.');
      })
      .finally(() => { if (mounted) setMaterialsLoading(false); });
    return () => { mounted = false; };
  }, [examId, user]);

  const visibleMaterials = useMemo(() => {
    const term = searchText.trim().toLowerCase();
    return materials.filter((item) => {
      const matchesSubject = !subjectId || item.subjectId === subjectId;
      const matchesSearch = !term || [item.title, item.content, item.topic, item.subjectName, item.source]
        .some((value) => String(value || '').toLowerCase().includes(term));
      return matchesSubject && matchesSearch;
    });
  }, [materials, subjectId, searchText]);

  const activeMaterial = visibleMaterials.find((item) => item.id === activeMaterialId);
  const completedCount = materials.filter((item) => done[item.id]).length;
  const topicCount = subjects.reduce((total, item) => total + (item.topics?.length || 0), 0);

  async function toggleComplete(id: string) {
    if (!user || savingId) return;
    const nextValue = !done[id];
    setSavingId(id);
    setError('');
    try {
      await setDoc(doc(db, 'users', user.uid, 'materialProgress', id), {
        complete: nextValue,
        updatedAt: serverTimestamp(),
      }, { merge: true });
      setDone((current) => ({ ...current, [id]: nextValue }));
    } catch {
      setError('Your completion status could not be saved. Please try again.');
    } finally {
      setSavingId('');
    }
  }

  async function generateStudyPack() {
    if (!auth.currentUser || !activeExam) {
      setError('Please sign in again before generating a study pack.');
      return;
    }
    if (!activeSubject) {
      setError('Choose a subject first so the study pack matches your exam.');
      return;
    }
    setGenerating(true);
    setError('');
    setGeneratedPack(null);
    setActiveMaterialId('');
    try {
      const token = await auth.currentUser.getIdToken();
      const topicName = selectedTopic || 'Complete subject overview';
      const prompt = [
        'Create a useful, accurate study pack for a learner preparing for a competitive examination.',
        'Exam: ' + activeExam.name + '.',
        'Subject: ' + activeSubject.name + '.',
        'Topic: ' + topicName + '.',
        'Relevant syllabus topics: ' + (activeSubject.topics || []).join('; ') + '.',
        'Write approximately 500-700 words using clear headings and concise explanations.',
        'Include: learning objectives, core concepts, important definitions, formulas or facts where relevant, one worked example where useful, common mistakes, and a short revision checklist.',
        'Keep the content at the appropriate level for the selected exam. Do not invent an official syllabus, exam pattern, past-paper claim, or source citation. Clearly state when a detail depends on the official syllabus.',
      ].join('\n');
      const response = await fetch('/api/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
        body: JSON.stringify({ task: 'study-pack', prompt }),
      });
      const data = await response.json() as { error?: string; content?: string };
      if (!response.ok) throw new Error(data.error || 'The AI study pack could not be generated.');
      const content = String(data.content || '').trim();
      if (content.length < 80) throw new Error('The AI returned an incomplete study pack. Please try again.');
      const id = 'ai-pack-' + slug(examId + '-' + subjectId + '-' + topicName);
      setGeneratedPack({ id, title: topicName + ' — Study Pack', content, subjectName: activeSubject.name, topicName });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'The AI study pack could not be generated.');
    } finally {
      setGenerating(false);
    }
  }

  if (loading || authLoading) {
    return <main className="mx-auto max-w-6xl space-y-5 px-4 py-8"><div className="h-8 w-40 animate-pulse rounded bg-slate-200 dark:bg-slate-800" /><div className="h-40 animate-pulse rounded-3xl bg-slate-200 dark:bg-slate-800" /><div className="grid gap-4 sm:grid-cols-2"><div className="h-36 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" /><div className="h-36 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" /></div></main>;
  }

  return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 pb-28 md:py-9">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm font-bold tracking-wide text-brand">YOUR LEARNING LIBRARY</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight sm:text-4xl">Study Hub</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">Explore your exam subjects, revise key topics, and build focused study notes with AI.</p>
        </div>
        <div className="flex items-center gap-2 rounded-xl bg-brand/10 px-3 py-2 text-sm font-semibold text-brand">
          <GraduationCap size={18} /> Exam-focused learning
        </div>
      </header>

      {error && <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300">{error}</div>}

      <section className="overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-700 via-indigo-600 to-violet-600 p-5 text-white shadow-lg shadow-indigo-900/10 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-indigo-100"><Target size={15} /> Your selected exam</div>
            <h2 className="mt-3 text-2xl font-bold sm:text-3xl">{activeExam?.name || 'Select an examination'}</h2>
            <p className="mt-2 text-sm leading-6 text-indigo-100">{activeExam?.description || 'Choose an exam to see its subjects and learning topics.'}</p>
          </div>
          <div className="min-w-52">
            <label htmlFor="study-exam" className="mb-1 block text-xs font-semibold text-indigo-100">Change exam</label>
            <select id="study-exam" className="w-full rounded-xl border border-white/30 bg-white/10 px-3 py-2.5 text-sm font-semibold text-white outline-none [&>option]:text-slate-900" value={examId} onChange={(event) => setExamId(event.target.value)}>
              {exams.map((exam) => <option key={exam.id} value={exam.id}>{exam.name}</option>)}
            </select>
          </div>
        </div>
        <div className="mt-6 grid grid-cols-2 gap-3 border-t border-white/20 pt-4 sm:grid-cols-3">
          <div><p className="text-xs text-indigo-100">Subjects</p><p className="mt-1 text-2xl font-bold tabular-nums">{subjects.length}</p></div>
          <div><p className="text-xs text-indigo-100">Syllabus topics</p><p className="mt-1 text-2xl font-bold tabular-nums">{topicCount}</p></div>
          <div className="col-span-2 sm:col-span-1"><p className="text-xs text-indigo-100">Materials completed</p><p className="mt-1 text-2xl font-bold tabular-nums">{completedCount} / {materials.length}</p></div>
        </div>
      </section>

      <section className="grid gap-5 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.5fr)]">
        <aside className="space-y-4">
          <div className="card space-y-3">
            <div className="flex items-center justify-between"><h2 className="font-bold">1. Choose a subject</h2><BookOpen size={18} className="text-brand" /></div>
            {subjects.length ? <div className="space-y-2">
              {subjects.map((subject) => (
                <button key={subject.id} onClick={() => { setSubjectId(subject.id); setSelectedTopic(''); setActiveMaterialId(''); setGeneratedPack(null); }} className={'flex w-full items-center justify-between gap-3 rounded-xl border p-3 text-left transition ' + (subjectId === subject.id ? 'border-brand bg-brand/5' : 'border-slate-200 hover:border-brand/40 dark:border-slate-700')}>
                  <span className="min-w-0"><span className="block text-sm font-semibold">{subject.name}</span><span className="mt-1 block text-xs text-slate-500">{subject.topics?.length || 0} syllabus topics{typeof subject.weight === 'number' ? ' · ' + subject.weight + '% exam weight' : ''}</span></span>
                  <ChevronRight size={17} className={subjectId === subject.id ? 'shrink-0 text-brand' : 'shrink-0 text-slate-400'} />
                </button>
              ))}
            </div> : <p className="rounded-xl bg-slate-50 p-3 text-sm text-slate-500 dark:bg-slate-800">No subject breakdown is configured for this exam yet. Choose an exam with a defined subject catalogue or add its syllabus first.</p>}
          </div>

          <div className="card space-y-3">
            <div className="flex items-center justify-between"><h2 className="font-bold">2. Select a topic</h2><FileText size={18} className="text-brand" /></div>
            {activeSubject?.topics?.length ? <div className="flex flex-wrap gap-2">
              <button onClick={() => setSelectedTopic('')} className={'rounded-full px-3 py-2 text-xs font-semibold ' + (!selectedTopic ? 'bg-brand text-white' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300')}>All topics</button>
              {activeSubject.topics.map((topic) => <button key={topic} onClick={() => { setSelectedTopic(topic); setGeneratedPack(null); setActiveMaterialId(''); }} className={'rounded-full px-3 py-2 text-left text-xs font-semibold ' + (selectedTopic === topic ? 'bg-brand text-white' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300')}>{topic}</button>)}
            </div> : <p className="text-sm text-slate-500">Topic details are not available for this subject yet. You can still generate a subject overview.</p>}
          </div>
        </aside>

        <div className="space-y-4">
          <section className="card space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div><h2 className="font-bold">3. Your study materials</h2><p className="mt-1 text-xs text-slate-500">Saved resources for the selected exam and subject.</p></div>
              <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">{visibleMaterials.length} resources</span>
            </div>
            <div className="relative">
              <Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input className="input pl-10" placeholder="Search notes and topics..." value={searchText} onChange={(event) => setSearchText(event.target.value)} />
            </div>
            {materialsLoading ? <div className="flex items-center gap-2 py-5 text-sm text-slate-500"><Loader2 size={17} className="animate-spin" /> Loading your study library...</div>
              : visibleMaterials.length ? <div className="space-y-2">
                {visibleMaterials.map((material) => <button key={material.id} onClick={() => { setActiveMaterialId(material.id); setGeneratedPack(null); }} className={'flex w-full items-center justify-between gap-3 rounded-xl border p-3 text-left ' + (activeMaterialId === material.id ? 'border-brand bg-brand/5' : 'border-slate-200 hover:border-brand/40 dark:border-slate-700')}>
                  <span className="min-w-0"><span className="flex items-center gap-2 text-sm font-semibold">{material.title}{done[material.id] && <CheckCircle2 size={15} className="shrink-0 text-emerald-600" />}</span><span className="mt-1 block truncate text-xs text-slate-500">{material.subjectName || activeSubject?.name || 'Study material'}{material.topic ? ' · ' + material.topic : ''}</span></span>
                  <ChevronRight size={17} className="shrink-0 text-slate-400" />
                </button>)}
              </div>
              : <div className="rounded-2xl border border-dashed border-slate-300 p-5 text-center dark:border-slate-700">
                <BookOpen size={25} className="mx-auto text-slate-400" />
                <h3 className="mt-3 font-semibold">No saved notes yet</h3>
                <p className="mx-auto mt-1 max-w-sm text-sm leading-6 text-slate-500">Your library is ready for curated materials. Generate a topic-focused study pack below to start revising.</p>
              </div>}
          </section>

          {activeMaterial && <article className="card space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div><p className="text-xs font-bold uppercase tracking-wide text-brand">Study material</p><h2 className="mt-1 text-xl font-bold">{activeMaterial.title}</h2><p className="mt-1 text-xs text-slate-500">{activeMaterial.subjectName || activeSubject?.name || 'Study resource'}{activeMaterial.source ? ' · ' + activeMaterial.source : ''}</p></div>
              {typeof activeMaterial.estimatedMinutes === 'number' && <span className="flex items-center gap-1 text-xs text-slate-500"><Clock3 size={14} /> {activeMaterial.estimatedMinutes} min</span>}
            </div>
            <div className="whitespace-pre-wrap text-sm leading-7 text-slate-700 dark:text-slate-300">{activeMaterial.content}</div>
            <button className="btn w-full sm:w-auto" disabled={savingId === activeMaterial.id} onClick={() => void toggleComplete(activeMaterial.id)}>{savingId === activeMaterial.id ? 'Saving...' : done[activeMaterial.id] ? 'Mark as not completed' : 'Mark as completed'}</button>
          </article>}

          {generatedPack && <article className="card space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div><div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-brand"><Sparkles size={15} /> AI-generated study pack</div><h2 className="mt-2 text-xl font-bold">{generatedPack.title}</h2><p className="mt-1 text-xs text-slate-500">{generatedPack.subjectName} · {generatedPack.topicName}</p></div>
              <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700 dark:bg-amber-950/40 dark:text-amber-300">AI content · review carefully</span>
            </div>
            <div className="whitespace-pre-wrap text-sm leading-7 text-slate-700 dark:text-slate-300">{generatedPack.content}</div>
            <button className="btn w-full sm:w-auto" disabled={savingId === generatedPack.id} onClick={() => void toggleComplete(generatedPack.id)}>{savingId === generatedPack.id ? 'Saving...' : done[generatedPack.id] ? 'Mark as not completed' : 'Mark as completed'}</button>
            <p className="text-xs text-slate-500">This generated pack is shown for this session. Its completion status is saved to your account; the generated text is not stored as an official resource.</p>
          </article>}

          <section className="overflow-hidden rounded-2xl border border-indigo-200 bg-indigo-50/70 p-5 dark:border-indigo-900 dark:bg-indigo-950/30 sm:p-6">
            <div className="flex items-start gap-3">
              <div className="rounded-xl bg-white p-2.5 text-indigo-600 shadow-sm dark:bg-slate-900 dark:text-indigo-300"><Sparkles size={21} /></div>
              <div className="min-w-0 flex-1"><h2 className="font-bold text-slate-900 dark:text-white">Create an AI study pack</h2><p className="mt-1 text-sm leading-6 text-slate-600 dark:text-slate-300">Generate clear revision notes for {selectedTopic ? '“' + selectedTopic + '”' : (activeSubject?.name || 'your selected subject')}. Includes key concepts, examples, common mistakes, and a revision checklist.</p>
                <button className="mt-4 inline-flex items-center justify-center gap-2 rounded-xl bg-brand px-4 py-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60" disabled={generating || !activeSubject} onClick={() => void generateStudyPack()}>{generating ? <><Loader2 size={17} className="animate-spin" /> Creating your study pack...</> : <><Sparkles size={17} /> Generate study pack</>}</button>
              </div>
            </div>
          </section>
        </div>
      </section>
    </main>
  );
}
