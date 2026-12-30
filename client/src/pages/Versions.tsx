import { useState } from 'react';
import { useProject } from '../components/Layout';
import { useAction, useFetch } from '../hooks';
import { api } from '../services/api';
import { Badge, Button, Card, Empty, ErrorState, Input, Modal, PageHead, Select, Skeleton } from '../components/ui';

interface V { _id: string; number: number; summary: string; editor: { name: string }; createdAt: string }
interface Change { added: string[]; removed: string[]; modified: { before: string; after: string }[] }
interface Diff { from: number; to: number; requirements: Change; criteria: Change; brief: Change }

export default function Versions() {
  const { project, reload } = useProject();
  const { data, error, reload: refresh } = useFetch<{ versions: V[] }>(`/versions/${project._id}`);
  const [summary, setSummary] = useState('');
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const [diff, setDiff] = useState<Diff | null>(null);
  const [view, setView] = useState<any>(null);
  const [restore, setRestore] = useState<V | null>(null);
  const { busy, run } = useAction();
  if (error) return <ErrorState message={error} retry={refresh} />;
  if (!data) return <Skeleton />;
  const versions = data.versions;
  const options = versions.map((v) => [v._id, `v${v.number}: ${v.summary.slice(0, 40)}`] as [string, string]);
  const from = a || versions[1]?._id, to = b || versions[0]?._id;
  return (
    <>
      <PageHead title="Version history" text="Versions are never overwritten." />
      <Card className="mb-4"><form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); void run(() => api.post(`/versions/${project._id}`, { summary }), 'Version saved').then((ok) => { if (ok) { setSummary(''); refresh(); } }); }}>
        <Input className="min-w-52 flex-1" required minLength={3} maxLength={300} placeholder="Change summary" aria-label="Change summary" value={summary} onChange={(e) => setSummary(e.target.value)} />
        <Button type="submit" busy={busy} disabled={project.status === 'draft'}>Save current version</Button></form></Card>
      {!versions.length ? <Empty title="No versions yet" text="Save the current brief as a baseline." /> : (
        <>
          {versions.length > 1 && (
            <Card className="mb-4"><h2 className="mb-2 font-semibold">Compare</h2>
              <div className="flex flex-wrap gap-2"><Select aria-label="From version" className="max-w-full normal-case" value={from} onChange={(e) => setA(e.target.value)} options={options} /><Select aria-label="To version" className="max-w-full normal-case" value={to} onChange={(e) => setB(e.target.value)} options={options} />
                <Button variant="outline" busy={busy} onClick={() => run(async () => setDiff((await api.get(`/versions/compare?a=${from}&b=${to}`)).data))}>Compare</Button></div>
              {diff && <div className="mt-4 space-y-4"><p className="text-sm text-muted">Changes from v{diff.from} to v{diff.to}</p>
                {(['requirements', 'criteria', 'brief'] as const).map((k) => { const d = diff[k]; return (
                  <div key={k}><h3 className="text-sm font-semibold capitalize">{k === 'requirements' ? 'Modified requirements' : k}</h3>
                    <ul className="text-sm">{d.added.map((x, i) => <li key={`a${i}`} className="text-green">+ {x}</li>)}{d.removed.map((x, i) => <li key={`r${i}`} className="text-red">− {x}</li>)}{d.modified.map((x, i) => <li key={`m${i}`}><span className="text-muted line-through">{x.before}</span> → {x.after}</li>)}</ul>
                    {!d.added.length && !d.removed.length && !d.modified.length && <p className="text-sm text-muted">No changes.</p>}</div>
                ); })}</div>}
            </Card>
          )}
          <ul className="space-y-3">{versions.map((v) => (
            <li key={v._id}><Card className="flex flex-wrap items-center gap-3 p-4"><Badge tone="blue">{`v${v.number}`}</Badge><div className="mr-auto min-w-0"><p className="font-medium">{v.summary}</p><p className="text-xs text-muted">{v.editor.name} · {new Date(v.createdAt).toLocaleString()}</p></div>
              <Button size="sm" variant="outline" onClick={() => run(async () => setView((await api.get(`/versions/detail/${v._id}`)).data.version))}>View</Button>
              <Button size="sm" variant="outline" onClick={() => setRestore(v)}>Restore</Button></Card></li>
          ))}</ul>
        </>
      )}
      <Modal open={!!view} onClose={() => setView(null)} title={`Version ${view?.number}`}>
        {view?.snapshot.sections.map((s: any) => <div key={s.key} className="mb-3"><h3 className="text-sm font-semibold">{s.title}</h3><ul className="list-disc pl-5 text-sm">{s.items.map((i: any) => <li key={i.id}>{i.text}</li>)}</ul>{!s.items.length && <p className="text-sm text-muted">None.</p>}</div>)}
      </Modal>
      <Modal open={!!restore} onClose={() => setRestore(null)} title={`Restore version ${restore?.number}?`}>
        <p className="mb-4 text-sm">The current state is saved as a new version first, so nothing is lost.</p>
        <Button busy={busy} onClick={() => run(() => api.post(`/versions/${restore!._id}/restore`), 'Version restored').then((ok) => { if (ok) { setRestore(null); setDiff(null); refresh(); reload(); } })}>Restore</Button>
      </Modal>
    </>
  );
}
