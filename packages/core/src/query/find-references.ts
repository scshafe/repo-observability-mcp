import type { QueryResult } from '@code-insight/shared';
import type { SymbolGraph } from '../graph/types.js';
import type { FindReferencesInput, ReferenceResult } from './types.js';

/**
 * Find all files that import the file containing a given symbol.
 *
 * Note: This operates at file-level granularity — it finds files that
 * import the file where the symbol is defined, not individual usage sites
 * of the symbol within those files. For call-level tracking, use findCallers.
 */
export function findReferences(
  graph: SymbolGraph,
  input: FindReferencesInput,
): QueryResult<ReferenceResult> {
  // Find the symbol node(s)
  const symbolNodes = graph.getNodesByKind('symbol').filter((n) => {
    const nameMatch = n.label.toLowerCase() === input.symbolName.toLowerCase();
    if (!nameMatch) return false;
    if (input.filePath) {
      const fileNode = n.fileId ? graph.getNode(n.fileId) : undefined;
      return fileNode?.label.includes(input.filePath) ?? false;
    }
    return true;
  });

  if (symbolNodes.length === 0) {
    return { items: [], totalCount: 0 };
  }

  // Get the file(s) containing the symbol
  const targetFileIds = new Set<string>();
  for (const sym of symbolNodes) {
    if (sym.fileId) targetFileIds.add(sym.fileId);
  }

  // Find all files that import those files
  const results: ReferenceResult[] = [];
  const seen = new Set<string>();

  for (const targetFileId of targetFileIds) {
    const targetNode = graph.getNode(targetFileId);
    if (!targetNode) continue;

    // Find import edges pointing to this file
    const incomingEdges = graph.getEdgesTo(targetFileId).filter((e) => e.kind === 'imports');

    for (const edge of incomingEdges) {
      const fromNode = graph.getNode(edge.fromId);
      if (!fromNode) continue;

      const key = `${fromNode.label}->${targetNode.label}`;
      if (seen.has(key)) continue;
      seen.add(key);

      results.push({
        fromFile: fromNode.label,
        toFile: targetNode.label,
        importSource: targetNode.label,
      });
    }
  }

  return { items: results, totalCount: results.length };
}
