import type { SymbolGraph } from '../graph/types.js';
import type { SummaryContext } from './types.js';

/**
 * Pack graph neighborhood context for a file node.
 * Collects symbols, dependencies, and routes within N hops.
 */
export function packFileContext(
  graph: SymbolGraph,
  filePath: string,
  maxDepth = 2,
): SummaryContext | null {
  const fileNodes = graph.getNodesByKind('file').filter(
    (n) => n.label === filePath || n.label.endsWith(filePath),
  );
  if (fileNodes.length === 0) return null;

  const fileNode = fileNodes[0];
  const symbols: SummaryContext['symbols'] = [];
  const dependencies: SummaryContext['dependencies'] = [];
  const routes: SummaryContext['routes'] = [];
  const visited = new Set<string>();

  // Collect symbols contained in this file
  const containsEdges = graph.getEdgesFrom(fileNode.id).filter((e) => e.kind === 'contains');
  for (const edge of containsEdges) {
    const symNode = graph.getNode(edge.toId);
    if (symNode) {
      symbols.push({
        name: symNode.label,
        kind: (symNode.metadata.symbolKind as string) ?? symNode.kind,
        file: filePath,
      });
    }
  }

  // Collect route nodes
  const routeEdges = graph.getEdgesFrom(fileNode.id).filter((e) => e.kind === 'exposes_route');
  for (const edge of routeEdges) {
    const routeNode = graph.getNode(edge.toId);
    if (routeNode) {
      routes.push({
        path: (routeNode.metadata.routePath as string) ?? routeNode.label,
        type: (routeNode.metadata.routeType as string) ?? 'unknown',
        file: filePath,
      });
    }
  }

  // BFS for dependencies (imports from and imports to)
  const queue: Array<{ id: string; depth: number }> = [{ id: fileNode.id, depth: 0 }];
  visited.add(fileNode.id);

  while (queue.length > 0) {
    const { id, depth } = queue.shift()!;
    if (depth >= maxDepth) continue;

    // Outgoing imports (this file imports X)
    for (const edge of graph.getEdgesFrom(id).filter((e) => e.kind === 'imports')) {
      const targetNode = graph.getNode(edge.toId);
      if (!targetNode) continue;

      dependencies.push({
        from: graph.getNode(id)?.label ?? id,
        to: targetNode.label,
        kind: 'imports',
      });

      if (!visited.has(edge.toId)) {
        visited.add(edge.toId);
        queue.push({ id: edge.toId, depth: depth + 1 });
      }
    }

    // Incoming imports (X imports this file)
    for (const edge of graph.getEdgesTo(id).filter((e) => e.kind === 'imports')) {
      const fromNode = graph.getNode(edge.fromId);
      if (!fromNode) continue;

      dependencies.push({
        from: fromNode.label,
        to: graph.getNode(id)?.label ?? id,
        kind: 'imported_by',
      });

      if (!visited.has(edge.fromId)) {
        visited.add(edge.fromId);
        queue.push({ id: edge.fromId, depth: depth + 1 });
      }
    }
  }

  return { target: filePath, symbols, dependencies, routes };
}

/**
 * Pack graph neighborhood context for a symbol node.
 */
export function packSymbolContext(
  graph: SymbolGraph,
  symbolName: string,
): SummaryContext | null {
  const symbolNodes = graph.getNodesByKind('symbol').filter(
    (n) => n.label.toLowerCase() === symbolName.toLowerCase(),
  );
  if (symbolNodes.length === 0) return null;

  const symNode = symbolNodes[0];
  const symbols: SummaryContext['symbols'] = [];
  const dependencies: SummaryContext['dependencies'] = [];

  // The symbol itself
  const fileNode = symNode.fileId ? graph.getNode(symNode.fileId) : undefined;
  symbols.push({
    name: symNode.label,
    kind: (symNode.metadata.symbolKind as string) ?? 'unknown',
    file: fileNode?.label ?? 'unknown',
  });

  // Callers of this symbol
  const callerEdges = graph.getEdgesTo(symNode.id).filter((e) => e.kind === 'calls');
  for (const edge of callerEdges) {
    const callerNode = graph.getNode(edge.fromId);
    if (callerNode) {
      const callerFile = callerNode.kind === 'file'
        ? callerNode.label
        : callerNode.fileId ? graph.getNode(callerNode.fileId)?.label ?? 'unknown' : 'unknown';
      dependencies.push({
        from: callerNode.label,
        to: symNode.label,
        kind: 'calls',
      });
      symbols.push({
        name: callerNode.label,
        kind: callerNode.kind === 'symbol' ? (callerNode.metadata.symbolKind as string) ?? 'unknown' : 'file',
        file: callerFile,
      });
    }
  }

  // Symbols this one calls
  const calleeEdges = graph.getEdgesFrom(symNode.id).filter((e) => e.kind === 'calls');
  for (const edge of calleeEdges) {
    const calleeNode = graph.getNode(edge.toId);
    if (calleeNode) {
      dependencies.push({
        from: symNode.label,
        to: calleeNode.label,
        kind: 'calls',
      });
    }
  }

  return { target: symbolName, symbols, dependencies, routes: [] };
}
