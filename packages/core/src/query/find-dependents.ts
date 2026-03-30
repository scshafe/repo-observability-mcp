import type { QueryResult } from '@code-insight/shared';
import type { SymbolGraph } from '../graph/types.js';

export interface DependentResult {
  filePath: string;
  distance: number;
}

/**
 * Find all files that transitively depend on a given file.
 * Walks the import graph outward (files that import the target,
 * and files that import those, etc.)
 */
export function findDependents(
  graph: SymbolGraph,
  filePath: string,
): QueryResult<DependentResult> {
  // Find the target file node
  const fileNodes = graph.getNodesByKind('file').filter(
    (n) => n.label === filePath || n.label.includes(filePath),
  );

  if (fileNodes.length === 0) {
    return { items: [], totalCount: 0 };
  }

  const targetFileId = fileNodes[0].id;
  const results: DependentResult[] = [];
  const visited = new Set<string>();
  const queue: Array<{ id: string; distance: number }> = [{ id: targetFileId, distance: 0 }];

  visited.add(targetFileId);

  while (queue.length > 0) {
    const { id, distance } = queue.shift()!;

    // Find all files that import this one
    const importers = graph.getEdgesTo(id).filter((e) => e.kind === 'imports');

    for (const edge of importers) {
      if (visited.has(edge.fromId)) continue;
      visited.add(edge.fromId);

      const importerNode = graph.getNode(edge.fromId);
      if (!importerNode || importerNode.kind !== 'file') continue;

      const newDistance = distance + 1;
      results.push({
        filePath: importerNode.label,
        distance: newDistance,
      });

      queue.push({ id: edge.fromId, distance: newDistance });
    }
  }

  // Sort by distance (closest first)
  results.sort((a, b) => a.distance - b.distance);

  return { items: results, totalCount: results.length };
}
