'use client';
import { useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db } from '@/lib/firebase';
import { useRouter } from 'next/navigation';

type Profile = { activeExamId?: string; targetExamDate?: string; roadmap?: string };

export default function Roadmap() {
  const router = useRouter();
  const [uid, setUid] = useState('');
  const [profile, setProfile] = useState<Profile | null>(null);
  const [hours, setHours] = useState(3);
  const [level, setLevel] = useState('Beginner');
  const [roadmap, setRoadmap] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => onAuthStateChanged(auth, async (user) => {
    if (!user) { router.replace('/login'); return; }
    setUid(user.uid);
    const snapshot = await getDoc(doc(db, 'users', user.uid));
    if (snapshot.exists()) {
      const data = snapshot.data() as Profile;
      setProfile(data);
      setRoadmap(data.roadmap || '');
    }
  }), [router]);

  async function generate() {
    if (!uid || !profile) return;
    setBusy(true); setError('');
    try {
      const token = await auth.currentUser?.getIdToken();
      const prompt = 'Create a personalized competitive-exam preparation roadmap for ' + (profile.activeExamId || 'the selected exam') + '. Student level: ' + level + '. Daily study hours: ' + hours + '. Target date: ' + (profile.targetExamDate || 'not specified') + '. Structure the answer as five explicit stages: (1) Planning and diagnostic, (2) Content and concept generation, (3) Assessment and practice, (4) Review and weak-area correction, (5) Refinement and final revision. Include a practical weekly schedule, subject priorities and measurable milestones. Do not assume any official exam distribution except the configured TESCO ETEA distribution when the exam is tesco-etea. State any missing pattern information.';
      const response = await fetch('/api/ai', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token }, body: JSON.stringify({ task: 'study-pack', prompt }) });
      const data: { error?: string; content?: string } = await response.json();
      if (!response.ok) throw new Error(data.error || 'AI generation failed');
      const content = data.content || '';
      setRoadmap(content);
      await setDoc(doc(db, 'users', uid), { roadmap: content, roadmapUpdatedAt: serverTimestamp() }, { merge: true });
    } catch (caught: unknown) {
      setError(caught instanceof Error ? caught.message : 'Unable to generate roadmap.');
    } finally { setBusy(false); }
  }

  return <main className="mx-auto max-w-4xl space-y-5 px-4 py-8"><p className="text-sm font-bold text-brand">PERSONALIZED STUDY PLAN</p><h1 className="text-3xl font-bold">Your AI roadmap</h1>
    <section className="card grid gap-3 sm:grid-cols-2"><div><label className="label">Preparation level</label><select className="input" value={level} onChange={(event) => setLevel(event.target.value)}><option>Beginner</option><option>Intermediate</option><option>Advanced</option></select></div><div><label className="label">Daily study hours</label><input className="input" type="number" min="1" max="16" value={hours} onChange={(event) => setHours(Number(event.target.value))} /></div><button className="btn sm:col-span-2" disabled={busy || !profile} onClick={() => void generate()}>{busy ? 'Generating your five-stage roadmap…' : 'Generate / refresh roadmap'}</button>{error && <p className="text-sm text-red-600 sm:col-span-2">{error}</p>}</section>
    {roadmap && <section className="card"><div className="mb-4 flex items-center justify-between"><h2 className="text-xl font-bold">Your study plan</h2><button className="rounded-lg border px-3 py-2 text-xs" onClick={() => void navigator.clipboard.writeText(roadmap)}>Copy</button></div><pre className="whitespace-pre-wrap font-sans text-sm leading-7">{roadmap}</pre></section>}
  </main>;
}