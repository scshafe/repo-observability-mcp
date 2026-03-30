import type { GraphNode, GraphEdge, SourceFile } from '@code-insight/shared';

export interface CacheMetadata {
  version: number;
  timestamp: string;
  configHash: string;
  fileCount: number;
  symbolCount: number;
  edgeCount: number;
}

export interface SerializedIndex {
  meta: CacheMetadata;
  files: SourceFile[];
  nodes: GraphNode[];
  edges: GraphEdge[];
}
