/** Transparent readiness score: fixed weights, every category explains itself. No AI involved. */
export interface ReqLike { _id?: unknown; title: string; category: string; status: string; responsible?: string }
export interface CritLike { requirement: unknown; status: string }

export const readinessLabel = (score: number) => score >= 80 ? 'Execution Ready' : score >= 60 ? 'Almost Ready' : score >= 40 ? 'Needs Clarification' : 'Not Ready';

export function computeReadiness(reqs: ReqLike[], criteria: CritLike[]) {
  const confirmed = reqs.filter((r) => r.status === 'confirmed');
  const unclear = reqs.filter((r) => r.status === 'unclear');
  const missing = reqs.filter((r) => r.status === 'missing');
  const of = (...c: string[]) => confirmed.filter((r) => c.includes(r.category));
  const features = of('feature', 'functional', 'page');
  const approved = new Set(criteria.filter((c) => c.status === 'approved').map((c) => String(c.requirement)));
  const covered = features.concat(of('integration', 'non-functional'));
  const isOpen = (cat: string) => unclear.some((r) => r.category === cat);

  const rows: [string, string, number, number, string, string][] = [
    ['clarity', 'Requirement clarity', 20, confirmed.length ? confirmed.length / (confirmed.length + unclear.length) : 0, `${confirmed.length} confirmed, ${unclear.length} unclear`, 'Resolve the unclear items with the client.'],
    ['features', 'Feature completeness', 20, Math.min(features.length / 5, 1) * (1 - Math.min(missing.filter((r) => ['feature', 'functional', 'page'].includes(r.category)).length * 0.25, 0.75)), `${features.length} confirmed features or pages (full marks at 5, reduced for missing ones)`, 'List the pages and features the client needs.'],
    ['deadline', 'Deadline availability', 15, of('deadline').length ? 1 : isOpen('deadline') ? 0.2 : 0, of('deadline').length ? 'A deadline is stated' : isOpen('deadline') ? 'Only vague timing is given' : 'No deadline', 'Agree a launch date.'],
    ['deliverables', 'Deliverable definition', 15, Math.min(of('deliverable').length, 2) / 2, `${of('deliverable').length} confirmed deliverable statement(s)`, 'Write down what will be handed over.'],
    ['responsibility', 'Responsibility assignment', 10, Math.max(of('responsibility').length ? 0.7 : 0, confirmed.length ? confirmed.filter((r) => r.responsible && r.responsible !== 'unassigned').length / confirmed.length : 0), 'Based on stated duties and assigned owners', 'Assign client or developer to each confirmed requirement.'],
    ['acceptance', 'Acceptance criteria', 10, covered.length ? covered.filter((r) => approved.has(String(r._id))).length / covered.length : 0, `${covered.filter((r) => approved.has(String(r._id))).length} of ${covered.length} requirements have approved criteria`, 'Review and approve acceptance criteria.'],
    ['technical', 'Technical clarity', 10, Math.min(of('integration', 'non-functional').length / 2, 1), `${of('integration', 'non-functional').length} confirmed technical requirement(s)`, 'State platforms, integrations and performance or security targets.'],
  ];
  const categories = rows.map(([key, label, weight, ratio, note, action]) => ({ key, label, weight, points: Math.round(weight * ratio * 10) / 10, percent: Math.round(ratio * 100), note, action }));
  const score = Math.round(categories.reduce((a, c) => a + c.points, 0));
  return {
    score, label: readinessLabel(score), categories,
    missing: missing.map((r) => r.title),
    actions: categories.filter((c) => c.percent < 80).sort((a, b) => (b.weight - b.points) - (a.weight - a.points)).map((c) => c.action),
    counts: { confirmed: confirmed.length, unclear: unclear.length, missing: missing.length },
  };
}
