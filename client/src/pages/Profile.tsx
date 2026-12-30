import { useAction, useFetch } from '../hooks';
import { api } from '../services/api';
import { useAuth } from '../store';
import { Button, Card, Field, Input, PageHead, Skeleton } from '../components/ui';

export default function Profile() {
  const { user, setUser } = useAuth();
  const { busy, run } = useAction();
  const stats = useFetch<{ totalProjects: number; completedAnalyses: number }>('/dashboard').data;
  if (!user) return <Skeleton />;
  return (
    <>
      <PageHead title="Profile" text={`${user.email} · member since ${new Date(user.createdAt).toLocaleDateString()}`} />
      <div className="grid max-w-3xl gap-4">
        <Card><form className="space-y-3" onSubmit={(e) => { e.preventDefault(); const d = Object.fromEntries(new FormData(e.currentTarget)); void run(async () => setUser((await api.put('/auth/profile', d)).data.user), 'Profile saved'); }}>
          <Field label="Name"><Input name="name" defaultValue={user.name} required minLength={2} /></Field>
          <Field label="Company"><Input name="company" defaultValue={user.company} maxLength={120} /></Field>
          <Field label="Job title"><Input name="jobTitle" defaultValue={user.jobTitle} maxLength={120} /></Field>
          <Button type="submit" busy={busy}>Save profile</Button>
        </form></Card>
        {stats && <Card><p className="text-sm">{stats.totalProjects} project(s), {stats.completedAnalyses} analysed.</p></Card>}
      </div>
    </>
  );
}
