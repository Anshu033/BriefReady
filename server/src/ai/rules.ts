/** Deterministic rule-based analyzer. Powers DEMO MODE (no AI call) and is the labelled fallback if Gemini fails. */
import type { Category, ProjectType, Severity } from '../utils/constants.js';
import type { Impact, Planning, RequirementDraft } from './schemas.js';
import { checklistFor } from './templates.js';
import { sentences } from './evidence.js';

export const VAGUE: Record<string, string> = {
  modern: 'No design reference or style is given, so people will picture different things.',
  fast: 'No load time or response time target is stated.',
  'user-friendly': 'Ease of use needs a target user and a testable measure.',
  secure: 'Which data, threats and standards must be covered is not stated.',
  scalable: 'No expected number of users or data volume is given.',
  professional: 'This is a matter of taste until a reference or style guide is shared.',
  quickly: 'This is not a date. A launch date or duration is needed.',
  soon: 'This is not a date. A launch date or duration is needed.',
  asap: 'This is not a date. A launch date or duration is needed.',
  affordable: 'No budget figure or range is given.',
  simple: 'Simple in appearance, in features or in effort is not specified.',
  advanced: 'The capabilities that make it "advanced" are not listed.',
  attractive: 'This is a matter of taste until a reference is shared.',
  good: 'No measurable threshold is given.',
  seamless: 'No measurable behaviour is described.',
  robust: 'Expected failure handling and reliability are not stated.',
};
const vagueIn = (s: string) => Object.keys(VAGUE).filter((t) => new RegExp(`(?<![\\w-])${t}(?![\\w-])`, 'i').test(s));

const KINDS: [RegExp, Category][] = [
  [/\b(budget|[$€£₹]\s?\d|rs\.? ?\d|inr|lakh)/i, 'budget'],
  [/\b(deadline|launch (date|within|by|in)|by \d|within \d+ (day|week|month)|in \d+ (day|week|month)s?|by (january|february|march|april|may|june|july|august|september|october|november|december))/i, 'deadline'],
  [/\b(we will (provide|supply)|client will|developer will|we'll provide|our team will)\b/i, 'responsibility'],
  [/\b(deliver(able)?s?|hand ?over|source code|documentation)\b/i, 'deliverable'],
  [/\b(razorpay|stripe|paypal|upi|google|whatsapp|facebook|integrat\w+|third[- ]party)\b/i, 'integration'],
  [/\b(secure|fast|scalable|responsive|performance|uptime|encrypt\w*|jwt|accuracy|android|ios)\b/i, 'non-functional'],
  [/\b(pages?|home ?page|screens?)\b/i, 'page'],
  [/\b(register|log ?in|sign ?(up|in)|users? (can|should|must|will)|customers? (can|should)|visitors? (can|should)|should be able|admin|dashboard|cart|form|search|notification|booking|crud|endpoints?|billing|catalogue|catalog|management|report|chat|classif\w+|predict\w+|recommend\w+)\b/i, 'functional'],
  [/\b(website|app|application|platform|store|portal|system|api|model|chatbot)\b/i, 'objective'],
];
const shorten = (s: string) => { const t = s.replace(/[.!?]+$/, ''); return t.length > 140 ? `${t.slice(0, 137)}...` : t; };

export function extractByRules(source: string, type: ProjectType): RequirementDraft[] {
  const out: RequirementDraft[] = [];
  const all = sentences(source);
  for (const sentence of all) {
    const terms = vagueIn(sentence);
    const category = KINDS.find(([re]) => re.test(sentence))?.[1] ?? 'feature';
    const site = sentence.match(/\b(build|create|need|want|develop|design|make)\b.*?\b(website|web ?app|app|application|platform|online store|store|portal|system|api|model|chatbot)\b/i);
    if (site) {
      const what = site[2].toLowerCase();
      out.push({ title: `${what[0].toUpperCase()}${what.slice(1)} development`, description: '', category: 'objective', status: 'confirmed', evidence: site[0], reason: '', confidence: 0.9, priority: 'must', responsible: 'developer' });
    }
    for (const term of terms) out.push({ title: `Clarify "${term}"`, description: shorten(sentence), category: term === 'quickly' || term === 'soon' || term === 'asap' ? 'deadline' : term === 'affordable' ? 'budget' : 'non-functional', status: 'unclear', evidence: sentence.match(new RegExp(`(?<![\\w-])${term}(?![\\w-])`, 'i'))![0], reason: VAGUE[term], confidence: 0.9, priority: 'should', responsible: 'client' });
    // A sentence that is only "Build a <vague> X <vague>" adds nothing beyond the objective above.
    const restatesObjective = site && category !== 'deadline' && !/\b(with|where|that|which|and|for)\b/i.test(sentence);
    if (!restatesObjective) {
      out.push({ title: shorten(sentence), description: '', category, status: 'confirmed', evidence: sentence.replace(/[.!?]+$/, ''), reason: '', confidence: terms.length ? 0.65 : 0.8, priority: /\b(must|need|required)\b/i.test(sentence) ? 'must' : /\b(later|nice to have|optional|maybe)\b/i.test(sentence) ? 'could' : 'should', responsible: category === 'responsibility' && /\b(we|client)\b/i.test(sentence) ? 'client' : 'unassigned' });
    }
  }
  return out;
}

export function missingByRules(source: string, type: ProjectType, have: RequirementDraft[]): RequirementDraft[] {
  return checklistFor(type)
    .filter((c) => !c.pattern.test(source) && !have.some((h) => h.status === 'confirmed' && h.category === c.category && ['deadline', 'budget', 'deliverable'].includes(c.category)))
    .map((c) => ({ title: c.title, description: '', category: c.category, status: 'missing' as const, evidence: '', reason: c.why, confidence: 1, priority: c.priority === 'critical' ? 'must' as const : 'should' as const, responsible: 'client' as const }));
}

/** Explainable scope-creep scan: every point added to the score is listed as a signal. */
const CREEP: { re: RegExp; topic: string; gaps: string; ask: string }[] = [
  { re: /user management|accounts?\b|admin(istration)?|roles?/i, topic: 'User management', gaps: 'user roles, permissions, authentication method and admin controls', ask: 'List each role, what it may do, how users sign in and what admins control.' },
  { re: /dashboard|report|analytics/i, topic: 'Dashboard and reporting', gaps: 'metrics, filters, export needs and refresh frequency', ask: 'Which metrics and reports are needed in the first release?' },
  { re: /payment|billing|subscription|checkout/i, topic: 'Payments', gaps: 'gateway, currencies, refunds, taxes and invoices', ask: 'Name the gateway and say whether refunds, taxes and invoices are in scope.' },
  { re: /integrat|third[- ]party|\bapi\b|sync/i, topic: 'Integrations', gaps: 'which systems, direction of data flow and who holds credentials', ask: 'List every external system and who provides access.' },
  { re: /chat|notification|messag/i, topic: 'Messaging', gaps: 'channels, triggers, delivery provider and history', ask: 'Which events send messages, over which channels?' },
  { re: /\bai\b|recommend|predict|classif|chatbot/i, topic: 'AI capability', gaps: 'data, quality target and behaviour when the model is wrong', ask: 'What data exists and what quality level is acceptable?' },
];
const OPEN_ENDED = /\b(etc\.?|and more|and so on|such as|advanced|all (kinds|types)|any|various|flexible|complete|full)\b/i;

export function scopeCreepScan(source: string) {
  return sentences(source).flatMap((s) => CREEP.filter((c) => c.re.test(s)).map((c) => ({ c, s })))
    .filter((x, i, arr) => arr.findIndex((y) => y.c.topic === x.c.topic) === i)
    .map(({ c, s }) => {
      const signals = [`+40 open-ended area: ${c.topic.toLowerCase()} usually hides ${c.gaps}`];
      let score = 40;
      const add = (n: number, why: string) => { score += n; signals.push(`+${n} ${why}`); };
      const vague = vagueIn(s);
      if (vague.length) add(20, `vague wording: ${vague.join(', ')}`);
      if (OPEN_ENDED.test(s)) add(15, 'open-ended phrase such as "advanced" or "etc."');
      if (s.split(/\s+/).length < 9) add(15, 'described in fewer than 9 words');
      if (!/\d/.test(s)) add(5, 'no quantity or limit stated');
      score = Math.min(score, 95);
      const severity: Severity = score >= 80 ? 'critical' : score >= 65 ? 'high' : score >= 50 ? 'medium' : 'low';
      return { type: 'scope' as const, severity, title: `Scope creep: ${c.topic}`, reason: `"${s}" leaves ${c.gaps} undefined.`, impact: 'Extra work may be requested after estimates are agreed, affecting timeline and cost.', clarification: c.ask, creepScore: score, signals };
    });
}

export function planByRules(source: string, type: ProjectType, reqs: RequirementDraft[]): Planning {
  const missing = checklistFor(type).filter((c) => reqs.some((r) => r.status === 'missing' && r.title === c.title));
  const unclear = reqs.filter((r) => r.status === 'unclear');
  const has = (c: Category) => reqs.some((r) => r.status === 'confirmed' && r.category === c);
  const risks: Planning['risks'] = [];
  const risk = (t: Planning['risks'][number]['type'], severity: Severity, title: string, reason: string, impact: string, clarification: string) => risks.push({ type: t, severity, title, reason, impact, clarification });
  if (!has('deadline')) risk('deadline', 'critical', 'No agreed deadline', 'The request states no date or duration.', 'Work cannot be phased, and lateness cannot be judged.', 'Ask for the launch date and any fixed events behind it.');
  if (!has('deliverable')) risk('scope', 'high', 'Deliverables undefined', 'The request does not list what is handed over.', 'The client may expect hosting, content or support that was not planned.', 'Agree a written deliverables list.');
  if (unclear.length) risk('communication', unclear.length > 2 ? 'high' : 'medium', 'Vague wording in the request', `${unclear.length} term(s) can be read in more than one way.`, 'Rework when the result does not match the expectation.', 'Turn each vague term into an example or measurable target.');
  if (reqs.some((r) => r.category === 'integration' && r.status === 'confirmed')) risk('dependency', 'medium', 'External service dependency', 'The work relies on a third-party service.', 'Account approval or API changes can block delivery.', 'Confirm who creates the accounts and by when.');
  if (/\b(secure|scalable|real[- ]?time|ai|model|payment|offline)\b/i.test(source)) risk('technical', 'medium', 'Demanding technical requirement', 'The request mentions a capability that needs specialist design.', 'Effort may be underestimated.', 'State volumes, security needs and performance targets.');
  if (!has('responsibility')) risk('communication', 'medium', 'Responsibilities unassigned', 'No one is named for content, access or approvals.', 'Work stalls while waiting for inputs.', 'Name an owner for each input and approval.');

  const questions: Planning['questions'] = [
    ...missing.map((c) => ({ priority: c.priority, question: c.question, why: c.why })),
    ...unclear.map((r) => { const term = r.title.replace(/^Clarify "|"$/g, ''); return { priority: 'important' as const, question: `What do you mean by "${term}"? Can you give an example or a measurable target?`, why: r.reason }; }),
  ];
  const features = reqs.map((r, i) => ({ r, i })).filter(({ r }) => r.status === 'confirmed' && ['functional', 'feature', 'page', 'integration', 'non-functional'].includes(r.category));
  const criteria = features.map(({ r, i }) => {
    const t = r.title.toLowerCase();
    const items = /regist|sign ?up/.test(t)
      ? ['A user can register with valid information.', 'Registration with an already used email is rejected.', 'Invalid input shows a meaningful error.', 'Passwords are stored only as secure hashes.', 'A successful registration creates a user record.']
      : /log ?in|sign ?in/.test(t)
        ? ['A registered user can sign in with valid credentials.', 'Wrong credentials are rejected without revealing which field was wrong.', 'Signing out ends the session.']
        : /pay|checkout|razorpay|stripe/.test(t)
          ? ['A successful payment is recorded against the correct order.', 'A failed or cancelled payment leaves the order unpaid and shows a message.', 'Payment secrets are never exposed to the browser.']
          : [`Demonstrably satisfies: "${r.title}".`, 'Invalid or empty input is handled with a clear message.', 'Works on current desktop and mobile screen sizes.'];
    return { requirementIndex: i, items };
  });
  const n = features.length + missing.filter((m) => m.priority === 'critical').length;
  const complexity = n > 10 || risks.some((r) => r.type === 'technical') && n > 6 ? 'high' : n > 4 ? 'medium' : 'low';
  const base = 3 + n * 2;
  const phases = [['Discovery and clarification', 0.15], ['Design', 0.2], ['Development', 0.45], ['Testing and release', 0.2]].map(([name, share]) => ({ name: name as string, effortDays: Math.max(1, Math.round(base * (share as number))), tasks: name === 'Development' ? features.slice(0, 8).map((f) => f.r.title.slice(0, 190)) : [] }));
  const roles = ['Full-stack developer', 'UI/UX designer', 'QA tester', ...(type === 'mobile' ? ['Mobile developer'] : []), ...(type === 'ai-ml' ? ['ML engineer'] : [])];
  return { risks, questions, criteria, estimate: { complexity, phases, roles } };
}

export function impactByRules(before: string, after: string): Impact {
  const added = after.split(/\W+/).filter((w) => w.length > 2 && !before.toLowerCase().split(/\W+/).includes(w.toLowerCase()));
  const t = added.join(' ') || after;
  const auth = /google|oauth|login|log in|regist|sign|sso|password|otp|role/i.test(t);
  const ext = /google|facebook|apple|razorpay|stripe|paypal|whatsapp|sms|api|email/i.test(t);
  const data = auth || /store|save|record|profile|history|upload|field|payment/i.test(t);
  const area = (a: Impact['areas'][number]['area'], affected: boolean, yes: string, no = 'No clear signal of impact from the wording.') => ({ area: a, affected, detail: affected ? yes : no });
  return {
    summary: added.length ? `Wording adds: ${added.join(', ')}. The areas below are keyword-based suggestions.` : 'No new terms detected; the change may only reword the requirement.',
    areas: [
      area('Frontend', true, 'Screens, forms and messages for this requirement need review.'),
      area('Backend', true, 'Business rules and validation for this requirement need review.'),
      area('Database', data, 'New or changed fields may be needed, plus migration of existing records.'),
      area('Authentication', auth, 'Sign-in flow, account linking and session handling are affected.'),
      area('APIs', ext || auth, 'New or changed endpoints and third-party API calls are likely.'),
      area('Testing', true, 'Add tests for the new behaviour and re-run regression tests.'),
      area('Dependencies', ext, 'An external provider, credentials and terms of use are now required.'),
      area('Timeline', added.length > 0, 'Re-estimate before committing to the current date.'),
    ],
    newDependencies: /google/i.test(t) ? ['Google Cloud OAuth client and consent screen'] : ext ? ['Third-party provider account and API credentials'] : [],
    risks: added.length ? ['Added scope without a matching change to timeline or budget.', ...(auth ? ['Duplicate accounts if sign-in methods are not linked.'] : [])] : [],
    actions: ['Confirm the change with the client in writing.', 'Update acceptance criteria and estimate.', 'Save a new brief version once approved.'],
  };
}
