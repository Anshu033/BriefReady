import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../store';
import { errorText } from '../services/api';
import { Button, Card, Field, Input, Logo } from '../components/ui';

export default function Auth({ mode }: { mode: 'login' | 'register' }) {
  const { token, signIn } = useAuth();
  const from = (useLocation().state as { from?: string } | null)?.from ?? '/app';
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const register = mode === 'register';
  if (token) return <Navigate to={from} replace />;
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); setError(''); setBusy(true);
    try { await signIn(mode, Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>); }
    catch (err) { setError(errorText(err)); setBusy(false); }
  }
  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[2fr_3fr]">
      <aside className="flex flex-col justify-between gap-6 border-b border-line bg-sidebar p-8 lg:border-b-0 lg:border-r">
        <Link to="/"><Logo /></Link>
        <div><h2 className="max-w-xs text-2xl font-semibold">{register ? 'Every requirement traced to client evidence.' : 'Clarity before the first line of code.'}</h2>
          <p className="mt-3 max-w-sm text-sm text-muted">Turn unstructured client requests into evidence-backed briefs, dependency maps and risk-checked scopes.</p></div>
        <p className="text-xs text-muted">BriefReady</p>
      </aside>
      <div className="grid place-items-center p-4 py-10">
      <div className="w-full max-w-sm">
        <Card className="p-6">
          <h1 className="mb-4 text-xl font-semibold">{register ? 'Create your account' : 'Welcome back'}</h1>
          <form key={mode} onSubmit={submit} className="space-y-4">
            {register && <Field label="Name"><Input name="name" required minLength={2} autoComplete="name" /></Field>}
            <Field label="Email"><Input name="email" type="email" required autoComplete="email" /></Field>
            <Field label="Password" hint={register ? 'At least 8 characters, with a letter and a number.' : undefined}><Input name="password" type="password" required minLength={register ? 8 : 1} autoComplete={register ? 'new-password' : 'current-password'} /></Field>
            {error && <p role="alert" className="text-sm text-red">{error}</p>}
            <Button type="submit" busy={busy} className="w-full">{register ? 'Create account' : 'Log in'}</Button>
          </form>
          <p className="mt-4 text-center text-sm text-muted">{register ? 'Already registered? ' : 'New here? '}<Link className="text-violet" to={register ? '/login' : '/register'} onClick={() => setError('')}>{register ? 'Log in' : 'Create an account'}</Link></p>
        </Card>
      </div>
      </div>
    </div>
  );
}
