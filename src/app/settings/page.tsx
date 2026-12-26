'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { EmailAuthProvider, onAuthStateChanged, reauthenticateWithCredential, reauthenticateWithPopup, sendPasswordResetEmail, signOut, type User } from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db, googleProvider } from '@/lib/firebase';
import { getExamCatalog, type Exam } from '@/lib/catalog';
import ExamSelector from '@/components/ExamSelector';

type Profile = { fullName: string; activeExamId: string; examIds: string[]; targetExamDate: string; dailyMcqGoal: number };
type Theme = 'light' | 'dark' | 'system';
const DEFAULT_PROFILE: Profile = { fullName: '', activeExamId: 'tesco-etea', examIds: [], targetExamDate: '', dailyMcqGoal: 20 };

function applyTheme(theme: Theme) {
  const dark = theme === 'dark' || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.classList.toggle('dark', dark);
}
function friendlyError(error: unknown) {
  const code = error && typeof error === 'object' && 'code' in error ? String(error.code) : '';
  if (code.includes('requires-recent-login')) return 'For security, sign in again and retry.';
  if (code.includes('invalid-credential')) return 'The password was not accepted.';
  if (code.includes('permission-denied')) return 'Firebase denied this change.';
  return error instanceof Error ? error.message : 'Something went wrong. Please try again.';
}

export default function Settings() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile>(DEFAULT_PROFILE);
  const [exams, setExams] = useState<Exam[]>([]);
  const [theme, setTheme] = useState<Theme>('light');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [confirmation, setConfirmation] = useState('');
  const [password, setPassword] = useState('');

  useEffect(() => {
    const saved = (localStorage.getItem('theme') || 'light') as Theme;
    setTheme(['light', 'dark', 'system'].includes(saved) ? saved : 'light');
  }, []);
  useEffect(() => { applyTheme(theme); localStorage.setItem('theme', theme); }, [theme]);

  useEffect(() => onAuthStateChanged(auth, async (currentUser) => {
    if (!currentUser) { router.replace('/login'); return; }
    setUser(currentUser);
    try {
      const [snapshot, catalog] = await Promise.all([getDoc(doc(db, 'users', currentUser.uid)), getExamCatalog()]);
      setExams(catalog);
      const data = snapshot.data() || {};
      setProfile({
        fullName: typeof data.fullName === 'string' ? data.fullName : currentUser.displayName || '',
        activeExamId: typeof data.activeExamId === 'string' ? data.activeExamId : 'tesco-etea',
        examIds: Array.isArray(data.examIds) ? data.examIds : [],
        targetExamDate: typeof data.targetExamDate === 'string' ? data.targetExamDate : '',
        dailyMcqGoal: Number(data.dailyMcqGoal) || 20,
      });
    } catch { setError('Saved settings could not be loaded.'); }
    finally { setLoading(false); }
  }), [router]);

  const initials = useMemo(() => (profile.fullName || user?.email || 'L').slice(0, 2).toUpperCase(), [profile.fullName, user]);

  async function save() {
    if (!user) return;
    const goal = Number(profile.dailyMcqGoal);
    if (!profile.fullName.trim() || !Number.isInteger(goal) || goal < 1 || goal > 500) { setError('Enter your name and a daily goal from 1 to 500.'); return; }
    setSaving(true); setError(''); setMessage('');
    try {
      const examIds = Array.from(new Set([...profile.examIds, profile.activeExamId].filter(Boolean)));
      await setDoc(doc(db, 'users', user.uid), { ...profile, fullName: profile.fullName.trim(), examIds, updatedAt: serverTimestamp() }, { merge: true });
      setProfile((current) => ({ ...current, examIds })); setMessage('Your settings have been saved.');
    } catch (caught) { setError(friendlyError(caught)); }
    finally { setSaving(false); }
  }

  async function resetPassword() {
    if (!user?.email) return;
    try { await sendPasswordResetEmail(auth, user.email); setMessage('Password reset link sent.'); setError(''); }
    catch (caught) { setError(friendlyError(caught)); }
  }

  async function deleteAccount() {
    if (!user || confirmation !== 'DELETE') return;
    setSaving(true); setError('');
    try {
      const providers = user.providerData.map((item) => item.providerId);
      if (providers.includes('password')) {
        if (!password) throw new Error('Enter your current password.');
        await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email || '', password));
      } else if (providers.includes('google.com')) await reauthenticateWithPopup(user, googleProvider);
      else throw new Error('Sign out and sign in again before deleting your account.');
      const token = await user.getIdToken(true);
      const response = await fetch('/api/account/delete', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ confirmation }) });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'Account deletion failed.');
      await signOut(auth); router.replace('/login');
    } catch (caught) { setError(friendlyError(caught)); setSaving(false); }
  }

  if (loading) return <main className="p-8 text-sm text-slate-500">Loading settings…</main>;

  return <main className="mx-auto max-w-3xl space-y-5 px-4 py-8 pb-28">
    <h1 className="text-3xl font-bold">Settings</h1>
    {message && <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700">{message}</p>}
    {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    <section className="card space-y-3"><h2 className="font-bold">Account profile</h2><p className="text-sm text-slate-500">{user?.email} · {initials}</p><label className="label" htmlFor="fullName">Full name</label><input id="fullName" className="input" value={profile.fullName} onChange={(event) => setProfile((current) => ({ ...current, fullName: event.target.value }))} /></section>
    <section className="card space-y-4"><ExamSelector exams={exams} value={profile.activeExamId} onChange={(activeExamId) => setProfile((current) => ({ ...current, activeExamId }))} label="Active exam" id="activeExam" /><div><label className="label" htmlFor="targetDate">Target exam date</label><input id="targetDate" className="input" type="date" value={profile.targetExamDate} onChange={(event) => setProfile((current) => ({ ...current, targetExamDate: event.target.value }))} /></div><div><label className="label" htmlFor="dailyGoal">Daily MCQ goal</label><input id="dailyGoal" className="input" type="number" min="1" max="500" value={profile.dailyMcqGoal} onChange={(event) => setProfile((current) => ({ ...current, dailyMcqGoal: Number(event.target.value) }))} /></div><button type="button" className="btn w-full" disabled={saving} onClick={() => void save()}>Save settings</button></section>
    <section className="card"><h2 className="font-bold">Appearance</h2><div className="mt-3 grid grid-cols-3 gap-2">{(['light', 'dark', 'system'] as Theme[]).map((item) => <button type="button" key={item} aria-pressed={theme === item} onClick={() => setTheme(item)} className={`rounded-xl border p-3 text-sm capitalize ${theme === item ? 'border-brand text-brand' : 'border-slate-200'}`}>{item}</button>)}</div></section>
    <section className="card space-y-3"><h2 className="font-bold">Account security</h2>{user?.providerData.some((item) => item.providerId === 'password') ? <button type="button" className="btn btn-secondary" onClick={() => void resetPassword()}>Send password reset email</button> : <p className="text-sm text-slate-500">Password is managed by your sign-in provider.</p>}<button type="button" className="btn btn-secondary" onClick={() => void signOut(auth).then(() => router.replace('/login'))}>Sign out</button></section>
    <section className="card space-y-3"><h2 className="font-bold text-red-600">Delete account</h2><p className="text-xs text-slate-500">Permanently removes your account and saved preparation data.</p><button type="button" className="rounded-xl border border-red-300 px-4 py-2 text-sm text-red-700" onClick={() => setDeleteOpen(true)}>Delete my account</button></section>
    {deleteOpen && <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/60 p-4"><section role="dialog" aria-modal="true" aria-labelledby="deleteTitle" className="card w-full max-w-md space-y-4"><h2 id="deleteTitle" className="text-lg font-bold">Permanently delete account?</h2>{user?.providerData.some((item) => item.providerId === 'password') && <input className="input" type="password" placeholder="Current password" value={password} onChange={(event) => setPassword(event.target.value)} />}<input className="input" placeholder="Type DELETE" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} /><div className="flex gap-2"><button type="button" className="btn btn-secondary flex-1" onClick={() => setDeleteOpen(false)}>Cancel</button><button type="button" className="btn flex-1 bg-red-600" disabled={saving || confirmation !== 'DELETE'} onClick={() => void deleteAccount()}>Delete permanently</button></div></section></div>}
  </main>;
}
