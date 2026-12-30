import { useState } from 'react';
import { useProject } from '../components/Layout';
import { useAction } from '../hooks';
import { api } from '../services/api';
import { Badge, Button, Card, Empty, Field, PageHead, Select, Textarea, cn } from '../components/ui';

export default function Impact() {
  const { project, requirements, reload } = useProject();
  const options = requirements.filter((r) => r.status !== 'missing');
  const [id, setId] = useState(options[0]?._id ?? '');
  const target = options.find((r) => r._id === id) ?? options[0];
  const [text, setText] = useState(target?.title ?? '');
  const { busy, run } = useAction();
  const result = project.impacts[0];
  if (!target) return <Empty title="Nothing to change yet" text="Run the analysis or add a confirmed requirement first." />;
  const payload = { projectId: project._id, requirementId: target._id, newText: text };
  return (
    <>
      <PageHead title="Change impact" text="Check what a change may affect before agreeing to it." />
      <Card className="space-y-3">
        <Field label="Requirement"><Select className="block w-full normal-case" value={target._id} onChange={(e) => { setId(e.target.value); setText(options.find((r) => r._id === e.target.value)!.title); }} options={options.map((r) => [r._id, r.title])} /></Field>
        <Field label="Modified requirement"><Textarea rows={3} value={text} onChange={(e) => setText(e.target.value)} maxLength={600} /></Field>
        <Button busy={busy} disabled={text.trim().length < 3 || text === target.title} onClick={() => run(() => api.post('/analysis/change-impact', payload)).then(reload)}>Analyse impact</Button>
      </Card>
      {result && (
        <>
          <Card className="mt-4">
            <p className={cn('mb-3 rounded-lg p-2 text-sm', result.mode === 'gemini' ? 'bg-violet/10' : 'bg-amber/10')}>{result.mode === 'gemini' ? 'AI suggestions from Gemini. Verify before relying on them.' : result.mode === 'demo' ? 'DEMO MODE — keyword-based suggestions, no AI call.' : 'Gemini was unavailable — keyword-based suggestions shown.'}</p>
            <h2 className="font-semibold">Changed requirement</h2>
            <p className="text-sm text-muted line-through">{result.before}</p><p className="text-sm">{result.after}</p>
            <h3 className="mt-3 text-sm font-semibold">Verified project facts</h3>
            <p className="text-sm text-muted">Status: {result.verifiedFacts.currentStatus} · Evidence: “{result.verifiedFacts.evidence || 'none'}” · Items depending on it in your graph: {result.verifiedFacts.dependents.join(', ') || 'none'}</p>
            <p className="mt-3 text-sm">{result.summary}</p>
          </Card>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{result.areas.map((a) => <Card key={a.area} className={cn('p-4', a.affected && 'border-amber/60')}><h3 className="font-semibold">{a.area}</h3><Badge tone={a.affected ? 'amber' : 'grey'}>{a.affected ? 'Likely affected' : 'No clear impact'}</Badge><p className="mt-2 text-sm text-muted">{a.detail}</p></Card>)}</div>
          <div className="mt-4 grid gap-4 md:grid-cols-3">{([['New dependencies', result.newDependencies], ['Potential risks', result.risks], ['Recommended actions', result.actions]] as const).map(([title, list]) => <Card key={title}><h3 className="mb-2 font-semibold">{title}</h3><ul className="list-disc space-y-1 pl-5 text-sm">{list.map((x) => <li key={x}>{x}</li>)}</ul>{!list.length && <p className="text-sm text-muted">None identified.</p>}</Card>)}</div>
          {requirements.some((r) => r._id === result.requirementId && r.title === result.before) && (
            <Card className="mt-4 flex flex-wrap items-center justify-between gap-3"><p className="text-sm">Has the client approved this change? The current state is saved as a version first.</p>
              <Button busy={busy} onClick={() => run(() => api.post('/analysis/change-impact/apply', { projectId: project._id, requirementId: result.requirementId, newText: result.after }), 'Change applied').then((ok) => { if (ok) reload(); })}>Client approved: apply change</Button></Card>
          )}
        </>
      )}
    </>
  );
}
