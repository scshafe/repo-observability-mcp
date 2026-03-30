import type { GraphNode, GraphEdge, EdgeKind } from '@code-insight/shared';

export interface SymbolGraph {
  addNode(node: GraphNode): void;
  addEdge(edge: GraphEdge): void;
  getNode(id: string): GraphNode | undefined;
  getEdge(id: string): GraphEdge | undefined;
  getNodesByKind(kind: GraphNode['kind']): GraphNode[];
  getNodesByLabel(label: string): GraphNode[];
  getEdgesFrom(nodeId: string): GraphEdge[];
  getEdgesTo(nodeId: string): GraphEdge[];
  getEdgesByKind(kind: EdgeKind): GraphEdge[];
  getAllNodes(): GraphNode[];
  getAllEdges(): GraphEdge[];
  removeNode(id: string): void;
  removeEdge(id: string): void;
  clear(): void;
  nodeCount: number;
  edgeCount: number;
}
