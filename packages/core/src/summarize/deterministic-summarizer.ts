import type { SymbolGraph } from '../graph/types.js';
import type { FileSummary, SymbolSummary, RouteSummary } from './types.js';

/**
 * Generate a deterministic (template-based, no LLM) summary of a file.
 */
export function summarizeFile(graph: SymbolGraph, filePath: string): FileSummary | null {
  const fileNodes = graph.getNodesByKind('file').filter(
    (n) => n.label === filePath || n.label.endsWith(filePath),
  );
  if (fileNodes.length === 0) return null;

  const fileNode = fileNodes[0];
  const language = (fileNode.metadata.language as string) ?? 'unknown';

  // Collect symbols
  const containsEdges = graph.getEdgesFrom(fileNode.id).filter((e) => e.kind === 'contains');
  const symbolNames: string[] = [];
  const exportedSymbols: string[] = [];
  for (const edge of containsEdges) {
    const symNode = graph.getNode(edge.toId);
    if (symNode) {
      const kind = (symNode.metadata.symbolKind as string) ?? 'symbol';
      const exportStatus = (symNode.metadata.exportStatus as string) ?? 'none';
      symbolNames.push(`${symNode.label} (${kind})`);
      if (exportStatus !== 'none') {
        exportedSymbols.push(symNode.label);
      }
    }
  }

  // Collect imports (files this file imports)
  const importEdges = graph.getEdgesFrom(fileNode.id).filter((e) => e.kind === 'imports');
  const imports = importEdges
    .map((e) => graph.getNode(e.toId)?.label)
    .filter(Boolean) as string[];

  // Collect routes
  const routeEdges = graph.getEdgesFrom(fileNode.id).filter((e) => e.kind === 'exposes_route');
  const routes = routeEdges
    .map((e) => {
      const rn = graph.getNode(e.toId);
      return rn ? `${rn.metadata.routePath} (${rn.metadata.routeType})` : null;
    })
    .filter(Boolean) as string[];

  // Count dependents (files that import this file)
  const dependentEdges = graph.getEdgesTo(fileNode.id).filter((e) => e.kind === 'imports');
  const dependents = dependentEdges.length;

  // Build description
  const parts: string[] = [];
  parts.push(`${filePath} is a ${language} file`);

  if (symbolNames.length > 0) {
    parts.push(`defining ${symbolNames.length} symbol(s): ${symbolNames.join(', ')}`);
  }

  if (exportedSymbols.length > 0) {
    parts.push(`Exports: ${exportedSymbols.join(', ')}`);
  }

  if (imports.length > 0) {
    parts.push(`Imports from: ${imports.join(', ')}`);
  }

  if (routes.length > 0) {
    parts.push(`Exposes route(s): ${routes.join(', ')}`);
  }

  if (dependents > 0) {
    parts.push(`Referenced by ${dependents} file(s)`);
  }

  return {
    filePath,
    language,
    description: parts.join('. ') + '.',
    symbols: symbolNames,
    imports,
    exports: exportedSymbols,
    routes,
    dependents,
    dependencies: imports.length,
  };
}

/**
 * Generate a deterministic summary of a symbol.
 */
export function summarizeSymbol(graph: SymbolGraph, symbolName: string): SymbolSummary | null {
  const symbolNodes = graph.getNodesByKind('symbol').filter(
    (n) => n.label.toLowerCase() === symbolName.toLowerCase(),
  );
  if (symbolNodes.length === 0) return null;

  const symNode = symbolNodes[0];
  const fileNode = symNode.fileId ? graph.getNode(symNode.fileId) : undefined;
  const kind = (symNode.metadata.symbolKind as string) ?? 'unknown';
  const exportStatus = (symNode.metadata.exportStatus as string) ?? 'none';

  // Callers
  const callerEdges = graph.getEdgesTo(symNode.id).filter((e) => e.kind === 'calls');
  const callers = callerEdges
    .map((e) => graph.getNode(e.fromId)?.label)
    .filter(Boolean) as string[];

  // Callees
  const calleeEdges = graph.getEdgesFrom(symNode.id).filter((e) => e.kind === 'calls');
  const callees = calleeEdges
    .map((e) => graph.getNode(e.toId)?.label)
    .filter(Boolean) as string[];

  // Build description
  const parts: string[] = [];
  parts.push(`${symNode.label} is a ${kind} defined in ${fileNode?.label ?? 'unknown'}`);

  if (exportStatus !== 'none') {
    parts.push(`exported as ${exportStatus}`);
  }

  if (callers.length > 0) {
    parts.push(`Called by: ${callers.join(', ')}`);
  }

  if (callees.length > 0) {
    parts.push(`Calls: ${callees.join(', ')}`);
  }

  return {
    name: symNode.label,
    kind,
    filePath: fileNode?.label ?? 'unknown',
    exportStatus,
    callers,
    callees,
    description: parts.join('. ') + '.',
  };
}

/**
 * Generate a deterministic summary of a route.
 */
export function summarizeRoute(graph: SymbolGraph, routePath: string): RouteSummary | null {
  const routeNodes = graph.getNodesByKind('route').filter(
    (n) => (n.metadata.routePath as string) === routePath || n.label === routePath,
  );
  if (routeNodes.length === 0) return null;

  const routeNode = routeNodes[0];
  const routeEdges = graph.getEdgesTo(routeNode.id).filter((e) => e.kind === 'exposes_route');
  const fileNode = routeEdges.length > 0 ? graph.getNode(routeEdges[0].fromId) : undefined;
  const type = (routeNode.metadata.routeType as string) ?? 'unknown';
  const httpMethods = (routeNode.metadata.httpMethods as string[]) ?? [];

  // Dependencies of the route handler file
  const deps: string[] = [];
  if (fileNode) {
    const importEdges = graph.getEdgesFrom(fileNode.id).filter((e) => e.kind === 'imports');
    for (const edge of importEdges) {
      const targetNode = graph.getNode(edge.toId);
      if (targetNode) deps.push(targetNode.label);
    }
  }

  const parts: string[] = [];
  parts.push(`${routePath} is a ${type} route handled by ${fileNode?.label ?? 'unknown'}`);

  if (httpMethods.length > 0) {
    parts.push(`HTTP methods: ${httpMethods.join(', ')}`);
  }

  if (deps.length > 0) {
    parts.push(`Dependencies: ${deps.join(', ')}`);
  }

  return {
    path: routePath,
    type,
    filePath: fileNode?.label ?? 'unknown',
    httpMethods,
    dependencies: deps,
    description: parts.join('. ') + '.',
  };
}
