import { verifyEvidence, unsupportedWords, contentWords } from '../ai/evidence.js';

export interface Issue { type: string; severity: 'critical' | 'high' | 'medium' | 'low'; issue: string; explanation: string; suggestion: string; source: 'rule' | 'gemini' }
const OPPOSITES: [RegExp, RegExp, string][] = [
  [/\bno (login|registration|account)|without (login|registration|signing)/i, /\b(register|registration|log ?in|sign ?up)\b/i, 'account requirement'],
  [/\b(offline)\b/i, /\b(online only|requires internet)\b/i, 'connectivity'],
  [/\b(free|no payment)\b/i, /\b(payment|razorpay|stripe|checkout|subscription)\b/i, 'payment'],
  [/\bstatic\b/i, /\b(database|login|dashboard|cms)\b/i, 'static versus dynamic site'],
];
export function auditByRules(source: string, reqs: any[], criteria: any[], graph: any): Issue[] {
  const issues: Issue[] = [];
  const add = (type: string, severity: Issue['severity'], issue: string, explanation: string, suggestion: string) => issues.push({ type, severity, issue, explanation, suggestion, source: 'rule' });
  const confirmed = reqs.filter((r) => r.status === 'confirmed');
  for (const r of confirmed) {
    if (!verifyEvidence(r.evidence, source).verified) add('Missing evidence', 'critical', r.title, 'This is marked confirmed but its quote is not in the client text.', 'Fix the quote or change the status.');
    else {
      const extra = unsupportedWords(r.title, r.evidence);
      if (extra.length > 1) add('Unsupported claim', 'high', r.title, `The wording adds terms not found in its evidence: ${extra.join(', ')}.`, 'Reword the title to match what the client said.');
    }
    if (['feature', 'functional', 'page', 'integration'].includes(r.category)) {
      const own = criteria.filter((c) => String(c.requirement) === String(r._id));
      if (!own.length) add('Incomplete acceptance criteria', 'medium', r.title, 'No acceptance criteria exist.', 'Generate or write testable criteria.');
      else if (!own.some((c) => c.status === 'approved')) add('Incomplete acceptance criteria', 'low', r.title, 'Criteria exist but none are approved.', 'Review and approve them.');
    }
  }
  for (let i = 0; i < reqs.length; i++) for (let j = i + 1; j < reqs.length; j++) {
    const a = new Set(contentWords(reqs[i].title)), b = new Set(contentWords(reqs[j].title));
    const shared = [...a].filter((w) => b.has(w)).length;
    if (a.size > 1 && reqs[i].status === reqs[j].status && shared / new Set([...a, ...b]).size >= 0.8) add('Duplicate requirement', 'low', reqs[i].title, `Looks like a duplicate of "${reqs[j].title}".`, 'Merge or delete one.');
  }
  const all = `${source}\n${reqs.filter((r) => r.status !== 'missing').map((r) => r.title).join('\n')}`;
  for (const [a, b, topic] of OPPOSITES) {
    const without = all.replace(new RegExp(a.source, 'gi'), '');
    if (a.test(all) && b.test(without)) add('Contradictory requirements', 'high', `Possible conflict about ${topic}`, 'The text contains statements that may not both be true.', 'Ask the client which one applies.');
  }
  for (const r of reqs.filter((x) => x.status === 'unclear')) add('Unresolved ambiguity', 'medium', r.title, r.reason || 'The requirement is vague.', 'Get an example or a measurable target.');
  const nodes: any[] = graph?.nodes ?? [], edges: any[] = graph?.edges ?? [];
  const linked = new Set(edges.flatMap((e) => [e.source, e.target]));
  if (nodes.length > 1) for (const n of nodes.filter((x) => !linked.has(x.id))) add('Missing dependency', 'low', n.label, 'This item is not connected to any other in the dependency graph.', 'Connect it or confirm it is independent.');
  const next = new Map<string, string[]>();
  for (const e of edges) next.set(e.source, [...(next.get(e.source) ?? []), e.target]);
  const state = new Map<string, number>();
  const cyclic = (id: string): boolean => { if (state.get(id) === 1) return true; if (state.get(id) === 2) return false; state.set(id, 1); const c = (next.get(id) ?? []).some(cyclic); state.set(id, 2); return c; };
  if (nodes.some((n) => cyclic(n.id))) add('Contradictory requirements', 'high', 'Circular dependency', 'The dependency graph loops back on itself, so no build order works.', 'Remove one of the connections.');
  return issues;
}
