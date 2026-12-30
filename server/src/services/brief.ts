/** The brief is assembled by code from verified data, so it cannot introduce unsupported claims. */
export const SECTION_TITLES: [string, string][] = [
  ['overview', 'Project Overview'], ['objectives', 'Business Objectives'], ['confirmed', 'Confirmed Requirements'], ['unclear', 'Unclear Requirements'],
  ['missing', 'Missing Requirements'], ['functional', 'Functional Requirements'], ['nonfunctional', 'Non-Functional Requirements'], ['deliverables', 'Deliverables'],
  ['client', 'Client Responsibilities'], ['developer', 'Developer Responsibilities'], ['timeline', 'Timeline'], ['risks', 'Risks'],
  ['dependencies', 'Dependencies'], ['criteria', 'Acceptance Criteria'], ['questions', 'Pending Client Questions'],
];
interface Data {
  project: { name: string; type: string; rawInput: string; graph?: any; estimate?: any };
  requirements: any[]; risks: any[]; questions: any[]; criteria: any[];
}
export function buildSections({ project, requirements, risks, questions, criteria }: Data) {
  const by = (f: (r: any) => boolean) => requirements.filter(f);
  const confirmed = by((r) => r.status === 'confirmed');
  const titles = (l: any[]) => l.map((r) => r.title as string);
  const tbc = (l: string[]) => l.length ? l : ['To Be Confirmed'];
  const node = new Map((project.graph?.nodes ?? []).map((n: any) => [n.id, n.label]));
  const content: Record<string, string[]> = {
    overview: [`${project.name} (${project.type} project)`, `Original request: "${project.rawInput}"`],
    objectives: tbc(titles(confirmed.filter((r) => r.category === 'objective'))),
    confirmed: tbc(confirmed.map((r) => `${r.title} (evidence: "${r.evidence}")`)),
    unclear: by((r) => r.status === 'unclear').map((r) => `${r.title}: ${r.reason}`),
    missing: titles(by((r) => r.status === 'missing')),
    functional: tbc(titles(confirmed.filter((r) => ['functional', 'feature', 'page', 'integration'].includes(r.category)))),
    nonfunctional: tbc(titles(confirmed.filter((r) => r.category === 'non-functional'))),
    deliverables: tbc(titles(confirmed.filter((r) => r.category === 'deliverable'))),
    client: tbc(titles(confirmed.filter((r) => r.responsible === 'client'))),
    developer: tbc(titles(confirmed.filter((r) => r.responsible === 'developer'))),
    timeline: [...tbc(titles(confirmed.filter((r) => r.category === 'deadline'))), ...(project.estimate?.phases ?? []).map((p: any) => `Suggested phase (not agreed): ${p.name}, about ${p.effortDays} day(s)`)],
    risks: risks.filter((r) => !r.resolved).map((r) => `[${r.severity}] ${r.title}: ${r.reason}`),
    dependencies: (project.graph?.edges ?? []).map((e: any) => `${node.get(e.target)} depends on ${node.get(e.source)} (suggested, ${e.category})`),
    criteria: criteria.map((c) => {
      const title = String(requirements.find((r) => String(r._id) === String(c.requirement))?.title ?? '');
      return `${title.length > 60 ? `${title.slice(0, 57)}...` : title}: ${c.text}${c.status === 'approved' ? '' : ` [${c.status}]`}`;
    }),
    questions: questions.filter((q) => !q.answer).map((q) => `[${q.priority}] ${q.question}`),
  };
  return SECTION_TITLES.map(([key, title]) => ({ key, title, status: 'draft' as const, edited: false, items: content[key].map((text, i) => ({ id: `${key}-${i}`, text, pending: text === 'To Be Confirmed' })) }));
}
export const briefText = (name: string, sections: any[]) =>
  [`# ${name}`, ...sections.map((s) => `\n## ${s.title}${s.status === 'draft' ? '' : ` [${s.status}]`}\n${s.items.length ? s.items.map((i: any) => `- ${i.text}${i.pending ? ' (pending)' : ''}`).join('\n') : '- None'}`)].join('\n');
