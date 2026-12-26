'use client';
import Link from 'next/link';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { signInWithEmailAndPassword, signInWithPopup, sendPasswordResetEmail } from 'firebase/auth';
import { auth, googleProvider } from '@/lib/firebase';

export default function Login() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');

  async function act(action: () => Promise<unknown>) {
    setBusy(true);
    setError('');
    try { await action(); router.replace('/dashboard'); }
    catch (caught: unknown) { setError(caught instanceof Error ? caught.message : 'Sign in failed'); }
    finally { setBusy(false); }
  }

  async function resetPassword() {
    if (!email) { setError('Enter your email first.'); return; }
    try { await sendPasswordResetEmail(auth, email); setError(''); setNotice('Password reset email sent.'); }
    catch (caught: unknown) { setError(caught instanceof Error ? caught.message : 'Password reset failed.'); }
  }

  return <main className="grid min-h-screen place-items-center px-4"><section className="card w-full max-w-md"><p className="font-bold text-brand">AI-ROADMAP-TO-SUCCESS</p><h1 className="mt-3 text-2xl font-bold">Welcome back</h1><p className="mb-6 mt-1 text-sm text-slate-500">Sign in to continue your preparation.</p>
    <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); void act(() => signInWithEmailAndPassword(auth, email, password)); }}>
      <div><label className="label">Email</label><input className="input" type="email" required value={email} onChange={(event) => setEmail(event.target.value)} /></div>
      <div><label className="label">Password</label><input className="input" type="password" required value={password} onChange={(event) => setPassword(event.target.value)} /></div>
      {notice && <p className="text-sm text-emerald-600">{notice}</p>}{error && <p className="text-sm text-red-600">{error}</p>}<button className="btn w-full" disabled={busy}>{busy ? 'Please wait' : 'Sign in'}</button>
    </form>
    <button className="mt-3 w-full rounded-xl border p-3 text-sm font-semibold" disabled={busy} onClick={() => void act(() => signInWithPopup(auth, googleProvider))}>Continue with Google</button>
    <button className="mt-4 w-full text-sm text-brand" onClick={() => void resetPassword()}>Forgot password?</button>
    <p className="mt-5 text-center text-sm text-slate-500">New user? <Link className="text-brand" href="/signup">Create account</Link></p>
  </section></main>;
}
