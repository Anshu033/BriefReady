import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAction, useFetch } from '../hooks';
import { api } from '../services/api';
import { useAuth, useTheme } from '../store';
import { Badge, Button, Card, Field, Input, PageHead, Select } from '../components/ui';

export default function Settings() {
  const { theme, setTheme } = useTheme();
  const { setToken, signOut } = useAuth();
  const health = useFetch<{ database: string; aiMode: string; model: string | null }>('/health');
  const pass = useAction(), del = useAction();
  const [password, setPassword] = useState('');
  const navigate = useNavigate();
  const change = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    void pass.run(async () => setToken((await api.put('/auth/password', Object.fromEntries(new FormData(form)))).data.token), 'Password changed. Other sessions were signed out').then((ok) => ok && form.reset());
  };
  return (
    <>
      <PageHead title="Settings" />
      <div className="grid max-w-3xl gap-4">
        <Card><h2 className="mb-3 font-semibold">Appearance</h2><Field label="Theme"><Select value={theme} onChange={(e) => setTheme(e.target.value as 'dark' | 'light')} options={['dark', 'light']} /></Field></Card>
        <Card><h2 className="mb-2 font-semibold">AI engine</h2>
          {health.error ? <p className="text-sm text-red">{health.error}</p> : !health.data ? <p className="text-sm text-muted">Checking…</p> : health.data.aiMode === 'gemini'
            ? <p className="text-sm"><Badge tone="green">Gemini configured</Badge> Model: {health.data.model}. A key is set; each analysis states whether the call succeeded.</p>
            : <p className="text-sm"><Badge tone="amber">Demo mode</Badge> No AI calls are made. Add GEMINI_API_KEY to the server environment and restart it.</p>}
        </Card>
        <Card><h2 className="mb-3 font-semibold">Change password</h2>
          <form onSubmit={change} className="space-y-3"><Field label="Current password"><Input name="currentPassword" type="password" required autoComplete="current-password" /></Field><Field label="New password" hint="At least 8 characters, with a letter and a number."><Input name="newPassword" type="password" required minLength={8} autoComplete="new-password" /></Field><Button type="submit" busy={pass.busy}>Change password</Button></form>
        </Card>
        <Card className="border-red/40"><h2 className="font-semibold text-red">Delete account</h2><p className="mb-3 text-sm text-muted">Permanently removes your account and every project.</p>
          <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); if (window.confirm('Delete your account and all data?')) void del.run(() => api.delete('/auth/me', { data: { password } }), 'Account deleted').then(async (ok) => { if (ok) { navigate('/'); await signOut(false); } }); }}>
            <Input className="sm:w-64" type="password" required placeholder="Confirm your password" aria-label="Confirm your password" value={password} onChange={(e) => setPassword(e.target.value)} /><Button type="submit" variant="danger" busy={del.busy}>Delete account</Button></form>
        </Card>
      </div>
    </>
  );
}
