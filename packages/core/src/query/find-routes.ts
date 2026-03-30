import type { QueryResult, Route } from '@code-insight/shared';
import type { SymbolGraph } from '../graph/types.js';

/**
 * Find all detected Next.js routes.
 */
export function findRoutes(
  graph: SymbolGraph,
  pattern?: string,
): QueryResult<Route> {
  const routeNodes = graph.getNodesByKind('route');

  let filtered = routeNodes;
  if (pattern) {
    const patternLower = pattern.toLowerCase();
    filtered = routeNodes.filter(
      (n) => n.label.toLowerCase().includes(patternLower),
    );
  }

  const items: Route[] = filtered.map((node) => {
    // Find the file that exposes this route
    const routeEdges = graph.getEdgesTo(node.id).filter((e) => e.kind === 'exposes_route');
    const fileNode = routeEdges.length > 0 ? graph.getNode(routeEdges[0].fromId) : undefined;

    return {
      path: node.metadata.routePath as string,
      filePath: fileNode?.label ?? 'unknown',
      type: node.metadata.routeType as Route['type'],
      httpMethods: node.metadata.httpMethods as string[] | undefined,
    };
  });

  // Sort by route path
  items.sort((a, b) => a.path.localeCompare(b.path));

  return { items, totalCount: items.length };
}
