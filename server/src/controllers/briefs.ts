import type { Request, Response } from 'express';
import { Brief, Project, ProjectVersion, Requirement, Risk, ClientQuestion, AcceptanceCriteria } from '../models/index.js';
import { body } from '../middleware/index.js';
import * as v from '../validators/index.js';
import { ownedProject, ownedDoc, log, createVersion, syncBrief, refreshReadiness } from '../services/project.js';
import { buildSections, briefText } from '../services/brief.js';
import { writePdf } from '../services/pdf.js';
import { loadData } from '../services/project.js';
import { HttpError } from '../utils/http.js';

export async function get(req: Request, res: Response) {
  const project = await ownedProject(req.userId, req.params.projectId);
  if (project.status === 'draft') throw new HttpError(409, 'Run the analysis first');
  const brief = await Brief.findOne({ project: project._id, owner: req.userId }) ?? await syncBrief(project);
  res.json({ brief, project: { _id: project._id, name: project.name, status: project.status }, text: briefText(project.name, brief.sections) });
}

export async function update(req: Request, res: Response) {
  const d = body(v.briefUpdate, req.body);
  const brief = await ownedDoc(Brief, req.userId, req.params.id, 'Brief');
  if (d.updatedAt && d.updatedAt !== brief.updatedAt.toISOString()) throw new HttpError(409, 'The brief changed elsewhere. Reload before saving');
  brief.set('sections', d.sections);
  await brief.save();
  const project = await ownedProject(req.userId, String(brief.project));
  const allApproved = d.sections.every((s) => s.status === 'approved');
  await Project.updateOne({ _id: project._id }, { status: allApproved ? 'approved' : 'analyzed' });
  await log(req.userId, project, allApproved ? 'Approved the brief' : 'Saved the brief');
  res.json({ brief, text: briefText(project.name, brief.sections) });
}

export async function regenerate(req: Request, res: Response) {
  const brief = await ownedDoc(Brief, req.userId, req.params.id, 'Brief');
  const project = await ownedProject(req.userId, String(brief.project));
  await createVersion(project, { id: req.userId, name: req.userName }, 'Automatic backup before rebuilding the brief');
  brief.set('sections', buildSections({ project: project.toObject() as never, ...(await loadData(project)) }));
  await brief.save();
  await Project.updateOne({ _id: project._id }, { status: 'analyzed' });
  res.json({ brief, text: briefText(project.name, brief.sections) });
}

export async function exportPdf(req: Request, res: Response) {
  const brief = await ownedDoc(Brief, req.userId, req.params.id, 'Brief');
  const project = await ownedProject(req.userId, String(brief.project));
  const r: any = project.readiness;
  const mode = (project.analysis as any)?.mode;
  await log(req.userId, project, 'Exported PDF report');
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${project.name.replace(/[^\p{L}\p{N} _-]/gu, '').replace(/[^\x20-\x7e]/g, '').trim() || 'project'} brief.pdf"`);
  writePdf(res, project.name, `Readiness ${r?.score ?? '-'}/100 (${r?.label ?? 'not scored'}) · ${mode === 'gemini' ? 'Analysed with Gemini' : 'Rule-based analysis (no AI call)'} · Exported ${new Date().toISOString().slice(0, 10)}`,
    brief.sections.map((s: any) => ({ title: s.title, status: s.status, lines: s.items.map((i: any) => i.text + (i.pending ? ' (pending)' : '')) })));
}

const meta = 'number summary editor createdAt';
export async function listVersions(req: Request, res: Response) {
  const project = await ownedProject(req.userId, req.params.projectId);
  res.json({ versions: await ProjectVersion.find({ project: project._id, owner: req.userId }).sort({ number: -1 }).select(meta).lean() });
}
export async function getVersion(req: Request, res: Response) {
  res.json({ version: await ownedDoc(ProjectVersion, req.userId, req.params.id, 'Version') });
}
export async function saveVersion(req: Request, res: Response) {
  const d = body(v.versionCreate, req.body);
  const project = await ownedProject(req.userId, req.params.projectId);
  if (project.status === 'draft') throw new HttpError(409, 'Run the analysis first');
  const version = await createVersion(project, { id: req.userId, name: req.userName }, d.summary);
  await log(req.userId, project, `Saved version ${version.number}`);
  res.status(201).json({ version: { _id: version._id, number: version.number, summary: version.summary } });
}

const diffList = (a: any[], b: any[], label: (x: any) => string) => {
  const A = new Map(a.map((x) => [String(x._id), x])), B = new Map(b.map((x) => [String(x._id), x]));
  return {
    added: b.filter((x) => !A.has(String(x._id))).map(label),
    removed: a.filter((x) => !B.has(String(x._id))).map(label),
    modified: b.filter((x) => A.has(String(x._id)) && label(A.get(String(x._id))) !== label(x)).map((x) => ({ before: label(A.get(String(x._id))), after: label(x) })),
  };
};
export async function compare(req: Request, res: Response) {
  const [a, b] = await Promise.all([req.query.a, req.query.b].map((id) => ownedDoc(ProjectVersion, req.userId, id, 'Version')));
  if (String(a.project) !== String(b.project)) throw new HttpError(400, 'Versions belong to different projects');
  const items = (s: any) => s.sections.flatMap((sec: any) => sec.items.map((i: any) => ({ _id: `${sec.key}:${i.id}`, text: `${sec.title}: ${i.text}${i.pending ? ' (pending)' : ''}` })));
  res.json({
    from: a.number, to: b.number,
    requirements: diffList(a.snapshot.requirements, b.snapshot.requirements, (r) => `[${r.status} / ${r.priority}] ${r.title}`),
    criteria: diffList(a.snapshot.criteria, b.snapshot.criteria, (c) => `[${c.status}] ${c.text}`),
    brief: diffList(items(a.snapshot), items(b.snapshot), (i) => i.text),
  });
}

export async function restore(req: Request, res: Response) {
  const version = await ownedDoc(ProjectVersion, req.userId, req.params.id, 'Version');
  const project = await ownedProject(req.userId, String(version.project));
  // History is never overwritten: the current state is saved first.
  await createVersion(project, { id: req.userId, name: req.userName }, `Automatic backup before restoring version ${version.number}`);
  const s = version.snapshot;
  const q = { project: project._id, owner: req.userId };
  for (const [model, docs] of [[Requirement, s.requirements], [Risk, s.risks], [ClientQuestion, s.questions], [AcceptanceCriteria, s.criteria]] as [any, any[]][]) {
    await model.deleteMany(q);
    if (docs.length) await model.insertMany(docs);
  }
  project.set({ rawInput: s.rawInput, clarifications: s.clarifications, type: s.type, graph: s.graph, estimate: s.estimate, analysis: s.analysis, tasks: s.tasks, audit: null, impacts: [], status: 'analyzed' });
  await project.save();
  await Brief.updateOne(q, { sections: s.sections }, { upsert: true });
  await refreshReadiness(project);
  await log(req.userId, project, `Restored version ${version.number}`);
  res.json({ ok: true });
}
