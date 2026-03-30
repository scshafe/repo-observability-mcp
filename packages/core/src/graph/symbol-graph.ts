import type { GraphNode, GraphEdge, EdgeKind } from '@code-insight/shared';
import type { SymbolGraph } from './types.js';

/**
 * In-memory symbol graph implementation.
 * Stores nodes and edges with indexes for efficient lookup.
 */
export function createSymbolGraph(): SymbolGraph {
  const nodes = new Map<string, GraphNode>();
  const edges = new Map<string, GraphEdge>();

  // Indexes
  const edgesByFrom = new Map<string, Set<string>>();
  const edgesByTo = new Map<string, Set<string>>();
  const nodesByKind = new Map<string, Set<string>>();
  const nodesByLabel = new Map<string, Set<string>>();

  return {
    addNode(node: GraphNode): void {
      nodes.set(node.id, node);

      if (!nodesByKind.has(node.kind)) nodesByKind.set(node.kind, new Set());
      nodesByKind.get(node.kind)!.add(node.id);

      const labelLower = node.label.toLowerCase();
      if (!nodesByLabel.has(labelLower)) nodesByLabel.set(labelLower, new Set());
      nodesByLabel.get(labelLower)!.add(node.id);
    },

    addEdge(edge: GraphEdge): void {
      edges.set(edge.id, edge);

      if (!edgesByFrom.has(edge.fromId)) edgesByFrom.set(edge.fromId, new Set());
      edgesByFrom.get(edge.fromId)!.add(edge.id);

      if (!edgesByTo.has(edge.toId)) edgesByTo.set(edge.toId, new Set());
      edgesByTo.get(edge.toId)!.add(edge.id);
    },

    getNode(id: string): GraphNode | undefined {
      return nodes.get(id);
    },

    getEdge(id: string): GraphEdge | undefined {
      return edges.get(id);
    },

    getNodesByKind(kind: GraphNode['kind']): GraphNode[] {
      const ids = nodesByKind.get(kind);
      if (!ids) return [];
      return [...ids].map((id) => nodes.get(id)!).filter(Boolean);
    },

    getNodesByLabel(label: string): GraphNode[] {
      const ids = nodesByLabel.get(label.toLowerCase());
      if (!ids) return [];
      return [...ids].map((id) => nodes.get(id)!).filter(Boolean);
    },

    getEdgesFrom(nodeId: string): GraphEdge[] {
      const ids = edgesByFrom.get(nodeId);
      if (!ids) return [];
      return [...ids].map((id) => edges.get(id)!).filter(Boolean);
    },

    getEdgesTo(nodeId: string): GraphEdge[] {
      const ids = edgesByTo.get(nodeId);
      if (!ids) return [];
      return [...ids].map((id) => edges.get(id)!).filter(Boolean);
    },

    getEdgesByKind(kind: EdgeKind): GraphEdge[] {
      return [...edges.values()].filter((e) => e.kind === kind);
    },

    getAllNodes(): GraphNode[] {
      return [...nodes.values()];
    },

    getAllEdges(): GraphEdge[] {
      return [...edges.values()];
    },

    removeNode(id: string): void {
      const node = nodes.get(id);
      if (!node) return;

      // Remove from indexes
      nodesByKind.get(node.kind)?.delete(id);
      nodesByLabel.get(node.label.toLowerCase())?.delete(id);

      // Remove connected edges
      const fromEdges = edgesByFrom.get(id);
      if (fromEdges) {
        for (const eid of fromEdges) {
          const edge = edges.get(eid);
          if (edge) edgesByTo.get(edge.toId)?.delete(eid);
          edges.delete(eid);
        }
        edgesByFrom.delete(id);
      }

      const toEdges = edgesByTo.get(id);
      if (toEdges) {
        for (const eid of toEdges) {
          const edge = edges.get(eid);
          if (edge) edgesByFrom.get(edge.fromId)?.delete(eid);
          edges.delete(eid);
        }
        edgesByTo.delete(id);
      }

      nodes.delete(id);
    },

    removeEdge(id: string): void {
      const edge = edges.get(id);
      if (!edge) return;
      edgesByFrom.get(edge.fromId)?.delete(id);
      edgesByTo.get(edge.toId)?.delete(id);
      edges.delete(id);
    },

    clear(): void {
      nodes.clear();
      edges.clear();
      edgesByFrom.clear();
      edgesByTo.clear();
      nodesByKind.clear();
      nodesByLabel.clear();
    },

    get nodeCount() {
      return nodes.size;
    },

    get edgeCount() {
      return edges.size;
    },
  };
}
