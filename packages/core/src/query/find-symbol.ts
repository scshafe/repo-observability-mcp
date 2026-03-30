import type { QueryResult } from '@code-insight/shared';
import type { SymbolGraph } from '../graph/types.js';
import type { FindSymbolInput, SymbolResult } from './types.js';

/**
 * Find symbols by name, kind, or file path.
 */
export function findSymbol(
  graph: SymbolGraph,
  input: FindSymbolInput,
): QueryResult<SymbolResult> {
  const symbolNodes = graph.getNodesByKind('symbol');
  const nameLower = input.name.toLowerCase();

  const matches = symbolNodes.filter((node) => {
    // Name match (exact or prefix, case insensitive)
    const labelLower = node.label.toLowerCase();
    if (labelLower !== nameLower && !labelLower.startsWith(nameLower)) {
      return false;
    }

    // Kind filter
    if (input.kind && node.metadata.symbolKind !== input.kind) {
      return false;
    }

    // File path filter
    if (input.filePath) {
      const fileNode = node.fileId ? graph.getNode(node.fileId) : undefined;
      if (fileNode && !fileNode.label.includes(input.filePath)) {
        return false;
      }
    }

    return true;
  });

  // Sort: exact matches first, then by name length (shorter = more relevant)
  matches.sort((a, b) => {
    const aExact = a.label.toLowerCase() === nameLower ? 0 : 1;
    const bExact = b.label.toLowerCase() === nameLower ? 0 : 1;
    if (aExact !== bExact) return aExact - bExact;
    return a.label.length - b.label.length;
  });

  const items: SymbolResult[] = matches.map((node) => {
    const fileNode = node.fileId ? graph.getNode(node.fileId) : undefined;
    return {
      name: node.label,
      kind: node.metadata.symbolKind as SymbolResult['kind'],
      filePath: fileNode?.label ?? 'unknown',
      exportStatus: (node.metadata.exportStatus as string) ?? 'none',
      range: node.metadata.range as SymbolResult['range'],
    };
  });

  return { items, totalCount: items.length };
}
