import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useMatch, useNavigate, useOutletContext, useParams } from 'react-router-dom';
import { LayoutDashboard, PlusSquare, Folder, Sparkles, ListChecks, Shield, Network, ArrowLeftRight, FilePen, History, PanelLeft, Settings, User, LogOut, Menu, X, Moon, Sun } from 'lucide-react';
import { useAuth, useTheme } from '../store';
import { useFetch } from '../hooks';
import type { ProjectData } from '../services/types';
import { Badge, Button, ErrorState, Input, Logo, Skeleton, cn } from './ui';

export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  return <Button variant="ghost" size="sm" aria-label="Toggle theme" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>{theme === 'dark' ? <Sun className="size-4" /> : <Moon className="size-4" />}</Button>;
}

export function AppLayout() {
  const { user, signOut } = useAuth();
  const [open, setOpen] = useState(false);
  const [mini, setMini] = useState(false);
  const [q, setQ] = useState('');
  const navigate = useNavigate();
  const match = useMatch('/app/projects/:id/*');
  const { data } = useFetch<{ projects: { _id: string; name: string; readiness?: { score: number } }[] }>('/projects?sort=updated');
  const wanted = match?.params.id ?? localStorage.getItem('workspace');
  const active = data?.projects.find((p) => p._id === wanted) ?? data?.projects[0];
  const id = match?.params.id ?? active?._id;
  useEffect(() => { if (match?.params.id) localStorage.setItem('workspace', match.params.id); }, [match?.params.id]);
  const at = (tab: string) => (id ? `/app/projects/${id}${tab}` : '/app/new');
  const links = [
    ['/app', 'Dashboard', LayoutDashboard], ['/app#projects', 'All projects', Folder], ['/app/new', 'New analysis', PlusSquare],
    [at(''), 'AI workspace', Sparkles], [at('/requirements'), 'Requirements', ListChecks], [at('/risks'), 'Risk analysis', Shield],
    [at('/dependencies'), 'Dependency graph', Network], [at('/impact'), 'Change impact', ArrowLeftRight], [at('/editor'), 'Brief editor', FilePen],
    [at('/versions'), 'Version history', History], ['/app/profile', 'Profile', User], ['/app/settings', 'Settings', Settings],
  ] as const;
  return (
    <div className="min-h-screen lg:flex">
      <header className="flex items-center justify-between border-b border-line bg-sidebar px-4 py-3 lg:hidden">
        <Link to="/app"><Logo /></Link>
        <Button variant="ghost" size="sm" aria-label="Menu" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? <X /> : <Menu />}</Button>
      </header>
      <aside className={cn('border-line bg-sidebar lg:sticky lg:top-0 lg:flex lg:h-screen lg:shrink-0 lg:flex-col lg:border-r', mini ? 'lg:w-16' : 'lg:w-60', open ? 'block border-b' : 'hidden')}>
        <div className="hidden items-center justify-between px-4 py-4 lg:flex">
          {!mini && <Link to="/app"><Logo /></Link>}
          <Button variant="ghost" size="sm" aria-label="Toggle sidebar" onClick={() => setMini(!mini)}><PanelLeft className="size-4" /></Button>
        </div>
        <nav className="space-y-1 overflow-y-auto p-3">
          {links.map(([to, label, Icon]) => (
            <NavLink key={label} to={to} end title={label} onClick={() => setOpen(false)} className={({ isActive }) => cn('flex items-center gap-3 rounded-lg border px-3 py-2 text-sm', isActive && !to.includes('#') && !(to === '/app/new' && label !== 'New analysis') ? 'border-violet/40 bg-violet/15 font-medium text-violet' : 'border-transparent text-muted hover:bg-raised hover:text-text')}>
              <Icon className="size-4 shrink-0" /><span className={cn(mini && 'lg:hidden')}>{label}</span>
            </NavLink>
          ))}
        </nav>
        {active && (
          <Link to={`/app/projects/${active._id}`} className={cn('m-3 block rounded-lg border border-violet/30 bg-violet/10 p-3 lg:mt-auto', mini && 'lg:hidden')}>
            <p className="flex justify-between text-xs text-violet">Active workspace<span className="text-green">{active.readiness ? `${active.readiness.score}%` : ''}</span></p>
            <p className="truncate text-sm">{active.name}</p>
          </Link>
        )}
      </aside>
      <div className="min-w-0 flex-1">
        <header className="flex items-center justify-end gap-2 border-b border-line bg-sidebar px-4 py-2.5">
          <form className="mr-auto w-full max-w-xs" onSubmit={(e) => { e.preventDefault(); navigate(`/app?q=${encodeURIComponent(q.trim())}`); }}>
            <Input aria-label="Search projects and requirements" placeholder="Search projects, requirements" value={q} onChange={(e) => setQ(e.target.value)} />
          </form>
          <ThemeToggle />
          <Link to="/app/profile" title={user?.email} className="grid size-9 shrink-0 place-items-center rounded-full border border-violet/40 bg-violet/15 text-xs font-semibold uppercase text-violet">{user?.name?.slice(0, 2) ?? '…'}</Link>
          <Button variant="ghost" size="sm" aria-label="Log out" onClick={async () => { await signOut(); navigate('/'); }}><LogOut className="size-4" /></Button>
        </header>
        <main className="p-4 sm:p-6 lg:p-8"><div className="mx-auto max-w-6xl"><Outlet /></div></main>
      </div>
    </div>
  );
}

export type ProjectContext = ProjectData & { reload: () => void };
export const useProject = () => useOutletContext<ProjectContext>();

export function ProjectLayout() {
  const { id } = useParams();
  const { data, error, reload } = useFetch<ProjectData>(`/projects/${id}`);
  if (!data) return error ? <ErrorState message={error} retry={reload} /> : <Skeleton rows={6} />;
  return (
    <>
      <div className="mb-3 flex flex-wrap items-center gap-2 text-sm"><Link to="/app" className="text-muted hover:text-text">Projects</Link><span className="text-muted">/</span><span className="break-all font-medium">{data.project.name}</span><Badge>{data.project.status}</Badge></div>
      {error && <p className="mb-3 text-sm text-red">{error}</p>}
      <Outlet context={{ ...data, reload } satisfies ProjectContext} />
    </>
  );
}
