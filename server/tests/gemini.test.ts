/** Runs the real Gemini SDK code path against a local stub server. It does NOT call Google. */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { start } from './helpers.js';

let failing = false, hanging = false, extractionCalls = 0;
const seen: any[] = [];
const stub = http.createServer((req, res) => {
  let raw = '';
  req.on('data', (c) => (raw += c));
  req.on('end', () => {
    if (hanging) return; // never answers: the time limit must end it
    if (failing) { res.writeHead(503); return void res.end('{"error":{"code":503,"message":"overloaded"}}'); }
    const body = JSON.parse(raw);
    seen.push(body);
    const prompt: string = body.contents[0].parts[0].text;
    const fn = body.tools?.[0]?.functionDeclarations?.[0]?.name;
    let part: any;
    if (fn) part = { functionCall: { name: fn, args: { summary: 'Adds OAuth.', areas: [{ area: 'Authentication', affected: true, detail: 'OAuth' }], newDependencies: ['Google OAuth'], risks: [], actions: ['Confirm'] } } };
    else if (prompt.startsWith('Extract')) {
      const plan = { risks: [], questions: [{ priority: 'critical', question: 'When do you launch?', why: 'Planning' }], criteria: [{ requirementIndex: 0, items: ['Valid credentials sign in.'] }, { requirementIndex: 1, items: ['Should be dropped.'] }], estimate: { complexity: 'low', phases: [{ name: 'Build', effortDays: 3, tasks: [] }], roles: ['Developer'] } };
      extractionCalls++;
      const base = { description: '', reason: '', confidence: 0.9, priority: 'must', responsible: 'unassigned' };
      // First reply is invalid on purpose so the retry path runs.
      part = { text: extractionCalls === 1 ? '{"requirements": "nope"}' : JSON.stringify({ ...plan, requirements: [
        { ...base, title: 'Customer login', category: 'functional', status: 'confirmed', evidence: 'Customers can log in' },
        { ...base, title: 'Stripe payments', category: 'integration', status: 'confirmed', evidence: 'Customers pay with Stripe' },
      ] }) };
    } else if (prompt.startsWith('Audit')) part = { text: '{"issues":[]}' };
    else part = { text: '{}' };
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ candidates: [{ content: { role: 'model', parts: [part] }, finishReason: 'STOP' }] }));
  });
});

let api: Awaited<ReturnType<typeof start>>['api'], stop: () => Promise<void>, token = '', projectId = '';
before(async () => {
  await new Promise<void>((r) => stub.listen(0, r));
  ({ api, stop } = await start('briefready_test_gemini', { GEMINI_API_KEY: 'stub-key', GEMINI_TIMEOUT_MS: '2000', GEMINI_BASE_URL: `http://127.0.0.1:${(stub.address() as AddressInfo).port}` }));
  token = (await api('POST', '/auth/register', { name: 'Gem', email: 'gem@example.com', password: 'Passw0rdGem1' })).body.token;
  projectId = (await api('POST', '/projects', { name: 'Shop', type: 'ecommerce', rawInput: 'Customers can log in. The site must be secure.' }, token)).body.project._id;
});
after(async () => { stub.closeAllConnections(); stub.close(); await stop(); });

test('retries invalid output and demotes fabricated evidence', async () => {
  const run = await api('POST', '/analysis', { projectId }, token);
  assert.equal(run.status, 200, JSON.stringify(run.body));
  assert.equal(run.body.meta.mode, 'gemini');
  assert.equal(extractionCalls, 2);
  const d = (await api('GET', `/projects/${projectId}`, undefined, token)).body;
  const by = (t: string) => d.requirements.find((r: any) => r.title === t);
  assert.equal(by('Customer login').status, 'confirmed');
  assert.equal(by('Stripe payments').status, 'unclear', 'evidence that is not in the request must not be confirmed');
  assert.ok(by('Clarify "secure"'), 'vague terms the model skipped are still flagged');
  assert.equal(d.criteria.length, 1);
  assert.ok(seen[0].generationConfig.responseJsonSchema);
});

test('change impact uses function calling', async () => {
  const d = (await api('GET', `/projects/${projectId}`, undefined, token)).body;
  const r = await api('POST', '/analysis/change-impact', { projectId, requirementId: d.requirements[0]._id, newText: 'Customers can log in with Google' }, token);
  assert.equal(r.body.impact.mode, 'gemini');
  assert.equal(r.body.impact.summary, 'Adds OAuth.');
});

test('an outage falls back to rules and says so', async () => {
  failing = true;
  await api('PUT', `/projects/${projectId}`, { rawInput: 'Customers can register and pay online.' }, token);
  const run = await api('POST', '/analysis', { projectId }, token);
  assert.equal(run.status, 200);
  assert.equal(run.body.meta.mode, 'fallback');
  assert.equal(run.body.meta.model, null);
  assert.equal(run.body.meta.warnings.length >= 1, true);
});

test('a hanging model cannot stall the analysis', async () => {
  failing = false; hanging = true;
  await api('PUT', `/projects/${projectId}`, { rawInput: 'Customers can track their orders online.' }, token);
  const started = Date.now();
  const run = await api('POST', '/analysis', { projectId }, token);
  assert.equal(run.status, 200);
  assert.equal(run.body.meta.mode, 'fallback');
  assert.ok(Date.now() - started < 8000, `took ${Date.now() - started} ms`);
});
