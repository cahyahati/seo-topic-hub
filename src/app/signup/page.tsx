'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase-client';

export default function SignupPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setLoading(true);
    const supabase = createClient();
    const { data, error } = await supabase.auth.signUp({ email, password });
    setLoading(false);
    if (error) { setError(error.message); return; }
    if (data.session) { router.push('/app'); router.refresh(); return; }
    setMessage('Check your email to confirm your account, then return here to sign in.');
  }

  return (
    <div className="min-h-screen grid place-items-center px-4">
      <form onSubmit={handleSubmit} className="panel w-full max-w-sm space-y-4">
        <div>
          <div className="text-indigo-400 text-2xl">◎</div>
          <h1 className="text-xl font-semibold mt-2">Create account</h1>
        </div>
        <div>
          <label className="label">Email</label>
          <input className="input" type="email" value={email} onChange={e => setEmail(e.target.value)} required />
        </div>
        <div>
          <label className="label">Password (min 6)</label>
          <input className="input" type="password" value={password} onChange={e => setPassword(e.target.value)} required minLength={6} />
        </div>
        {error && <div className="text-rose-400 text-sm">{error}</div>}
        {message && <div className="text-emerald-400 text-sm">{message}</div>}
        <button disabled={loading} className="btn-primary w-full">{loading ? 'Creating…' : 'Sign Up'}</button>
        <p className="text-slate-400 text-sm text-center">
          Already have one? <Link href="/login" className="text-indigo-400 hover:underline">Sign in</Link>
        </p>
      </form>
    </div>
  );
}
