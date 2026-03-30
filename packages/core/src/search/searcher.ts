import type { SymbolGraph } from '../graph/types.js';
import type { SearchOptions, SearchResult } from './types.js';

/**
 * Search the symbol graph for symbols, files, and routes matching a query.
 */
export function search(
  graph: SymbolGraph,
  query: string,
  options: SearchOptions = {},
): SearchResult[] {
  const limit = options.limit ?? 20;
  const queryLower = query.toLowerCase();
  const results: SearchResult[] = [];

  // Search symbols
  for (const node of graph.getNodesByKind('symbol')) {
    const score = scoreMatch(node.label, queryLower);
    if (score > 0) {
      const fileNode = node.fileId ? graph.getNode(node.fileId) : undefined;
      results.push({
        type: 'symbol',
        name: node.label,
        filePath: fileNode?.label ?? 'unknown',
        score,
        metadata: {
          kind: node.metadata.symbolKind,
          exportStatus: node.metadata.exportStatus,
        },
      });
    }
  }

  // Search files
  for (const node of graph.getNodesByKind('file')) {
    const score = scoreMatch(node.label, queryLower);
    if (score > 0) {
      results.push({
        type: 'file',
        name: node.label,
        filePath: node.label,
        score: score * 0.8, // Slightly lower weight for file path matches
        metadata: { language: node.metadata.language },
      });
    }
  }

  // Search routes
  for (const node of graph.getNodesByKind('route')) {
    const routePath = (node.metadata.routePath as string) ?? node.label;
    const score = scoreMatch(routePath, queryLower) || scoreMatch(node.label, queryLower);
    if (score > 0) {
      const routeEdges = graph.getEdgesTo(node.id).filter((e) => e.kind === 'exposes_route');
      const fileNode = routeEdges.length > 0 ? graph.getNode(routeEdges[0].fromId) : undefined;
      results.push({
        type: 'route',
        name: routePath,
        filePath: fileNode?.label ?? 'unknown',
        score: score * 1.1, // Slightly boost route matches
        metadata: {
          routeType: node.metadata.routeType,
          httpMethods: node.metadata.httpMethods,
        },
      });
    }
  }

  // Sort by score descending, then by name length ascending
  results.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.name.length - b.name.length;
  });

  return results.slice(0, limit);
}

/**
 * Score how well a name matches a query.
 * Returns 0 for no match, higher for better matches.
 */
function scoreMatch(name: string, queryLower: string): number {
  const nameLower = name.toLowerCase();

  // Exact match
  if (nameLower === queryLower) return 100;

  // Exact segment match (e.g., searching "auth" matches "lib/auth.ts")
  const segments = nameLower.split(/[/.\\-_]/);
  if (segments.some((s) => s === queryLower)) return 80;

  // Starts with query
  if (nameLower.startsWith(queryLower)) return 70;

  // Contains query as substring
  if (nameLower.includes(queryLower)) return 50;

  // Query words all present
  const queryWords = queryLower.split(/\s+/);
  if (queryWords.length > 1 && queryWords.every((w) => nameLower.includes(w))) {
    return 40;
  }

  return 0;
}
