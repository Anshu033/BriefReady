import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useProject } from '../components/Layout';
import { useAction } from '../hooks';
import { api } from '../services/api';
import type { Risk } from '../services/types';
import { Badge, Button, Card, Empty, PageHead, cn } from '../components/ui';

const ORDER = ['critical', 'high', 'medium', 'low'] as const;
const COLOR = { critical: 'var(--red)', high: 'var(--amber)', medium: 'var(--blue)', low: 'var(--muted)' };

export default function Risks() {
  const { risks, reload } = useProject();
  const { busy, run } = useAction();
  if (!risks.length) return <Empty title="No risks recorded" text="Run the analysis to identify scope, deadline, technical, dependency and communication risks." />;
  const open = risks.filter((r) => !r.resolved);
  const sorted = [...risks].sort((a, b) => Number(a.resolved) - Number(b.resolved) || ORDER.indexOf(a.severity) - ORDER.indexOf(b.severity));
  const card = (r: Risk) => (
    <Card key={r._id} className={cn('p-4', r.resolved && 'opacity-60')}>
      <div className="flex flex-wrap items-center gap-2"><Badge>{r.severity}</Badge><Badge tone="grey">{r.type}</Badge><h3 className="mr-auto font-semibold">{r.title}</h3>
        <Button size="sm" variant="outline" busy={busy} onClick={() => run(() => api.put(`/risks/${r._id}`, { resolved: !r.resolved })).then(reload)}>{r.resolved ? 'Reopen' : 'Mark resolved'}</Button></div>
      {r.creepScore != null && (
        <div className="mt-3"><p className="text-sm">Scope creep indicator: <strong>{r.creepScore}/100</strong> <span className="text-xs text-muted">(a rule-based signal count, not a statistical probability)</span></p>
          <div className="h-1.5 rounded-full bg-raised"><div className="h-full rounded-full" style={{ width: `${r.creepScore}%`, background: COLOR[r.severity] }} /></div>
          <ul className="mt-1 text-xs text-muted">{r.signals.map((s) => <li key={s}>{s}</li>)}</ul></div>
      )}
      <dl className="mt-3 grid gap-2 text-sm md:grid-cols-3">
        <div><dt className="text-xs text-muted">Reason</dt><dd>{r.reason}</dd></div>
        <div><dt className="text-xs text-muted">Potential impact</dt><dd>{r.impact}</dd></div>
        <div><dt className="text-xs text-muted">Suggested clarification</dt><dd>{r.clarification}</dd></div>
      </dl>
    </Card>
  );
  return (
    <>
      <PageHead title="Risk analysis" text={`${open.length} open of ${risks.length}. These are suggestions to review.`} />
      <Card className="mb-4"><div className="h-44"><ResponsiveContainer><BarChart data={ORDER.map((s) => ({ severity: s, count: open.filter((r) => r.severity === s).length }))}>
        <XAxis dataKey="severity" stroke="var(--muted)" fontSize={12} /><YAxis allowDecimals={false} width={28} stroke="var(--muted)" fontSize={12} /><Tooltip cursor={{ fill: 'var(--raised)' }} contentStyle={{ background: 'var(--raised)', border: '1px solid var(--line)' }} />
        <Bar dataKey="count" radius={[6, 6, 0, 0]}>{ORDER.map((s) => <Cell key={s} fill={COLOR[s]} />)}</Bar></BarChart></ResponsiveContainer></div></Card>
      {sorted.some((r) => r.creepScore != null) && <><h2 className="mb-2 font-semibold">Scope creep predictor</h2><div className="mb-6 space-y-3">{sorted.filter((r) => r.creepScore != null).map(card)}</div></>}
      <h2 className="mb-2 font-semibold">Delivery risks</h2>
      <div className="space-y-3">{sorted.filter((r) => r.creepScore == null).map(card)}</div>
    </>
  );
}
