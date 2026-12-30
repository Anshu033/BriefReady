import { Project, Requirement, Risk, ClientQuestion, AcceptanceCriteria, Brief, ProjectVersion, ActivityLog, type ProjectDoc } from '../models/index.js';
import { notFound, HttpError } from '../utils/http.js';
import { computeReadiness } from './readiness.js';
import { buildSections } from './brief.js';
import { objectId } from '../validators/index.js';

/** Every project lookup is scoped to the signed-in owner. Other users get the same 404 as a missing id. */
export async function ownedProject(userId: string, projectId: unknown): Promise<ProjectDoc> {
  if (!objectId.safeParse(projectId).success) throw notFound('Project');
  const project = await Project.findOne({ _id: projectId as string, owner: userId });
  if (!project) throw notFound('Project');
  return project as unknown as ProjectDoc;
}
export async function ownedDoc(model: any, userId: string, id: unknown, what: string): Promise<any> {
  if (!objectId.safeParse(id).success) throw notFound(what);
  const doc = await model.findOne({ _id: id, owner: userId });
  if (!doc) throw notFound(what);
  return doc;
}
export const log = (owner: string, project: { _id: unknown; name: string } | null, action: string) =>
  ActivityLog.create({ owner, project: project?._id as never, projectName: project?.name ?? '', action });

export const evidenceSource = (p: ProjectDoc) => [p.rawInput, ...p.clarifications.map((c) => c.answer)].join('\n');

export async function loadData(project: ProjectDoc) {
  const q = { project: project._id, owner: project.owner };
  const [requirements, risks, questions, criteria] = await Promise.all([
    Requirement.find(q).sort({ createdAt: 1, _id: 1 }).lean(), Risk.find(q).sort({ _id: 1 }).lean(),
    ClientQuestion.find(q).sort({ _id: 1 }).lean(), AcceptanceCriteria.find(q).sort({ _id: 1 }).lean(),
  ]);
  return { requirements, risks, questions, criteria };
}

type Data = Awaited<ReturnType<typeof loadData>>;

export async function refreshReadiness(project: ProjectDoc, data?: Data) {
  if (project.status === 'draft') return null;
  const { requirements, criteria } = data ?? await loadData(project);
  const readiness = computeReadiness(requirements, criteria);
  await Project.updateOne({ _id: project._id }, { readiness });
  return readiness;
}

/** Brings untouched brief sections up to date with the data. Hand-edited or approved sections are left alone. */
export async function syncBrief(project: ProjectDoc, loaded?: Data) {
  const data = loaded ?? await loadData(project);
  const fresh = buildSections({ project: project.toObject() as never, ...data });
  const existing = await Brief.findOne({ project: project._id });
  if (!existing) return Brief.create({ owner: project.owner, project: project._id, sections: fresh });
  const old = new Map(existing.sections.map((s) => [s.key, s]));
  existing.set('sections', fresh.map((s) => { const o = old.get(s.key); return o && (o.edited || o.status !== 'draft') ? o : s; }));
  return existing.save();
}

export async function snapshot(project: ProjectDoc) {
  const data = await loadData(project);
  const brief = await Brief.findOne({ project: project._id }).lean();
  const p = project.toObject() as any;
  return JSON.parse(JSON.stringify({ rawInput: p.rawInput, clarifications: p.clarifications, type: p.type, graph: p.graph, estimate: p.estimate, analysis: p.analysis, tasks: p.tasks, sections: brief?.sections ?? [], ...data }));
}

export async function createVersion(project: ProjectDoc, editor: { id: string; name: string }, summary: string) {
  const snap = await snapshot(project);
  for (let attempt = 0; attempt < 5; attempt++) {
    const prev = await ProjectVersion.findOne({ project: project._id }).sort({ number: -1 }).select('number').lean();
    try {
      return await ProjectVersion.create({ owner: project.owner, project: project._id, number: (prev?.number ?? 0) + 1, summary, editor, snapshot: snap });
    } catch (e: any) { if (e.code !== 11000) throw e; }
  }
  throw new HttpError(409, 'Another version was being saved. Please retry');
}

export async function deleteProjectData(filter: { project: unknown } | { owner: unknown }) {
  await Promise.all([Requirement, Risk, ClientQuestion, AcceptanceCriteria, Brief, ProjectVersion, ActivityLog].map((m: any) => m.deleteMany(filter)));
}
