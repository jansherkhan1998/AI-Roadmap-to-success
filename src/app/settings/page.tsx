'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  EmailAuthProvider,
  GoogleAuthProvider,
  onAuthStateChanged,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  sendPasswordResetEmail,
  signOut,
  type User,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db, googleProvider } from '@/lib/firebase';
import { getExamCatalog, type Exam } from '@/lib/catalog';

type Profile = {
  fullName: string;
  activeExamId: string;
  examIds: string[];
  targetExamDate: string;
  dailyMcqGoal: number;
};
type Theme = 'light' | 'dark' | 'system';

const DEFAULT_PROFILE: Profile = {
  fullName: '',
  activeExamId: 'tesco-etea',
  examIds: [],
  targetExamDate: '',
  dailyMcqGoal: 20,
};

function applyTheme(theme: Theme) {
  const dark = theme === 'dark' ||
    (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.classList.toggle('dark', dark);
}

function getFriendlyError(error: unknown) {
  const code = error && typeof error === 'object' && 'code' in error ? String(error.code) : '';
  if (code.includes('auth/requires-recent-login')) return 'For security, sign in again and retry this action.';
  if (code.includes('auth/wrong-password') || code.includes('auth/invalid-credential')) return 'The password was not accepted.';
  if (code.includes('auth/popup-closed-by-user')) return 'The Google sign-in window was closed before verification finished.';
  if (code.includes('permission-denied')) return 'Firebase denied this change. Please check your account permissions.';
  return error instanceof Error ? error.message : 'Something went wrong. Please try again.';
}

export default function Settings() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile>(DEFAULT_PROFILE);
  const [exams, setExams] = useState<Exam[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [theme, setTheme] = useState<Theme>('light');
  const [resettingPassword, setResettingPassword] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteConfirmation, setDeleteConfirmation] = useState('');
  const [deletePassword, setDeletePassword] = useState('');
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const saved = (localStorage.getItem('theme') || 'light') as Theme;
    const initial = ['light', 'dark', 'system'].includes(saved) ? saved : 'light';
    setTheme(initial);
  }, []);

  useEffect(() => {
    applyTheme(theme);
    localStorage.setItem('theme', theme);
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => { if (theme === 'system') applyTheme('system'); };
    media.addEventListener?.('change', onChange);
    return () => media.removeEventListener?.('change', onChange);
  }, [theme]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (!currentUser) {
        router.replace('/login');
        return;
      }
      setUser(currentUser);
      setLoading(true);
      setError('');
      try {
        const [snapshot, catalog] = await Promise.all([
          getDoc(doc(db, 'users', currentUser.uid)),
          getExamCatalog(),
        ]);
        setExams(catalog);
        if (snapshot.exists()) {
          const data = snapshot.data();
          setProfile({
            fullName: typeof data.fullName === 'string' ? data.fullName : currentUser.displayName || '',
            activeExamId: typeof data.activeExamId === 'string' && data.activeExamId ? data.activeExamId : 'tesco-etea',
            examIds: Array.isArray(data.examIds) ? data.examIds.filter((id: unknown): id is string => typeof id === 'string') : [],
            targetExamDate: typeof data.targetExamDate === 'string' ? data.targetExamDate : '',
            dailyMcqGoal: Number.isFinite(Number(data.dailyMcqGoal)) && Number(data.dailyMcqGoal) > 0 ? Number(data.dailyMcqGoal) : 20,
          });
        } else {
          setProfile({ ...DEFAULT_PROFILE, fullName: currentUser.displayName || '' });
        }
      } catch (loadError) {
        setProfile({ ...DEFAULT_PROFILE, fullName: currentUser.displayName || '' });
        setError('Your saved settings could not be loaded. You can still edit them and try saving.');
      } finally {
        setLoading(false);
      }
    });
    return () => unsubscribe();
  }, [router]);

  const initials = useMemo(() => {
    const name = profile.fullName.trim() || user?.displayName || user?.email || 'Learner';
    return name.split(/[\s@._-]+/).filter(Boolean).slice(0, 2).map((part) => part[0].toUpperCase()).join('');
  }, [profile.fullName, user]);

  async function save() {
    if (!user) return;
    setMessage('');
    setError('');
    const goal = Number(profile.dailyMcqGoal);
    if (!profile.fullName.trim()) { setError('Please enter your full name.'); return; }
    if (!Number.isInteger(goal) || goal < 1 || goal > 500) {
      setError('Your daily MCQ goal must be a whole number between 1 and 500.');
      return;
    }
    setSaving(true);
    try {
      const examIds = Array.from(new Set([...profile.examIds, profile.activeExamId].filter(Boolean)));
      await setDoc(doc(db, 'users', user.uid), {
        fullName: profile.fullName.trim(),
        activeExamId: profile.activeExamId,
        examIds,
        targetExamDate: profile.targetExamDate,
        dailyMcqGoal: goal,
        updatedAt: serverTimestamp(),
      }, { merge: true });
      setProfile((current) => ({ ...current, examIds }));
      setMessage('Your settings have been saved.');
    } catch (saveError) {
      setError(getFriendlyError(saveError));
    } finally {
      setSaving(false);
    }
  }

  async function sendResetEmail() {
    if (!user?.email) { setError('This account does not have an email address for password reset.'); return; }
    setResettingPassword(true);
    setMessage('');
    setError('');
    try {
      await sendPasswordResetEmail(auth, user.email);
      setMessage('Password reset link sent. Check your email inbox.');
    } catch (resetError) {
      setError(getFriendlyError(resetError));
    } finally {
      setResettingPassword(false);
    }
  }

  async function deleteAccount() {
    if (!user || deleteConfirmation !== 'DELETE') return;
    setDeleting(true);
    setError('');
    setMessage('');
    try {
      const providers = user.providerData.map((item) => item.providerId);
      if (providers.includes('password')) {
        if (!deletePassword) throw new Error('Enter your current password to verify your identity.');
        const credential = EmailAuthProvider.credential(user.email || '', deletePassword);
        await reauthenticateWithCredential(user, credential);
      } else if (providers.includes('google.com')) {
        await reauthenticateWithPopup(user, googleProvider);
      } else {
        throw new Error('This sign-in method needs a fresh sign-in. Sign out, sign in again, then retry account deletion.');
      }

      const token = await user.getIdToken(true);
      const response = await fetch('/api/account/delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ confirmation: deleteConfirmation }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'Account deletion could not be completed.');
      await signOut(auth);
      router.replace('/login?accountDeleted=1');
    } catch (deleteError) {
      setError(getFriendlyError(deleteError));
      setDeleting(false);
    }
  }

  async function logout() {
    try {
      await signOut(auth);
      router.replace('/login');
    } catch (signOutError) {
      setError(getFriendlyError(signOutError));
    }
  }

  if (loading) return <main className="mx-auto max-w-3xl px-4 py-10"><p className="text-sm text-slate-500">Loading your settings…</p></main>;

  return (
    <main className="mx-auto max-w-3xl space-y-6 px-4 py-7 pb-28 md:py-10">
      <header className="space-y-1">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-brand">Your workspace</p>
        <h1 className="text-3xl font-bold tracking-tight">Settings</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">Manage your account and preparation preferences.</p>
      </header>

      {error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">{error}</div>}
      {message && <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">{message}</div>}

      <section className="card">
        <div className="mb-4 flex items-center gap-3">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-brand/10 text-lg font-bold text-brand">{initials}</div>
          <div className="min-w-0">
            <h2 className="font-semibold">Account profile</h2>
            <p className="truncate text-sm text-slate-500 dark:text-slate-400">{user?.email || 'Email not available'}</p>
          </div>
        </div>
        <label className="label" htmlFor="fullName">Full name</label>
        <input id="fullName" className="input" autoComplete="name" value={profile.fullName} onChange={(event) => setProfile((current) => ({ ...current, fullName: event.target.value }))} />
        <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">Your email address is managed by your sign-in provider.</p>
      </section>

      <section className="card space-y-4">
        <div><h2 className="font-semibold">Exam preferences</h2><p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Choose the exam you are currently preparing for.</p></div>
        <div>
          <label className="label" htmlFor="activeExam">Active exam</label>
          <select id="activeExam" className="input" value={profile.activeExamId} onChange={(event) => setProfile((current) => ({ ...current, activeExamId: event.target.value }))}>
            {exams.map((exam) => <option key={exam.id} value={exam.id}>{exam.name}</option>)}
          </select>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">Switching exams does not delete your previous attempts, saved questions or progress.</p>
        </div>
        <div>
          <label className="label" htmlFor="targetDate">Target exam date</label>
          <input id="targetDate" className="input" type="date" value={profile.targetExamDate} onChange={(event) => setProfile((current) => ({ ...current, targetExamDate: event.target.value }))} />
        </div>
      </section>

      <section className="card space-y-3">
        <div><h2 className="font-semibold">Preparation preferences</h2><p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Set a realistic daily practice target.</p></div>
        <div>
          <label className="label" htmlFor="dailyGoal">Daily MCQ goal</label>
          <input id="dailyGoal" className="input" type="number" inputMode="numeric" min="1" max="500" step="1" value={profile.dailyMcqGoal} onChange={(event) => setProfile((current) => ({ ...current, dailyMcqGoal: Number(event.target.value) }))} />
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">Choose between 1 and 500 questions per day.</p>
        </div>
      </section>

      <section className="card space-y-3">
        <div><h2 className="font-semibold">Appearance</h2><p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Choose how Roadmap to Success looks on this device.</p></div>
        <div className="grid grid-cols-3 gap-2">
          {(['light', 'dark', 'system'] as Theme[]).map((option) => (
            <button key={option} type="button" aria-pressed={theme === option} onClick={() => setTheme(option)} className={`rounded-xl border px-3 py-3 text-sm font-medium capitalize transition ${theme === option ? 'border-brand bg-brand/10 text-brand ring-1 ring-brand' : 'border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800'}`}>
              {option === 'system' ? 'System' : option}
              {theme === option && <span className="ml-1" aria-hidden="true">✓</span>}
            </button>
          ))}
        </div>
      </section>

      <section className="card space-y-3">
        <div><h2 className="font-semibold">Account security</h2><p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Keep access to your account secure.</p></div>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div><p className="text-sm font-medium">Password</p><p className="text-xs text-slate-500 dark:text-slate-400">Receive a secure password reset link by email.</p></div>
          {user?.providerData.some((item) => item.providerId === 'password') ? (
            <button type="button" className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:hover:bg-slate-800" onClick={() => void sendResetEmail()} disabled={resettingPassword}>{resettingPassword ? 'Sending…' : 'Reset password'}</button>
          ) : <span className="text-xs text-slate-500 dark:text-slate-400">Password is managed by your sign-in provider.</span>}
        </div>
      </section>

      <section className="card space-y-3">
        <div><h2 className="font-semibold">Account actions</h2><p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Sign out or permanently remove your account.</p></div>
        <button type="button" onClick={() => void logout()} className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800">Sign out</button>
        <div className="rounded-xl border border-red-200 p-4 dark:border-red-900">
          <p className="text-sm font-semibold text-red-700 dark:text-red-300">Delete account</p>
          <p className="mt-1 text-xs leading-5 text-slate-500 dark:text-slate-400">Permanently deletes your sign-in account and your saved profile, attempts, mistakes and material progress. This cannot be undone.</p>
          <button type="button" onClick={() => { setDeleteOpen(true); setDeleteConfirmation(''); setDeletePassword(''); }} className="mt-3 rounded-xl border border-red-300 px-4 py-2.5 text-sm font-semibold text-red-700 hover:bg-red-50 dark:border-red-800 dark:text-red-300 dark:hover:bg-red-950/40">Delete my account</button>
        </div>
      </section>

      <div className="sticky bottom-20 z-10 flex justify-end rounded-2xl border border-slate-200 bg-white/95 p-3 shadow-lg backdrop-blur dark:border-slate-800 dark:bg-slate-900/95 md:bottom-4">
        <button type="button" className="btn w-full sm:w-auto" onClick={() => void save()} disabled={saving}>{saving ? 'Saving…' : 'Save settings'}</button>
      </div>

      {deleteOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-0 sm:items-center sm:p-4" role="presentation">
          <section role="dialog" aria-modal="true" aria-labelledby="deleteTitle" className="w-full max-w-md space-y-4 rounded-t-3xl bg-white p-6 shadow-2xl dark:bg-slate-900 sm:rounded-2xl">
            <div><h2 id="deleteTitle" className="text-lg font-bold text-red-700 dark:text-red-300">Permanently delete account?</h2><p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">This removes your Firebase sign-in and the preparation data stored under your account. There is no recovery after deletion.</p></div>
            {user?.providerData.some((item) => item.providerId === 'password') && (
              <div><label className="label" htmlFor="deletePassword">Current password</label><input id="deletePassword" type="password" autoComplete="current-password" className="input" value={deletePassword} onChange={(event) => setDeletePassword(event.target.value)} /></div>
            )}
            {user?.providerData.some((item) => item.providerId === 'google.com') && <p className="text-xs text-slate-500 dark:text-slate-400">You will be asked to verify your Google account in a secure sign-in window.</p>}
            <div><label className="label" htmlFor="deleteConfirmation">Type DELETE to confirm</label><input id="deleteConfirmation" className="input" autoComplete="off" value={deleteConfirmation} onChange={(event) => setDeleteConfirmation(event.target.value)} /></div>
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button type="button" disabled={deleting} onClick={() => setDeleteOpen(false)} className="rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold dark:border-slate-700">Cancel</button>
              <button type="button" disabled={deleting || deleteConfirmation !== 'DELETE'} onClick={() => void deleteAccount()} className="rounded-xl bg-red-600 px-4 py-3 text-sm font-semibold text-white disabled:opacity-50">{deleting ? 'Deleting account…' : 'Permanently delete'}</button>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
