import type { QueryResult } from '@code-insight/shared';
import type { SymbolGraph } from '../graph/types.js';

export interface CallerResult {
  callerName: string;
  callerFile: string;
  callerKind: string;
}

export interface FindCallersInput {
  symbolName: string;
  filePath?: string;
}

/**
 * Find all symbols that call a given symbol.
 * Walks `calls` edges inward to the target symbol.
 */
export function findCallers(
  graph: SymbolGraph,
  input: FindCallersInput,
): QueryResult<CallerResult> {
  // Find the target symbol node(s)
  const targetNodes = graph.getNodesByKind('symbol').filter((n) => {
    if (n.label.toLowerCase() !== input.symbolName.toLowerCase()) return false;
    if (input.filePath) {
      const fileNode = n.fileId ? graph.getNode(n.fileId) : undefined;
      return fileNode?.label.includes(input.filePath) ?? false;
    }
    return true;
  });

  if (targetNodes.length === 0) {
    return { items: [], totalCount: 0 };
  }

  const results: CallerResult[] = [];
  const seen = new Set<string>();

  for (const target of targetNodes) {
    const incomingCalls = graph.getEdgesTo(target.id).filter((e) => e.kind === 'calls');

    for (const edge of incomingCalls) {
      const callerNode = graph.getNode(edge.fromId);
      if (!callerNode || seen.has(callerNode.id)) continue;
      seen.add(callerNode.id);

      // Caller could be a symbol or a file (for top-level calls)
      const callerFile = callerNode.kind === 'file'
        ? callerNode.label
        : callerNode.fileId
          ? (graph.getNode(callerNode.fileId)?.label ?? 'unknown')
          : 'unknown';

      results.push({
        callerName: callerNode.label,
        callerFile,
        callerKind: callerNode.kind === 'symbol'
          ? (callerNode.metadata.symbolKind as string) ?? 'unknown'
          : 'file',
      });
    }
  }

  return { items: results, totalCount: results.length };
}
