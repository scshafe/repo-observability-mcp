import type { QueryResult } from '@code-insight/shared';
import type { SymbolGraph } from '../graph/types.js';

export interface ImpactResult {
  filePath: string;
  distance: number;
  relationship: 'direct_importer' | 'transitive_importer' | 'direct_caller' | 'route';
  routePath?: string;
}

export interface ImpactAnalysisInput {
  filePath?: string;
  symbolName?: string;
}

/**
 * Analyze the impact of changing a file or symbol.
 * Combines import graph traversal with caller analysis and route detection.
 */
export function analyzeImpact(
  graph: SymbolGraph,
  input: ImpactAnalysisInput,
): QueryResult<ImpactResult> {
  if (!input.filePath && !input.symbolName) {
    return { items: [], totalCount: 0 };
  }

  const results: ImpactResult[] = [];
  const seen = new Set<string>();

  // Resolve target file(s)
  const targetFileIds = new Set<string>();

  if (input.filePath) {
    const fileNodes = graph.getNodesByKind('file').filter(
      (n) => n.label === input.filePath || n.label.endsWith(input.filePath!),
    );
    for (const fn of fileNodes) targetFileIds.add(fn.id);
  }

  if (input.symbolName) {
    const symbolNodes = graph.getNodesByKind('symbol').filter(
      (n) => n.label.toLowerCase() === input.symbolName!.toLowerCase(),
    );
    for (const sn of symbolNodes) {
      if (sn.fileId) targetFileIds.add(sn.fileId);
    }
  }

  if (targetFileIds.size === 0) {
    return { items: [], totalCount: 0 };
  }

  // BFS through import graph
  const queue: Array<{ id: string; distance: number }> = [];
  for (const id of targetFileIds) {
    queue.push({ id, distance: 0 });
    seen.add(id);
  }

  while (queue.length > 0) {
    const { id, distance } = queue.shift()!;

    const importers = graph.getEdgesTo(id).filter((e) => e.kind === 'imports');
    for (const edge of importers) {
      if (seen.has(edge.fromId)) continue;
      seen.add(edge.fromId);

      const importerNode = graph.getNode(edge.fromId);
      if (!importerNode || importerNode.kind !== 'file') continue;

      const newDistance = distance + 1;
      const relationship = newDistance === 1 ? 'direct_importer' : 'transitive_importer';

      results.push({
        filePath: importerNode.label,
        distance: newDistance,
        relationship,
      });

      queue.push({ id: edge.fromId, distance: newDistance });
    }
  }

  // Check if any of the target symbols are called from other functions
  if (input.symbolName) {
    const symbolNodes = graph.getNodesByKind('symbol').filter(
      (n) => n.label.toLowerCase() === input.symbolName!.toLowerCase(),
    );
    for (const target of symbolNodes) {
      const callerEdges = graph.getEdgesTo(target.id).filter((e) => e.kind === 'calls');
      for (const edge of callerEdges) {
        const callerNode = graph.getNode(edge.fromId);
        if (!callerNode) continue;

        const callerFileId = callerNode.kind === 'file' ? callerNode.id : callerNode.fileId;
        if (!callerFileId || seen.has(callerFileId)) continue;

        const callerFile = callerNode.kind === 'file'
          ? callerNode
          : graph.getNode(callerFileId);
        if (!callerFile) continue;

        seen.add(callerFileId);
        results.push({
          filePath: callerFile.label,
          distance: 1,
          relationship: 'direct_caller',
        });
      }
    }
  }

  // Check if any impacted files expose routes
  for (const result of [...results]) {
    const fileNodes = graph.getNodesByKind('file').filter((n) => n.label === result.filePath);
    for (const fileNode of fileNodes) {
      const routeEdges = graph.getEdgesFrom(fileNode.id).filter((e) => e.kind === 'exposes_route');
      for (const edge of routeEdges) {
        const routeNode = graph.getNode(edge.toId);
        if (routeNode) {
          result.routePath = routeNode.metadata.routePath as string;
        }
      }
    }
  }

  // Also add routes exposed by the target file itself
  for (const targetId of targetFileIds) {
    const routeEdges = graph.getEdgesFrom(targetId).filter((e) => e.kind === 'exposes_route');
    for (const edge of routeEdges) {
      const routeNode = graph.getNode(edge.toId);
      if (routeNode) {
        const targetFile = graph.getNode(targetId);
        if (targetFile && !seen.has('route:' + routeNode.id)) {
          results.push({
            filePath: targetFile.label,
            distance: 0,
            relationship: 'route',
            routePath: routeNode.metadata.routePath as string,
          });
        }
      }
    }
  }

  // Sort: distance ascending, then by relationship type
  results.sort((a, b) => {
    if (a.distance !== b.distance) return a.distance - b.distance;
    return a.filePath.localeCompare(b.filePath);
  });

  return { items: results, totalCount: results.length };
}
