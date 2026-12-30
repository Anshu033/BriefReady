import { useCallback, useEffect, useState } from 'react';
import { ReactFlow, Background, Controls, MarkerType, addEdge, useEdgesState, useNodesState, type Connection, type Edge, type Node } from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { useProject } from '../components/Layout';
import { useAction } from '../hooks';
import { useBlocker } from '../hooks/useUnsaved';
import { api } from '../services/api';
import type { GraphEdge, GraphNode } from '../services/types';
import { useTheme } from '../store';
import { Button, Card, Input, PageHead, Select } from '../components/ui';

type N = Node<{ label: string; kind: string; blocked: boolean; requirementId?: string }>;
type E = Edge<{ category: GraphEdge['category'] }>;
const toFlow = (n: GraphNode): N => ({ id: n.id, position: { x: n.x, y: n.y }, data: { label: n.label, kind: n.kind, blocked: n.blocked, requirementId: n.requirementId } });
const toEdge = (e: GraphEdge): E => ({ id: e.id, source: e.source, target: e.target, data: { category: e.category } });
const COLOR = { functional: 'var(--blue)', data: 'var(--violet)', external: 'var(--amber)', client: 'var(--green)' };

export default function Dependencies() {
  const { project, reload } = useProject();
  const theme = useTheme((s) => s.theme);
  const [nodes, setNodes, onNodes] = useNodesState<N>(project.graph.nodes.map(toFlow));
  const [edges, setEdges, onEdges] = useEdgesState<E>(project.graph.edges.map(toEdge));
  const [dirty, setDirty] = useState(false);
  const [label, setLabel] = useState('');
  const { busy, run } = useAction();
  useBlocker(dirty);
  useEffect(() => { setNodes(project.graph.nodes.map(toFlow)); setEdges(project.graph.edges.map(toEdge)); setDirty(false); }, [project.graph, setNodes, setEdges]);

  // Everything downstream of a blocked node is affected too.
  const blocked = new Set(nodes.filter((n) => n.data.blocked).map((n) => n.id));
  const affected = new Set(blocked);
  for (let grew = true; grew;) { grew = false; for (const e of edges) if (affected.has(e.source) && !affected.has(e.target)) { affected.add(e.target); grew = true; } }

  const selected = nodes.find((n) => n.selected);
  const selectedEdge = edges.find((e) => e.selected);
  const connect = useCallback((c: Connection) => {
    if (c.source === c.target) return;
    setEdges((es) => addEdge({ ...c, id: `e-${c.source}-${c.target}`, data: { category: 'functional' as const } }, es)); setDirty(true);
  }, [setEdges]);
  const patch = (data: Partial<N['data']>) => { setNodes((ns) => ns.map((n) => n.id === selected!.id ? { ...n, data: { ...n.data, ...data } } : n)); setDirty(true); };
  const save = () => run(() => api.put(`/projects/${project._id}`, { graph: {
    nodes: nodes.map((n) => ({ id: n.id, label: n.data.label || 'Untitled', kind: n.data.kind, blocked: n.data.blocked, requirementId: n.data.requirementId, x: n.position.x, y: n.position.y })),
    edges: edges.map((e) => ({ id: e.id, source: e.source, target: e.target, category: e.data?.category ?? 'functional' })),
  } }), 'Graph saved').then((ok) => { if (ok) { setDirty(false); reload(); } });

  return (
    <>
      <PageHead title="Dependencies" text="Suggested from your requirements. Drag between handles to connect; select an item to edit it.">
        <Button variant="outline" busy={busy} onClick={() => window.confirm('Replace the graph with a fresh one from the requirements?') && run(() => api.post(`/projects/${project._id}/graph`), 'Graph regenerated').then((ok) => ok && reload())}>Regenerate</Button>
        <Button busy={busy} disabled={!dirty} onClick={save}>Save graph</Button>
      </PageHead>
      <Card className="mb-3 flex flex-wrap items-center gap-2 p-3">
        <form className="flex flex-1 gap-2" onSubmit={(e) => { e.preventDefault(); setNodes((ns) => [...ns, { id: `n-${Date.now()}`, position: { x: ns.length ? Math.min(...ns.map((n) => n.position.x)) : 0, y: ns.length ? Math.max(...ns.map((n) => n.position.y)) + 130 : 0 }, data: { label: label.trim(), kind: 'feature', blocked: false } }]); setLabel(''); setDirty(true); }}>
          <Input className="min-w-40" required maxLength={120} placeholder="New node name" aria-label="New node name" value={label} onChange={(e) => setLabel(e.target.value)} />
          <Button type="submit" variant="outline">Add node</Button>
        </form>
        {selected && <>
          <Input className="sm:w-56" aria-label="Selected node name" value={selected.data.label} maxLength={120} onChange={(e) => patch({ label: e.target.value })} />
          <Button variant="outline" onClick={() => patch({ blocked: !selected.data.blocked })}>{selected.data.blocked ? 'Unblock' : 'Mark blocked'}</Button>
          <Button variant="danger" onClick={() => { setNodes((ns) => ns.filter((n) => n.id !== selected.id)); setEdges((es) => es.filter((e) => e.source !== selected.id && e.target !== selected.id)); setDirty(true); }}>Delete node</Button>
        </>}
        {selectedEdge && <>
          <Select aria-label="Dependency category" value={selectedEdge.data?.category} options={['functional', 'data', 'external', 'client']} onChange={(e) => { setEdges((es) => es.map((x) => x.id === selectedEdge.id ? { ...x, data: { category: e.target.value as GraphEdge['category'] } } : x)); setDirty(true); }} />
          <Button variant="danger" onClick={() => { setEdges((es) => es.filter((x) => x.id !== selectedEdge.id)); setDirty(true); }}>Delete link</Button>
        </>}
      </Card>
      <ul className="mb-2 flex flex-wrap gap-4 text-xs text-muted">{Object.entries(COLOR).map(([k, c]) => <li key={k} className="flex items-center gap-1.5 capitalize"><span className="h-0.5 w-4" style={{ background: c }} />{k}</li>)}<li className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm border-2 border-red" />Blocked or waiting on a blocked item</li></ul>
      <div className="h-[65vh] overflow-hidden rounded-2xl border border-line">
        <ReactFlow colorMode={theme} fitView fitViewOptions={{ maxZoom: 1 }} minZoom={0.2}
          nodes={nodes.map((n) => ({ ...n, style: { borderColor: affected.has(n.id) ? 'var(--red)' : 'var(--line)', borderWidth: blocked.has(n.id) ? 2 : 1, borderStyle: affected.has(n.id) && !blocked.has(n.id) ? 'dashed' : 'solid' } }))}
          edges={edges.map((e) => { const color = COLOR[e.data?.category ?? 'functional']; return { ...e, markerEnd: { type: MarkerType.ArrowClosed, color }, style: { stroke: color, strokeWidth: e.selected ? 3 : 1.5 } }; })}
          onNodesChange={(c) => { onNodes(c); if (c.some((x) => x.type === 'position' && x.dragging)) setDirty(true); }} onEdgesChange={onEdges} onConnect={connect} deleteKeyCode={null}>
          <Background /><Controls />
        </ReactFlow>
      </div>
      {!nodes.length && <p className="mt-2 text-sm text-muted">No feature requirements to map yet. Add nodes by hand or run the analysis.</p>}
    </>
  );
}
