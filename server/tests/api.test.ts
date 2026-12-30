import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { start } from './helpers.js';

let api: Awaited<ReturnType<typeof start>>['api'], stop: () => Promise<void>;
let alice = '', bob = '', projectId = '';
before(async () => ({ api, stop } = await start('briefready_test_demo')));
after(() => stop());

const get = async () => (await api('GET', `/projects/${projectId}`, undefined, alice)).body;

test('health reports database and demo mode', async () => {
  const r = await api('GET', '/health');
  assert.equal(r.status, 200);
  assert.deepEqual([r.body.database, r.body.aiMode], ['connected', 'demo']);
});

test('registration, duplicate rejection, login and protected routes', async () => {
  const ok = await api('POST', '/auth/register', { name: 'Alice', email: 'alice@example.com', password: 'Passw0rdAlice' });
  assert.equal(ok.status, 201);
  alice = ok.body.token;
  assert.equal(ok.body.user.passwordHash, undefined);
  assert.equal((await api('POST', '/auth/register', { name: 'Al', email: 'ALICE@example.com', password: 'Passw0rdAlice' })).status, 409);
  assert.equal((await api('POST', '/auth/register', { name: 'X', email: 'bad', password: 'short' })).status, 400);
  assert.equal((await api('POST', '/auth/login', { email: 'alice@example.com', password: 'wrong-password1' })).status, 401);
  assert.equal((await api('POST', '/auth/login', { email: { $ne: null }, password: 'x' })).status, 400);
  assert.equal((await api('POST', '/auth/login', { email: 'alice@example.com', password: 'Passw0rdAlice' })).status, 200);
  assert.equal((await api('GET', '/projects')).status, 401);
  assert.equal((await api('GET', '/auth/me', undefined, 'junk')).status, 401);
  bob = (await api('POST', '/auth/register', { name: 'Bob', email: 'bob@example.com', password: 'Passw0rdBob1' })).body.token;
});

test('demo analysis classifies the headline example', async () => {
  const created = await api('POST', '/projects', { name: 'Headline', type: 'website', rawInput: 'Build a modern website quickly.' }, alice);
  assert.equal(created.status, 201);
  projectId = created.body.project._id;
  assert.equal((await api('GET', `/briefs/${projectId}`, undefined, alice)).status, 409);
  const run = await api('POST', '/analysis', { projectId }, alice);
  assert.equal(run.status, 200, JSON.stringify(run.body));
  assert.equal(run.body.meta.mode, 'demo');
  assert.equal(run.body.meta.model, null);
  const { requirements, questions, project } = await get();
  const titles = (s: string) => requirements.filter((r: any) => r.status === s).map((r: any) => r.title);
  assert.deepEqual(titles('confirmed'), ['Website development']);
  assert.deepEqual(titles('unclear').sort(), ['Clarify "modern"', 'Clarify "quickly"']);
  for (const t of ['List of pages', 'Core site features', 'Content and branding assets', 'Delivery deadline']) assert.ok(titles('missing').includes(t), t);
  assert.ok(questions.some((q: any) => q.question === 'What is the expected launch date?' && q.why));
  assert.equal(project.readiness.label, 'Not Ready');
});

test('evidence rule is enforced on manual edits', async () => {
  const bad = await api('POST', `/projects/${projectId}/requirements`, { title: 'Online payments', category: 'feature', status: 'confirmed', evidence: 'accept online payments' }, alice);
  assert.equal(bad.status, 422);
  const partial = await api('POST', `/projects/${projectId}/requirements`, { title: 'Web', category: 'feature', status: 'confirmed', evidence: 'websit' }, alice);
  assert.equal(partial.status, 422, 'a fragment inside a word is not evidence');
  const missing = await api('POST', `/projects/${projectId}/requirements`, { title: 'Online payments', category: 'feature', status: 'missing' }, alice);
  assert.equal(missing.status, 201);
  assert.equal((await api('PUT', `/requirements/${missing.body.requirement._id}`, { status: 'confirmed' }, alice)).status, 422);
  assert.equal((await api('PUT', `/requirements/${missing.body.requirement._id}`, { priority: 'could' }, alice)).status, 200);
});

test('client answers become evidence and readiness moves', async () => {
  const start = await get();
  const q = start.questions.find((x: any) => x.question === 'What is the expected launch date?');
  assert.equal((await api('PUT', `/questions/${q._id}`, { answer: 'Launch by 15 March 2027' }, alice)).status, 200);
  const added = await api('POST', `/projects/${projectId}/requirements`, { title: 'Launch by 15 March 2027', category: 'deadline', status: 'confirmed', evidence: 'Launch by 15 March 2027' }, alice);
  assert.equal(added.status, 201);
  const now = await get();
  assert.ok(now.project.readiness.score > start.project.readiness.score);
});

test('criteria are suggestions until approved', async () => {
  await api('PUT', `/projects/${projectId}`, { rawInput: 'Users should be able to register. Add advanced user management.' }, alice);
  const run = await api('POST', '/analysis', { projectId }, alice);
  assert.equal(run.status, 200);
  const { criteria, risks, requirements } = await get();
  assert.ok(criteria.length >= 5);
  assert.ok(criteria.every((c: any) => c.status === 'suggested'));
  const creep = risks.find((r: any) => r.title === 'Scope creep: User management');
  assert.ok(creep.creepScore >= 65 && creep.signals.length >= 2);
  assert.equal((await api('PUT', `/criteria/${criteria[0]._id}`, { status: 'approved' }, alice)).body.criterion.status, 'approved');
  const edited = await api('PUT', `/criteria/${criteria[0]._id}`, { text: 'Changed wording' }, alice);
  assert.equal(edited.body.criterion.status, 'suggested');
  assert.ok(requirements.some((r: any) => r.title === 'Launch by 15 March 2027'), 'manual requirement survives re-analysis');
});

test('brief editing, PDF export and section approval', async () => {
  const { brief, text } = (await api('GET', `/briefs/${projectId}`, undefined, alice)).body;
  assert.equal(brief.sections.length, 15);
  assert.ok(text.includes('## Pending Client Questions'));
  brief.sections[0].items.push({ id: 'n1', text: 'Budget ₹50,000 pending approval', pending: true });
  brief.sections[0].edited = true;
  const saved = await api('PUT', `/briefs/${brief._id}`, { sections: brief.sections, updatedAt: brief.updatedAt }, alice);
  assert.equal(saved.status, 200, JSON.stringify(saved.body));
  assert.equal((await api('PUT', `/briefs/${brief._id}`, { sections: brief.sections, updatedAt: brief.updatedAt }, alice)).status, 409);
  const pdf = await api('POST', `/briefs/${brief._id}/export`, {}, alice);
  assert.equal(pdf.type, 'application/pdf');
  assert.equal(pdf.body.subarray(0, 4).toString(), '%PDF');
  assert.ok(pdf.body.length > 5000);
});

test('versions: save, change, compare, restore without overwriting', async () => {
  const v1 = (await api('POST', `/versions/${projectId}`, { summary: 'First baseline' }, alice)).body.version;
  const { requirements } = await get();
  const target = requirements.find((r: any) => r.status === 'confirmed');
  const impact = await api('POST', '/analysis/change-impact', { projectId, requirementId: target._id, newText: 'Users can register using email and Google' }, alice);
  assert.equal(impact.body.impact.mode, 'demo');
  assert.ok(impact.body.impact.areas.find((a: any) => a.area === 'Authentication').affected);
  assert.equal((await api('POST', '/analysis/change-impact/apply', { projectId, requirementId: target._id, newText: 'Users can register using email and Google' }, alice)).status, 200);
  const v3 = (await api('POST', `/versions/${projectId}`, { summary: 'Added Google sign-in' }, alice)).body.version;
  const list = (await api('GET', `/versions/${projectId}`, undefined, alice)).body.versions;
  const a = list.find((v: any) => v.number === v1.number), b = list.find((v: any) => v.number === v3.number);
  const diff = (await api('GET', `/versions/compare?a=${a._id}&b=${b._id}`, undefined, alice)).body;
  assert.ok(diff.requirements.modified.some((m: any) => m.after.includes('Google')));
  const count = list.length;
  assert.equal((await api('POST', `/versions/${a._id}/restore`, {}, alice)).status, 200);
  assert.ok(!(await get()).requirements.some((r: any) => r.title.includes('Google')));
  assert.equal((await api('GET', `/versions/${projectId}`, undefined, alice)).body.versions.length, count + 1);
});

test('audit, graph, tasks, other analysis endpoints, search and dashboard', async () => {
  const audit = (await api('POST', '/analysis/quality-audit', { projectId }, alice)).body.audit;
  assert.ok(audit.issues.some((i: any) => i.type === 'Incomplete acceptance criteria'));
  assert.equal((await api('POST', `/projects/${projectId}/graph`, {}, alice)).status, 200);
  assert.equal((await api('PUT', `/projects/${projectId}`, { graph: { nodes: [], edges: [{ id: 'x', source: 'a', target: 'b' }] } }, alice)).status, 400);
  assert.equal((await api('PUT', `/projects/${projectId}`, { tasks: [{ title: 'Collect logo', assignee: 'Asha' }] }, alice)).body.project.tasks.length, 1);
  for (const e of ['risks', 'questions', 'readiness', 'requirements']) assert.equal((await api('POST', `/analysis/${e}`, { projectId }, alice)).status, 200, e);
  assert.ok((await api('POST', '/analysis/requirements', { text: 'Build an app with login', type: 'mobile' }, alice)).body.requirements.length > 0);
  assert.equal((await api('GET', '/projects?q=register', undefined, alice)).body.projects.length, 1);
  assert.equal((await api('GET', '/projects?q=(.*', undefined, alice)).status, 200);
  const d = (await api('GET', '/dashboard', undefined, alice)).body;
  assert.deepEqual([d.totalProjects, d.completedAnalyses], [1, 1]);
  assert.ok(d.activity.length && d.requirementDistribution.length);
  assert.equal((await api('GET', '/templates', undefined, alice)).body.templates.length, 6);
});

test('another user cannot read or change any private data', async () => {
  const data = await get();
  const brief = (await api('GET', `/briefs/${projectId}`, undefined, alice)).body.brief;
  const version = (await api('GET', `/versions/${projectId}`, undefined, alice)).body.versions[0];
  const calls: [string, string, unknown?][] = [
    ['GET', `/projects/${projectId}`], ['PUT', `/projects/${projectId}`, { name: 'stolen' }], ['DELETE', `/projects/${projectId}`],
    ['POST', '/analysis', { projectId }], ['POST', '/analysis/risks', { projectId }], ['POST', '/analysis/quality-audit', { projectId }],
    ['PUT', `/requirements/${data.requirements[0]._id}`, { title: 'stolen' }], ['DELETE', `/requirements/${data.requirements[0]._id}`],
    ['PUT', `/criteria/${data.criteria[0]._id}`, { status: 'approved' }], ['PUT', `/questions/${data.questions[0]._id}`, { answer: 'x' }],
    ['PUT', `/risks/${data.risks[0]._id}`, { resolved: true }], ['GET', `/briefs/${projectId}`], ['PUT', `/briefs/${brief._id}`, { sections: brief.sections }],
    ['POST', `/briefs/${brief._id}/export`], ['GET', `/versions/${projectId}`], ['GET', `/versions/detail/${version._id}`], ['POST', `/versions/${version._id}/restore`],
  ];
  for (const [m, url, b] of calls) assert.equal((await api(m, url, b, bob)).status, 404, `${m} ${url}`);
  assert.equal((await api('GET', '/projects', undefined, bob)).body.projects.length, 0);
});

test('logout revokes the token; deleting a project and account cleans up', async () => {
  assert.equal((await api('DELETE', `/projects/${projectId}`, undefined, alice)).status, 200);
  assert.equal((await api('POST', '/auth/logout', {}, alice)).status, 200);
  assert.equal((await api('GET', '/auth/me', undefined, alice)).status, 401);
  assert.equal((await api('DELETE', '/auth/me', { password: 'Passw0rdBob1' }, bob)).status, 200);
});
