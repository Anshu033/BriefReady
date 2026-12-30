/** Initial dependency graph from confirmed and unclear requirements, using simple ordering rules (suggestions). */
const LAYERS: [RegExp, number, string][] = [
  [/regist|log ?in|sign|auth|account/i, 0, 'functional'], [/role|permission|admin|user management/i, 1, 'functional'],
  [/database|data ?set|catalog|product|inventory/i, 1, 'data'], [/dashboard|home|listing|browse/i, 2, 'functional'],
  [/profile/i, 3, 'functional'], [/setting/i, 4, 'functional'], [/cart/i, 2, 'functional'], [/pay|checkout|order|billing|razorpay|stripe/i, 3, 'external'],
  [/report|analytics|notification|email/i, 3, 'functional'],
];
export function buildGraph(requirements: any[]) {
  const usable = requirements.filter((r) => r.status !== 'missing' && ['feature', 'functional', 'page', 'integration'].includes(r.category)).slice(0, 30);
  const placed = usable.map((r) => {
    const rule = LAYERS.find(([re]) => re.test(r.title));
    return { r, layer: rule?.[1] ?? (r.category === 'integration' ? 3 : 2), edge: r.category === 'integration' ? 'external' : rule?.[2] ?? 'functional' };
  }).sort((a, b) => a.layer - b.layer);
  const counts: Record<number, number> = {};
  const layers = [...new Set(placed.map((p) => p.layer))];
  const nodes = placed.map((p) => {
    const row = layers.indexOf(p.layer), col = (counts[row] = (counts[row] ?? -1) + 1);
    return { id: String(p.r._id), requirementId: String(p.r._id), label: p.r.title.slice(0, 80), kind: p.r.category, blocked: p.r.status === 'unclear', x: col * 260, y: row * 140 };
  });
  const edges = placed.flatMap((p, i) => {
    const row = layers.indexOf(p.layer);
    if (row === 0) return [];
    const parents = placed.map((q, j) => ({ q, j })).filter(({ q }) => layers.indexOf(q.layer) === row - 1);
    const parent = parents[i % parents.length];
    return [{ id: `e${parent.j}-${i}`, source: nodes[parent.j].id, target: nodes[i].id, category: p.edge }];
  });
  return { nodes, edges };
}
