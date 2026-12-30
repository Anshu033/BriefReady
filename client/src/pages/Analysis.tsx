import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Trash2, Play, ShieldCheck } from 'lucide-react';
import { useProject } from '../components/Layout';
import { useAction, useElapsed } from '../hooks';
import { api } from '../services/api';
import type { Question, Task } from '../services/types';
import { Badge, Button, Card, Empty, Input, Modal, Textarea, cn } from '../components/ui';
import { useNavigate } from 'react-router-dom';

function QuestionItem({ q, saved }: { q: Question; saved: () => void }) {
  const [answer, setAnswer] = useState(q.answer);
  const { busy, run } = useAction();
  return (
    <li className="rounded-xl border border-line p-3">
      <div className="flex items-start gap-2"><Badge>{q.priority}</Badge><p className="text-sm font-medium">{q.question}</p></div>
      <p className="mt-1 text-xs text-muted">Why it matters: {q.why}</p>
      <form className="mt-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); void run(() => api.put(`/questions/${q._id}`, { answer }), 'Answer saved as evidence').then((ok) => ok && saved()); }}>
        <Input aria-label={`Client answer to: ${q.question}`} placeholder="Record the client’s answer" value={answer} onChange={(e) => setAnswer(e.target.value)} maxLength={1000} />
        <Button type="submit" size="sm" className="h-10" variant="outline" busy={busy} disabled={answer === q.answer}>Save</Button>
      </form>
    </li>
  );
}

const Section = ({ title, note, children }: { title: string; note?: string; children: ReactNode }) => <Card className="mt-4"><h2 className="font-semibold">{title}</h2>{note && <p className="mb-3 text-xs text-muted">{note}</p>}<div className="mt-3">{children}</div></Card>;

export default function Analysis() {
  const { project, requirements, risks, questions, activity, reload } = useProject();
  const { busy, run } = useAction();
  const audit = useAction();
  const [editing, setEditing] = useState(false);
  const [input, setInput] = useState('');
  const [task, setTask] = useState({ title: '', assignee: '', role: '' });
  const [confirmDelete, setConfirmDelete] = useState(false);
  const navigate = useNavigate();
  const seconds = useElapsed(busy && !editing && !confirmDelete);
  const r = project.readiness;
  const [filter, setFilter] = useState('all');
  const tone = { confirmed: 'bg-green/15 text-green', unclear: 'bg-amber/15 text-amber', missing: 'bg-red/15 text-red' };
  const marks = requirements.filter((x) => x.evidence && project.rawInput.includes(x.evidence));
  const escape = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const parts = marks.length ? project.rawInput.split(new RegExp(`(${marks.map((x) => escape(x.evidence)).sort((a, b) => b.length - a.length).join('|')})`)) : [project.rawInput];
  const warnings = risks.filter((x) => !x.resolved && (x.severity === 'critical' || x.severity === 'high'));
  const meta = project.analysis;
  const analyze = () => run(() => api.post('/analysis', { projectId: project._id }), 'Analysis complete').then(reload);
  const saveTasks = (tasks: Task[]) => run(() => api.put(`/projects/${project._id}`, { tasks })).then((ok) => { if (ok) reload(); return ok; });

  return (
    <>
      <div className="grid items-start gap-4 xl:grid-cols-[1fr_1.3fr_0.9fr]">
      <Card>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2"><h2 className="font-semibold">Original request</h2>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={() => { setInput(project.rawInput); setEditing(true); }}>Edit</Button>
            <Button size="sm" busy={busy} onClick={analyze}><Play className="size-3.5" />{busy && seconds > 1 ? `Working… ${seconds}s` : meta ? 'Re-analyse' : 'Start AI analysis'}</Button>
            <Button size="sm" variant="danger" aria-label="Delete project" onClick={() => setConfirmDelete(true)}><Trash2 className="size-3.5" /></Button>
          </div>
        </div>
        <p className="whitespace-pre-wrap break-words rounded-lg bg-bg p-3 text-sm leading-relaxed">{parts.map((t, i) => { const m = marks.find((x) => x.evidence === t); return m ? <mark key={i} className={cn('rounded px-1', tone[m.status])}>{t}</mark> : t; })}</p>
        {!!project.clarifications.length && <div className="mt-3 border-t border-line pt-3 text-sm"><p className="font-medium">Client clarifications</p>{project.clarifications.map((c) => <p key={c.question} className="text-muted">{c.question} <span className="text-text">{c.answer}</span></p>)}</div>}
      </Card>

      <Card>
        <h2 className="font-semibold">Extracted requirements</h2>
        <div className="my-3 flex flex-wrap gap-2">{['all', 'confirmed', 'unclear', 'missing'].map((f) => <Button key={f} size="sm" variant="outline" aria-pressed={filter === f} className={cn('capitalize', filter === f && 'border-violet bg-violet/15 text-violet')} onClick={() => setFilter(f)}>{f} ({requirements.filter((x) => f === 'all' || x.status === f).length})</Button>)}</div>
        <ul className="max-h-[36rem] space-y-3 overflow-y-auto">{requirements.filter((x) => filter === 'all' || x.status === filter).map((x) => (
          <li key={x._id} className="rounded-lg border border-line bg-raised/50 p-3 text-sm">
            <div className="flex justify-between gap-2"><Badge>{x.status}</Badge><span className="text-xs text-muted">{x.category} · {Math.round(x.confidence * 100)}%</span></div>
            <p className="mt-2 font-medium">{x.title}</p>
            <p className="text-xs text-muted">{x.status === 'confirmed' ? `Evidence: “${x.evidence}”` : x.reason}</p>
          </li>))}
          {!requirements.length && <li className="text-sm text-muted">Start the analysis to extract requirements.</li>}
        </ul>
      </Card>

      <Card>
        <h2 className="font-semibold">AI insights</h2>
        {r ? <><p className="mt-3 flex justify-between text-sm">Readiness score<span className="text-xl font-semibold text-amber">{r.score}%</span></p>
          <div className="h-2 rounded-full bg-raised"><div className="h-full rounded-full bg-amber" style={{ width: `${r.score}%` }} /></div>
          <p className="mt-1 text-xs text-muted">{r.label}</p></> : <p className="text-sm text-muted">No score yet.</p>}
        {!!warnings.length && <div className="mt-4 rounded-lg border border-red/40 bg-red/5 p-3 text-xs"><p className="font-semibold text-red">Warnings ({warnings.length})</p>{warnings.slice(0, 3).map((w) => <p key={w._id} className="mt-2">{w.title}</p>)}</div>}
        {!!questions.length && <div className="mt-4 text-xs"><p className="font-semibold text-violet">Client questions to ask next</p><ol className="list-decimal pl-4">{questions.filter((x) => !x.answer).slice(0, 3).map((x) => <li key={x._id} className="mt-2">{x.question}</li>)}</ol></div>}
        <Button asChild className="mt-4 w-full"><Link to="editor">Open in brief editor</Link></Button>
      </Card>
      </div>

      {meta && (
        <div role="status" className={cn('mt-4 rounded-xl border p-3 text-sm', meta.mode === 'gemini' && !meta.partialFallback ? 'border-blue/40 bg-blue/5' : 'border-amber/50 bg-amber/10')}>
          <strong>{meta.mode === 'demo' ? 'DEMO MODE — no AI call was made.' : meta.mode === 'fallback' ? 'Gemini was unavailable — rule-based fallback used.' : `Analysed with Google Gemini (${meta.model}).`}</strong>{' '}
          {meta.mode === 'demo' && 'Results come from deterministic rules. Set GEMINI_API_KEY on the server for live AI.'}
          {meta.warnings.map((w) => <span key={w} className="block text-muted">{w}</span>)}
          <span className="mt-1 block text-xs text-muted">Stages run: {meta.stages.join(' → ')}</span>
        </div>
      )}

      {!meta || !r ? <div className="mt-4"><Empty title="Not analysed yet" text="Start the analysis to sort this request into confirmed, unclear and missing." /></div> : (
        <>
          <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_1.4fr]">
            <Card>
              <p className="text-sm text-muted">Readiness score</p>
              <p className={cn('font-display text-6xl font-bold', r.score >= 80 ? 'text-green' : r.score >= 40 ? 'text-amber' : 'text-red')}>{r.score}<span className="text-lg text-muted">/100</span></p>
              <p className="font-semibold">{r.label}</p>
              <p className="mt-1 text-xs text-muted">Calculated by a fixed formula, not by AI.</p>
              {!!r.actions.length && <><h3 className="mt-4 text-sm font-semibold">Next actions</h3><ol className="list-decimal pl-5 text-sm">{r.actions.slice(0, 4).map((a) => <li key={a}>{a}</li>)}</ol></>}
            </Card>
            <Card>
              <ul className="space-y-3">{r.categories.map((c) => (
                <li key={c.key}><div className="flex justify-between text-sm"><span>{c.label}</span><span className="text-muted">{c.points} / {c.weight}</span></div>
                  <div className="h-1.5 rounded-full bg-raised" role="progressbar" aria-label={c.label} aria-valuenow={c.percent} aria-valuemin={0} aria-valuemax={100}><div className="h-full rounded-full bg-blue" style={{ width: `${c.percent}%` }} /></div>
                  <p className="text-xs text-muted">{c.note}</p></li>
              ))}</ul>
            </Card>
          </div>

          <Section title="Questions for the client" note="Saved answers count as evidence and update the score. Re-analyse to extract requirements from them.">
            <ul className="grid gap-3 lg:grid-cols-2">{[...questions].sort((a, b) => ['critical', 'important', 'optional'].indexOf(a.priority) - ['critical', 'important', 'optional'].indexOf(b.priority)).map((q) => <QuestionItem key={q._id + q.answer} q={q} saved={reload} />)}</ul>
          </Section>

          {project.estimate && (
            <Section title="Project estimate" note="AI-generated suggestion, not a commitment. In demo mode it comes from a simple rule.">
              <p className="mb-2 text-sm">Complexity: <strong className="capitalize">{project.estimate.complexity}</strong> · Total about {project.estimate.phases.reduce((a, p) => a + p.effortDays, 0)} person-days · Roles: {project.estimate.roles.join(', ')}</p>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{project.estimate.phases.map((p) => <div key={p.name} className="rounded-xl bg-raised p-3 text-sm"><p className="font-medium">{p.name}</p><p className="text-muted">{p.effortDays} day(s)</p></div>)}</div>
            </Section>
          )}

          <Section title="Quality audit" note="Checks evidence, duplicates, contradictions, criteria and dependencies.">
            <Button size="sm" variant="outline" busy={audit.busy} onClick={() => audit.run(() => api.post('/analysis/quality-audit', { projectId: project._id }), 'Audit finished').then(reload)}><ShieldCheck className="size-4" />Run audit</Button>
            {project.audit && <>
              <p className="my-2 text-xs text-muted">{project.audit.issues.length} issue(s) · {project.audit.mode === 'gemini' ? 'rules and Gemini' : 'rule-based checks'} · {new Date(project.audit.at).toLocaleString()} {project.audit.warning}</p>
              <ul className="space-y-2">{project.audit.issues.map((i, n) => <li key={n} className="rounded-xl border border-line p-3 text-sm"><div className="flex flex-wrap items-center gap-2"><Badge>{i.severity}</Badge><strong>{i.type}</strong><span>{i.issue}</span></div><p className="text-muted">{i.explanation} <span className="text-text">Fix: {i.suggestion}</span></p></li>)}</ul>
            </>}
          </Section>

          <Section title="Tasks and responsibilities" note="Assign work to people by name. They do not need accounts.">
            <ul className="mb-3 space-y-2">{project.tasks.map((t, i) => (
              <li key={t._id} className="flex items-center gap-3 text-sm"><input type="checkbox" className="size-4 accent-violet" checked={t.done} aria-label={`Done: ${t.title}`} onChange={() => saveTasks(project.tasks.map((x, j) => j === i ? { ...x, done: !x.done } : x))} />
                <span className={cn('flex-1', t.done && 'text-muted line-through')}>{t.title}</span><span className="text-muted">{[t.assignee, t.role].filter(Boolean).join(' · ') || 'Unassigned'}</span>
                <Button size="sm" variant="ghost" aria-label={`Delete task ${t.title}`} onClick={() => saveTasks(project.tasks.filter((_, j) => j !== i))}><Trash2 className="size-3.5" /></Button></li>
            ))}</ul>
            <form className="grid gap-2 sm:grid-cols-[2fr_1fr_1fr_auto]" onSubmit={(e) => { e.preventDefault(); void saveTasks([...project.tasks, { ...task, done: false, requirementId: '' }]).then((ok) => ok && setTask({ title: '', assignee: '', role: '' })); }}>
              <Input required placeholder="Task" aria-label="Task" value={task.title} onChange={(e) => setTask({ ...task, title: e.target.value })} />
              <Input placeholder="Assignee" aria-label="Assignee" value={task.assignee} onChange={(e) => setTask({ ...task, assignee: e.target.value })} />
              <Input placeholder="Role" aria-label="Role" value={task.role} onChange={(e) => setTask({ ...task, role: e.target.value })} />
              <Button type="submit" busy={busy}>Add</Button>
            </form>
          </Section>
          <p className="mt-4 text-right"><Button asChild><Link to="editor">Open the brief</Link></Button></p>
        </>
      )}

      {!!activity.length && <Section title="Project activity"><ul className="space-y-1 text-sm">{activity.slice(0, 8).map((a) => <li key={a._id} className="flex justify-between gap-2"><span>{a.action}</span><time className="text-muted">{new Date(a.createdAt).toLocaleString()}</time></li>)}</ul></Section>}

      <Modal open={editing} onClose={() => setEditing(false)} title="Edit request">
        <Textarea rows={10} value={input} onChange={(e) => setInput(e.target.value)} aria-label="Client request" maxLength={20000} />
        <p className="my-2 text-xs text-muted">Re-analyse after saving. The current analysis is backed up as a version first.</p>
        <Button busy={busy} disabled={input.trim().length < 10} onClick={() => run(() => api.put(`/projects/${project._id}`, { rawInput: input }), 'Saved').then((ok) => { if (ok) { setEditing(false); reload(); } })}>Save</Button>
      </Modal>
      <Modal open={confirmDelete} onClose={() => setConfirmDelete(false)} title="Delete this project?">
        <p className="mb-4 text-sm">This removes its requirements, brief and versions. It cannot be undone.</p>
        <Button variant="danger" busy={busy} onClick={() => run(() => api.delete(`/projects/${project._id}`), 'Project deleted').then((ok) => ok && navigate('/app'))}>Delete project</Button>
      </Modal>
    </>
  );
}
