import { useProject } from '../components/Layout';
import { useAction } from '../hooks';
import { api } from '../services/api';
import type { Risk } from '../services/types';
import { Badge, Button, Card, Empty, PageHead, Reveal, cn } from '../components/ui';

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
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-5">
        {[['Overall level', ORDER.find((x) => open.some((r) => r.severity === x)) ?? 'clear'], ...ORDER.map((x) => [`${x} risks`, open.filter((r) => r.severity === x).length])].map(([label, value], i) => (
          <Reveal key={label} i={i}><Card className="p-4"><p className="text-xs capitalize text-muted">{label}</p>
            <p className="mt-1 text-2xl font-semibold capitalize" style={{ color: i ? COLOR[ORDER[i - 1]] : undefined }}>{value}</p></Card></Reveal>
        ))}
      </div>
      {sorted.some((r) => r.creepScore != null) && <><h2 className="mb-2 font-semibold">Scope creep predictor</h2><div className="mb-6 space-y-3">{sorted.filter((r) => r.creepScore != null).map(card)}</div></>}
      <h2 className="mb-2 font-semibold">Delivery risks</h2>
      <div className="space-y-3">{sorted.filter((r) => r.creepScore == null).map(card)}</div>
    </>
  );
}
