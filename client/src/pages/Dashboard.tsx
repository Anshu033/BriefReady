import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Bar, BarChart, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Plus, Search } from 'lucide-react';
import { useFetch } from '../hooks';
import { Badge, Button, Card, Empty, ErrorState, Input, PageHead, Reveal, Select, Skeleton } from '../components/ui';

interface Stats { totalProjects: number; completedAnalyses: number; averageReadiness: number | null; criticalRisks: number; projectStatus: { _id: string; count: number }[]; requirementDistribution: { _id: string; count: number }[]; activity: { _id: string; action: string; projectName: string; createdAt: string }[] }
interface List { projects: { _id: string; name: string; type: string; status: string; updatedAt: string; readiness?: { score: number; label: string } }[]; requirementMatches: { _id: string; title: string; status: string; project: string }[] }
const COLORS: Record<string, string> = { confirmed: 'var(--green)', unclear: 'var(--amber)', missing: 'var(--red)', draft: 'var(--muted)', analyzed: 'var(--blue)', approved: 'var(--green)', analyzing: 'var(--violet)' };
const tip = { contentStyle: { background: 'var(--raised)', border: '1px solid var(--line)', borderRadius: 8 }, itemStyle: { color: 'var(--text)' }, labelStyle: { color: 'var(--text)' } };

export default function Dashboard() {
  const stats = useFetch<Stats>('/dashboard');
  const [q, setQ] = useState('');
  const [search, setSearch] = useState('');
  const urlQ = useSearchParams()[0].get('q');
  useEffect(() => { if (urlQ !== null) setQ(urlQ); }, [urlQ]);
  const [status, setStatus] = useState('');
  const [type, setType] = useState('');
  const [sort, setSort] = useState('updated');
  useEffect(() => { const t = setTimeout(() => setSearch(q.trim()), 300); return () => clearTimeout(t); }, [q]);
  const list = useFetch<List>(`/projects?${new URLSearchParams({ q: search, status, type, sort })}`);
  const s = stats.data;
  return (
    <>
      <PageHead title="Dashboard" text="Your projects and what needs attention."><Button asChild><Link to="/app/new"><Plus className="size-4" />New project</Link></Button></PageHead>
      {stats.error && <ErrorState message={stats.error} retry={stats.reload} />}
      {!s ? !stats.error && <Skeleton /> : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {([['Total projects', s.totalProjects], ['Completed analyses', s.completedAnalyses], ['Average readiness', s.averageReadiness ?? '—'], ['Open critical risks', s.criticalRisks]] as const).map(([label, value], i) => (
              <Reveal key={label} i={i}><Card className={`border-t-4 p-4 ${['border-t-violet', 'border-t-green', 'border-t-amber', 'border-t-red'][i]}`}><p className="text-xs text-muted">{label}</p><p className={`mt-1 font-display text-3xl font-semibold ${i === 3 && value ? 'text-red' : ''}`}>{value}</p></Card></Reveal>
            ))}
          </div>
          {s.totalProjects > 0 && (
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <Card><h2 className="mb-2 font-semibold">Project status</h2>
                <div className="h-48"><ResponsiveContainer><PieChart><Pie data={s.projectStatus} dataKey="count" nameKey="_id" innerRadius={45} outerRadius={70} stroke="none">{s.projectStatus.map((d) => <Cell key={d._id} fill={COLORS[d._id]} />)}</Pie><Tooltip {...tip} /></PieChart></ResponsiveContainer></div>
                <ul className="flex flex-wrap justify-center gap-4 text-xs">{s.projectStatus.map((d) => <li key={d._id} className="flex items-center gap-1.5 capitalize"><span className="size-2 rounded-full" style={{ background: COLORS[d._id] }} />{d._id}: {d.count}</li>)}</ul>
              </Card>
              <Card><h2 className="mb-2 font-semibold">Requirement distribution</h2>
                {s.requirementDistribution.length ? <div className="h-52"><ResponsiveContainer><BarChart data={s.requirementDistribution}><XAxis dataKey="_id" stroke="var(--muted)" fontSize={12} /><YAxis allowDecimals={false} stroke="var(--muted)" fontSize={12} width={28} /><Tooltip {...tip} cursor={{ fill: 'var(--raised)' }} /><Bar dataKey="count" radius={[6, 6, 0, 0]}>{s.requirementDistribution.map((d) => <Cell key={d._id} fill={COLORS[d._id]} />)}</Bar></BarChart></ResponsiveContainer></div> : <p className="text-sm text-muted">Run an analysis to see this chart.</p>}
              </Card>
            </div>
          )}
        </>
      )}

      <Card className="mt-4">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 className="mr-auto font-semibold">{search || status || type ? 'Matching projects' : 'Recent projects'}</h2>
          <span id="projects" />
          <div className="relative w-full sm:w-64"><Search className="absolute left-3 top-3 size-4 text-muted" /><Input className="pl-9" placeholder="Search projects and requirements" aria-label="Search projects and requirements" value={q} onChange={(e) => setQ(e.target.value)} /></div>
          <Select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)} options={[['', 'All statuses'], 'draft', 'analyzed', 'approved']} />
          <Select aria-label="Type" value={type} onChange={(e) => setType(e.target.value)} options={[['', 'All types'], 'website', 'mobile', 'ecommerce', 'ai-ml', 'saas', 'api']} />
          <Select aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value)} options={[['updated', 'Last updated'], ['oldest', 'Oldest first'], ['name', 'Name'], ['readiness', 'Readiness']]} />
        </div>
        {list.error ? <ErrorState message={list.error} retry={list.reload} /> : !list.data ? <Skeleton /> : !list.data.projects.length ? (
          <Empty title={search || status || type ? 'Nothing matches' : 'No projects yet'} text={search || status || type ? 'Try another search or filter.' : 'Paste a client request to create your first brief.'} action={<Button asChild size="sm"><Link to="/app/new">New project</Link></Button>} />
        ) : (
          <ul className="divide-y divide-line">
            {list.data.projects.map((p) => (
              <li key={p._id}><Link to={`/app/projects/${p._id}`} className="flex flex-wrap items-center gap-3 rounded-lg px-2 py-3 hover:bg-raised">
                <span className="mr-auto min-w-0"><span className="block truncate font-medium">{p.name}</span><span className="text-xs text-muted">{({ website: 'Website', mobile: 'Mobile app', ecommerce: 'E-commerce', 'ai-ml': 'AI / ML', saas: 'SaaS', api: 'API' } as Record<string, string>)[p.type]} · Updated {new Date(p.updatedAt).toLocaleDateString()}</span></span>
                <Badge>{p.status}</Badge><span className="w-36 text-right text-sm">{p.readiness ? `${p.readiness.score} · ${p.readiness.label}` : 'Not analysed'}</span>
              </Link></li>
            ))}
          </ul>
        )}
        {!!list.data?.requirementMatches.length && (
          <div className="mt-4 border-t border-line pt-3"><h3 className="mb-2 text-sm font-semibold">Matching requirements</h3>
            {list.data.requirementMatches.map((r) => <Link key={r._id} to={`/app/projects/${r.project}/requirements`} className="flex justify-between gap-2 py-1 text-sm hover:text-blue"><span className="truncate">{r.title}</span><Badge>{r.status}</Badge></Link>)}
          </div>
        )}
      </Card>

      {!!s?.activity.length && (
        <Card className="mt-4"><h2 className="mb-2 font-semibold">Recent activity</h2>
          <ul className="space-y-2 text-sm">{s.activity.map((a) => <li key={a._id} className="flex flex-wrap justify-between gap-2"><span>{a.action}{a.projectName && <span className="text-muted"> · {a.projectName}</span>}</span><time className="text-muted">{new Date(a.createdAt).toLocaleString()}</time></li>)}</ul>
        </Card>
      )}
    </>
  );
}
