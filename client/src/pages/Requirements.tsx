import { useState, type FormEvent } from 'react';
import { Plus, Pencil, Trash2, Download, Check } from 'lucide-react';
import { useProject } from '../components/Layout';
import { useAction } from '../hooks';
import { api } from '../services/api';
import type { Requirement, Criterion } from '../services/types';
import { Badge, Button, Card, Empty, Field, Input, Modal, PageHead, Select, Textarea } from '../components/ui';

const CATEGORIES = ['objective', 'feature', 'functional', 'non-functional', 'page', 'integration', 'deliverable', 'deadline', 'budget', 'responsibility', 'acceptance'];
const PRIORITY: [string, string][] = [['must', 'Must have'], ['should', 'Should have'], ['could', 'Could have'], ['wont', "Won't have"]];
type Draft = Pick<Requirement, 'title' | 'description' | 'category' | 'status' | 'evidence' | 'priority' | 'responsible' | 'pending'> & { _id?: string };
const blank: Draft = { title: '', description: '', category: 'feature', status: 'missing', evidence: '', priority: 'should', responsible: 'unassigned', pending: false };

function CriterionRow({ c, reload }: { c: Criterion; reload: () => void }) {
  const [text, setText] = useState(c.text);
  const { busy, run } = useAction();
  const send = (fn: () => Promise<unknown>) => run(fn).then((ok) => ok && reload());
  return (
    <li className="flex flex-wrap items-start gap-2">
      <Textarea aria-label="Acceptance criterion" rows={1} className="field-sizing-content min-w-52 flex-1 resize-none" value={text} onChange={(e) => setText(e.target.value)} />
      <Badge>{c.status}</Badge>
      {text !== c.text && <Button size="sm" busy={busy} onClick={() => send(() => api.put(`/criteria/${c._id}`, { text }))}>Save</Button>}
      {text === c.text && c.status !== 'approved' && <Button size="sm" variant="outline" busy={busy} onClick={() => send(() => api.put(`/criteria/${c._id}`, { status: 'approved' }))}><Check className="size-3.5" />Approve</Button>}
      {c.status !== 'pending' && <Button size="sm" variant="ghost" onClick={() => send(() => api.put(`/criteria/${c._id}`, { status: 'pending' }))}>Pending</Button>}
      <Button size="sm" variant="ghost" aria-label="Delete criterion" onClick={() => send(() => api.delete(`/criteria/${c._id}`))}><Trash2 className="size-3.5" /></Button>
    </li>
  );
}

export default function Requirements() {
  const { project, requirements, criteria, reload } = useProject();
  const [status, setStatus] = useState('');
  const [priority, setPriority] = useState('');
  const [q, setQ] = useState('');
  const [draft, setDraft] = useState<Draft | null>(null);
  const [adding, setAdding] = useState<Record<string, string>>({});
  const { busy, run } = useAction();
  const shown = requirements.filter((r) => (!status || r.status === status) && (!priority || r.priority === priority) && r.title.toLowerCase().includes(q.toLowerCase()));
  const send = (fn: () => Promise<unknown>, msg?: string) => run(fn, msg).then((ok) => { if (ok) reload(); return ok; });

  const save = (e: FormEvent) => {
    e.preventDefault();
    const { _id, title, description, category, status: s, evidence, priority: p, responsible, pending } = draft!;
    const payload = { title, description, category, status: s, evidence, priority: p, responsible, pending };
    void send(() => _id ? api.put(`/requirements/${_id}`, payload) : api.post(`/projects/${project._id}/requirements`, payload), 'Requirement saved').then((ok) => ok && setDraft(null));
  };
  const exportCriteria = () => {
    const text = requirements.map((r) => { const own = criteria.filter((c) => c.requirement === r._id); return own.length ? `## ${r.title}\n${own.map((c) => `- [${c.status}] ${c.text}`).join('\n')}` : ''; }).filter(Boolean).join('\n\n');
    const url = URL.createObjectURL(new Blob([`# Acceptance criteria: ${project.name}\n\n${text}\n`], { type: 'text/markdown' }));
    Object.assign(document.createElement('a'), { href: url, download: 'acceptance-criteria.md' }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return (
    <>
      <PageHead title="Requirements" text="Prioritise with MoSCoW, assign owners and approve acceptance criteria.">
        <Button variant="outline" onClick={exportCriteria} disabled={!criteria.length}><Download className="size-4" />Export criteria</Button>
        <Button onClick={() => setDraft(blank)}><Plus className="size-4" />Add requirement</Button>
      </PageHead>
      <div className="mb-4 flex flex-wrap gap-2">
        <Input className="sm:w-64" placeholder="Search requirements" aria-label="Search requirements" value={q} onChange={(e) => setQ(e.target.value)} />
        <Select aria-label="Filter status" value={status} onChange={(e) => setStatus(e.target.value)} options={[['', 'All statuses'], 'confirmed', 'unclear', 'missing']} />
        <Select aria-label="Filter priority" value={priority} onChange={(e) => setPriority(e.target.value)} options={[['', 'All priorities'], ...PRIORITY]} />
      </div>
      {!shown.length ? <Empty title="No requirements to show" text="Run the analysis, add one, or change the filters." /> : (
        <div className="space-y-3">
          {shown.map((r) => {
            const own = criteria.filter((c) => c.requirement === r._id);
            return (
              <Card key={r._id} className="p-4">
                <div className="flex flex-wrap items-start gap-2">
                  <div className="mr-auto min-w-52 flex-1"><p className="font-medium">{r.title}</p>
                    <p className="text-xs text-muted">{r.category} · {r.origin === 'manual' ? 'added by you' : 'extracted'}{r.evidence && ` · “${r.evidence}”`}{r.status !== 'confirmed' && r.reason && ` · ${r.reason}`}</p></div>
                  <Badge>{r.status}</Badge>{r.pending && <Badge>pending</Badge>}
                  <Select aria-label={`Priority of ${r.title}`} className="h-8" value={r.priority} onChange={(e) => send(() => api.put(`/requirements/${r._id}`, { priority: e.target.value }))} options={PRIORITY} />
                  <Select aria-label={`Owner of ${r.title}`} className="h-8" value={r.responsible} onChange={(e) => send(() => api.put(`/requirements/${r._id}`, { responsible: e.target.value }))} options={['unassigned', 'client', 'developer']} />
                  <Button size="sm" variant="ghost" aria-label={`Edit ${r.title}`} onClick={() => setDraft(r)}><Pencil className="size-3.5" /></Button>
                  <Button size="sm" variant="ghost" aria-label={`Delete ${r.title}`} onClick={() => window.confirm('Delete this requirement and its criteria?') && send(() => api.delete(`/requirements/${r._id}`), 'Deleted')}><Trash2 className="size-3.5" /></Button>
                </div>
                {r.status === 'confirmed' && (
                  <details className="mt-2">
                    <summary className="cursor-pointer text-sm text-blue">Acceptance criteria ({own.filter((c) => c.status === 'approved').length}/{own.length} approved)</summary>
                    <ul className="mt-2 space-y-2">{own.map((c) => <CriterionRow key={c._id + c.text} c={c} reload={reload} />)}</ul>
                    <form className="mt-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); void send(() => api.post('/criteria', { requirement: r._id, text: adding[r._id] })).then((ok) => ok && setAdding({ ...adding, [r._id]: '' })); }}>
                      <Input required minLength={3} placeholder="Add a criterion" aria-label="New criterion" value={adding[r._id] ?? ''} onChange={(e) => setAdding({ ...adding, [r._id]: e.target.value })} />
                      <Button type="submit" variant="outline">Add</Button>
                    </form>
                  </details>
                )}
              </Card>
            );
          })}
        </div>
      )}
      <Modal open={!!draft} onClose={() => setDraft(null)} title={draft?._id ? 'Edit requirement' : 'Add requirement'}>
        {draft && (
          <form className="space-y-3" onSubmit={save}>
            <Field label="Title"><Input required minLength={3} maxLength={400} value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} /></Field>
            <div className="flex flex-wrap gap-3">
              <Field label="Category"><Select value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value })} options={CATEGORIES} /></Field>
              <Field label="Status"><Select value={draft.status} onChange={(e) => setDraft({ ...draft, status: e.target.value as Requirement['status'] })} options={['confirmed', 'unclear', 'missing']} /></Field>
              <Field label="Priority"><Select value={draft.priority} onChange={(e) => setDraft({ ...draft, priority: e.target.value as Requirement['priority'] })} options={PRIORITY} /></Field>
            </div>
            <Field label="Evidence" hint="Required for Confirmed: copy the exact words from the request or a saved client answer."><Textarea rows={2} value={draft.evidence} onChange={(e) => setDraft({ ...draft, evidence: e.target.value })} /></Field>
            <Field label="Notes"><Textarea rows={2} value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} /></Field>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={draft.pending} onChange={(e) => setDraft({ ...draft, pending: e.target.checked })} />Mark as pending</label>
            <Button type="submit" busy={busy}>Save</Button>
          </form>
        )}
      </Modal>
    </>
  );
}
