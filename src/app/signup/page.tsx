'use client';
import Link from 'next/link';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createUserWithEmailAndPassword, updateProfile } from 'firebase/auth';
import { auth } from '@/lib/firebase';

export default function Signup() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setError('');
    try {
      const credential = await createUserWithEmailAndPassword(auth, email, password);
      await updateProfile(credential.user, { displayName: name });
      router.replace('/setup');
    } catch (caught: unknown) {
      setError(caught instanceof Error ? caught.message : 'Account creation failed.');
    } finally { setBusy(false); }
  }

  return <main className="grid min-h-screen place-items-center px-4"><section className="card w-full max-w-md"><h1 className="text-2xl font-bold">Create your account</h1><p className="mb-6 mt-1 text-sm text-slate-500">Start building your exam preparation plan.</p>
    <form className="space-y-4" onSubmit={submit}>
      <div><label className="label">Full name</label><input className="input" required value={name} onChange={(event) => setName(event.target.value)} /></div>
      <div><label className="label">Email</label><input className="input" type="email" required value={email} onChange={(event) => setEmail(event.target.value)} /></div>
      <div><label className="label">Password (minimum 6 characters)</label><input className="input" type="password" minLength={6} required value={password} onChange={(event) => setPassword(event.target.value)} /></div>
      {error && <p className="text-sm text-red-600">{error}</p>}<button className="btn w-full" disabled={busy}>{busy ? 'Creating account…' : 'Create account'}</button>
    </form>
    <p className="mt-5 text-center text-sm">Already registered? <Link className="text-brand" href="/login">Sign in</Link></p>
  </section></main>;
}