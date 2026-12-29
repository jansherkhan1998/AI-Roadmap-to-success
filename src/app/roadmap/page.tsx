'use client';

import { useEffect, useState } from 'react';
import { doc, getDoc, setDoc, serverTimestamp, collection, getDocs, limit, query } from 'firebase/firestore';
import { auth, db } from '@/lib/firebase';
import { useAuth } from '@/components/AuthProvider';
import type { RoadmapPlan } from '@/lib/ai-schemas';

type Profile = { activeExamId?: string; targetExamDate?: string; dailyMcqGoal?: number; roadmap?: string | RoadmapPlan };

export default function Roadmap() {
  const { user } = useAuth();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [hours, setHours] = useState(3);
  const [level, setLevel] = useState('Beginner');
  const [plan, setPlan] = useState<RoadmapPlan | null>(null);
  const [legacyText, setLegacyText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!user) return;
    void getDoc(doc(db, 'users', user.uid)).then((snapshot) => {
      const data = (snapshot.data() || {}) as Profile;
      setProfile(data);
      if (typeof data.roadmap === 'string') setLegacyText(data.roadmap);
      else if (data.roadmap && Array.isArray(data.roadmap.stages)) setPlan(data.roadmap);
    }).catch(() => setError('Your saved roadmap could not be loaded.'));
  }, [user]);

  async function generate() {
    if (!auth.currentUser || !user || !profile) return;
    setBusy(true); setError('');
    try {
      const [attemptSnapshot, mistakeSnapshot] = await Promise.all([
        getDocs(query(collection(db, 'users', user.uid, 'attempts'), limit(50))),
        getDocs(collection(db, 'users', user.uid, 'mistakes')),
      ]);
      const attempts = attemptSnapshot.docs.map((item) => item.data()) as Array<{ accuracy?: number; correct?: number; wrong?: number; examId?: string }>;
      const correct = attempts.reduce((sum, item) => sum + Number(item.correct || 0), 0);
      const wrong = attempts.reduce((sum, item) => sum + Number(item.wrong || 0), 0);
      const hasPerformanceData = attempts.length > 0 && correct + wrong > 0;
      const prompt = [
        'Create a practical, personalized five-stage preparation roadmap.',
        `Exam ID: ${profile.activeExamId || 'not selected'}. Target exam date: ${profile.targetExamDate || 'not specified'}.`,
        `Daily MCQ goal: ${profile.dailyMcqGoal || 'not specified'}. Study level: ${level}. Available daily study hours: ${hours}.`,
        hasPerformanceData
          ? `Persisted performance: ${attempts.length} attempts, ${correct} correct answers and ${wrong} incorrect answers, and ${mistakeSnapshot.size} saved mistakes. Use these patterns to prioritize weak areas without inventing subject data.`
          : 'Insufficient learner performance data is available. Clearly state this limitation and begin with a diagnostic stage.',
        'Five required stages: 1 Planning and diagnostic; 2 Content and concept building; 3 Assessment and practice; 4 Review and weak-area correction; 5 Refinement and final revision.',
        'Do not assume an official exam distribution. Do not claim official status or guaranteed outcomes. Include concrete weekly schedules and measurable milestones.',
      ].join('\n');
      const token = await auth.currentUser.getIdToken();
      const response = await fetch('/api/ai', {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ task: 'roadmap', prompt }),
      });
      const data = await response.json() as { data?: RoadmapPlan; error?: string };
      if (!response.ok || !data.data) throw new Error(data.error || 'AI generation failed.');
      setPlan(data.data); setLegacyText('');
      await setDoc(doc(db, 'users', user.uid), { roadmap: data.data, roadmapUpdatedAt: serverTimestamp() }, { merge: true });
    } catch (caught) { setError(caught instanceof Error ? caught.message : 'Unable to generate roadmap.'); }
    finally { setBusy(false); }
  }

  return (
    <main className="mx-auto max-w-4xl space-y-5 px-4 py-8">
      <p className="text-sm font-bold text-brand">PERSONALIZED STUDY PLAN</p>
      <h1 className="text-3xl font-bold">Your AI roadmap</h1>
      <p className="text-sm text-slate-500">AI-assisted guidance based on your profile and saved activity. It is not an official or guaranteed examination plan.</p>
      <section className="card grid gap-3 sm:grid-cols-2">
        <div><label className="label" htmlFor="roadmap-level">Preparation level</label><select id="roadmap-level" className="input" value={level} onChange={(event) => setLevel(event.target.value)}><option>Beginner</option><option>Intermediate</option><option>Advanced</option></select></div>
        <div><label className="label" htmlFor="roadmap-hours">Daily study hours</label><input id="roadmap-hours" className="input" type="number" min="1" max="16" value={hours} onChange={(event) => setHours(Number(event.target.value))} /></div>
        <button className="btn sm:col-span-2" disabled={busy || !profile} onClick={() => void generate()}>{busy ? 'Generating your five-stage roadmap…' : 'Generate / refresh roadmap'}</button>
        {error && <p role="alert" className="text-sm text-red-600 sm:col-span-2">{error}</p>}
      </section>
      {plan && (
        <div className="space-y-4">
          <section className="card"><h2 className="text-xl font-bold">{plan.title}</h2><p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{plan.summary}</p></section>
          {plan.stages.map((stage, index) => (
            <section key={`${index}-${stage.title}`} className="card space-y-3">
              <p className="text-xs font-bold uppercase tracking-wide text-brand">Stage {index + 1} of 5</p>
              <h3 className="text-lg font-bold">{stage.title}</h3>
              <div><p className="text-sm font-semibold">Objectives</p><ul className="list-disc space-y-1 pl-5 text-sm">{stage.objectives.map((item) => <li key={item}>{item}</li>)}</ul></div>
              <div><p className="text-sm font-semibold">Weekly schedule</p><p className="text-sm text-slate-600 dark:text-slate-300">{stage.weeklySchedule}</p></div>
              <div><p className="text-sm font-semibold">Measurable milestones</p><ul className="list-disc space-y-1 pl-5 text-sm">{stage.milestones.map((item) => <li key={item}>{item}</li>)}</ul></div>
            </section>
          ))}
        </div>
      )}
      {legacyText && !plan && <section className="card"><pre className="whitespace-pre-wrap font-sans text-sm leading-7">{legacyText}</pre></section>}
    </main>
  );
}
