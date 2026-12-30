import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate, useOutletContext, useParams } from 'react-router-dom';
import { LayoutDashboard, PlusCircle, Settings, User, LogOut, Menu, X, Moon, Sun } from 'lucide-react';
import { useAuth, useTheme } from '../store';
import { useFetch } from '../hooks';
import type { ProjectData } from '../services/types';
import { Badge, Button, ErrorState, Logo, Skeleton, cn } from './ui';

export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  return <Button variant="ghost" size="sm" aria-label="Toggle theme" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>{theme === 'dark' ? <Sun className="size-4" /> : <Moon className="size-4" />}</Button>;
}

export function AppLayout() {
  const { user, signOut } = useAuth();
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const links = [['/app', 'Dashboard', LayoutDashboard], ['/app/new', 'New project', PlusCircle], ['/app/profile', 'Profile', User], ['/app/settings', 'Settings', Settings]] as const;
  return (
    <div className="min-h-screen lg:flex">
      <header className="flex items-center justify-between border-b border-line bg-surface px-4 py-3 lg:hidden">
        <Link to="/app"><Logo /></Link>
        <Button variant="ghost" size="sm" aria-label="Menu" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? <X /> : <Menu />}</Button>
      </header>
      <aside className={cn('border-line bg-surface lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-60 lg:shrink-0 lg:flex-col lg:border-r', open ? 'block border-b' : 'hidden')}>
        <Link to="/app" className="hidden px-5 py-5 lg:block"><Logo /></Link>
        <nav className="space-y-1 p-3">
          {links.map(([to, label, Icon]) => (
            <NavLink key={to} to={to} end onClick={() => setOpen(false)} className={({ isActive }) => cn('flex items-center gap-3 rounded-lg px-3 py-2 text-sm', isActive ? 'bg-blue/12 font-medium text-blue' : 'text-muted hover:bg-raised hover:text-text')}>
              <Icon className="size-4" />{label}
            </NavLink>
          ))}
        </nav>
        <div className="flex items-center justify-between gap-2 border-t border-line p-4 lg:mt-auto">
          <div className="min-w-0"><p className="truncate text-sm font-medium">{user?.name ?? '…'}</p><p className="truncate text-xs text-muted">{user?.email}</p></div>
          <div className="flex"><ThemeToggle /><Button variant="ghost" size="sm" aria-label="Log out" onClick={async () => { await signOut(); navigate('/'); }}><LogOut className="size-4" /></Button></div>
        </div>
      </aside>
      <main className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8"><div className="mx-auto max-w-6xl"><Outlet /></div></main>
    </div>
  );
}

export type ProjectContext = ProjectData & { reload: () => void };
export const useProject = () => useOutletContext<ProjectContext>();

export function ProjectLayout() {
  const { id } = useParams();
  const { data, error, reload } = useFetch<ProjectData>(`/projects/${id}`);
  const tabs = [['', 'Analysis'], ['editor', 'Brief'], ['requirements', 'Requirements'], ['risks', 'Risks'], ['dependencies', 'Dependencies'], ['impact', 'Change impact'], ['versions', 'Versions']];
  if (!data) return error ? <ErrorState message={error} retry={reload} /> : <Skeleton rows={6} />;
  return (
    <>
      <div className="mb-3 flex flex-wrap items-center gap-2 text-sm"><Link to="/app" className="text-muted hover:text-text">Projects</Link><span className="text-muted">/</span><span className="break-all font-medium">{data.project.name}</span><Badge>{data.project.status}</Badge></div>
      <nav className="mb-6 flex gap-1 overflow-x-auto border-b border-line" aria-label="Project sections">
        {tabs.map(([to, label]) => <NavLink key={label} to={`/app/projects/${id}${to ? `/${to}` : ''}`} end className={({ isActive }) => cn('whitespace-nowrap border-b-2 px-3 py-2 text-sm', isActive ? 'border-blue font-medium' : 'border-transparent text-muted hover:text-text')}>{label}</NavLink>)}
      </nav>
      {error && <p className="mb-3 text-sm text-red">{error}</p>}
      <Outlet context={{ ...data, reload } satisfies ProjectContext} />
    </>
  );
}
