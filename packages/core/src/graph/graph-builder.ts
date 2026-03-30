import { fileId, symbolId, edgeId } from '@code-insight/shared';
import type { SourceFile, GraphNode, GraphEdge } from '@code-insight/shared';
import type { ExtractedSymbol, ExtractedImport, ExtractedExport } from '../parser/types.js';
import type { ExtractedCall } from '../parser/call-extractor.js';
import type { SymbolGraph } from './types.js';
import { dirname, join } from 'node:path';

export interface ParsedFileData {
  sourceFile: SourceFile;
  symbols: ExtractedSymbol[];
  imports: ExtractedImport[];
  exports: ExtractedExport[];
  calls?: ExtractedCall[];
}

/**
 * Build the symbol graph from parsed file data.
 */
export function buildGraph(graph: SymbolGraph, parsedFiles: ParsedFileData[]): void {
  const filesByRelPath = new Map<string, SourceFile>();
  for (const pf of parsedFiles) {
    filesByRelPath.set(pf.sourceFile.relativePath, pf.sourceFile);
  }

  for (const pf of parsedFiles) {
    const { sourceFile, symbols, imports, exports } = pf;

    // Add file node
    const fileNode: GraphNode = {
      id: sourceFile.id,
      kind: 'file',
      label: sourceFile.relativePath,
      fileId: sourceFile.id,
      metadata: {
        language: sourceFile.language,
        path: sourceFile.relativePath,
      },
    };
    graph.addNode(fileNode);

    // Detect route nodes
    const routeInfo = detectRoute(sourceFile.relativePath);
    if (routeInfo) {
      const routeNode: GraphNode = {
        id: `route:${routeInfo.path}`,
        kind: 'route',
        label: routeInfo.path,
        fileId: sourceFile.id,
        metadata: {
          routePath: routeInfo.path,
          routeType: routeInfo.type,
          httpMethods: routeInfo.httpMethods,
        },
      };
      graph.addNode(routeNode);
      graph.addEdge({
        id: edgeId(sourceFile.id, routeNode.id, 'exposes_route'),
        fromId: sourceFile.id,
        toId: routeNode.id,
        kind: 'exposes_route',
        fileId: sourceFile.id,
      });
    }

    // Add symbol nodes + contains edges
    for (const sym of symbols) {
      const symId = symbolId(sourceFile.relativePath, sym.name, sym.kind);
      const symNode: GraphNode = {
        id: symId,
        kind: 'symbol',
        label: sym.name,
        fileId: sourceFile.id,
        symbolId: symId,
        metadata: {
          symbolKind: sym.kind,
          exportStatus: sym.exportStatus,
          range: sym.range,
        },
      };
      graph.addNode(symNode);

      // File contains symbol
      graph.addEdge({
        id: edgeId(sourceFile.id, symId, 'contains'),
        fromId: sourceFile.id,
        toId: symId,
        kind: 'contains',
        fileId: sourceFile.id,
      });
    }

    // Add import edges
    for (const imp of imports) {
      const targetRelPath = resolveImportPath(
        sourceFile.relativePath,
        imp.source,
        filesByRelPath,
      );
      if (!targetRelPath) continue;

      const targetFile = filesByRelPath.get(targetRelPath);
      if (!targetFile) continue;

      // File imports file
      graph.addEdge({
        id: edgeId(sourceFile.id, targetFile.id, 'imports'),
        fromId: sourceFile.id,
        toId: targetFile.id,
        kind: 'imports',
        fileId: sourceFile.id,
        range: imp.range,
      });
    }

    // Add call edges (symbol -> symbol)
    if (pf.calls) {
      for (const call of pf.calls) {
        // Try to resolve the called symbol in the graph
        const calledSymbolNode = findSymbolNodeByName(graph, call.calledName, sourceFile, imports, filesByRelPath);
        if (!calledSymbolNode) continue;

        if (call.callerName) {
          // Specific caller: find the caller symbol in this file
          const callerSymId = findSymbolInFile(graph, sourceFile.id, call.callerName);
          if (callerSymId) {
            graph.addEdge({
              id: edgeId(callerSymId, calledSymbolNode.id, 'calls'),
              fromId: callerSymId,
              toId: calledSymbolNode.id,
              kind: 'calls',
              fileId: sourceFile.id,
              range: call.range,
            });
          }
        } else {
          // Top-level call: file -> symbol
          graph.addEdge({
            id: edgeId(sourceFile.id, calledSymbolNode.id, 'calls'),
            fromId: sourceFile.id,
            toId: calledSymbolNode.id,
            kind: 'calls',
            fileId: sourceFile.id,
            range: call.range,
          });
        }
      }
    }
  }
}

/**
 * Find a symbol node in the graph by name, looking in imported files first.
 */
function findSymbolNodeByName(
  graph: SymbolGraph,
  name: string,
  currentFile: SourceFile,
  imports: ExtractedImport[],
  filesByRelPath: Map<string, SourceFile>,
): GraphNode | null {
  // First check symbols in the current file
  const localSymbol = findSymbolInFile(graph, currentFile.id, name);
  if (localSymbol) {
    const node = graph.getNode(localSymbol);
    if (node) return node;
  }

  // Check imported symbols: look through imports for a matching specifier
  for (const imp of imports) {
    const matchingSpec = imp.specifiers.find(
      (s) => s.name === name || s.alias === name || (s.isDefault && s.name === name),
    );
    if (!matchingSpec) continue;

    const targetRelPath = resolveImportPath(currentFile.relativePath, imp.source, filesByRelPath);
    if (!targetRelPath) continue;
    const targetFile = filesByRelPath.get(targetRelPath);
    if (!targetFile) continue;

    // Find the symbol with the original name in the target file
    const originalName = matchingSpec.alias ? matchingSpec.name : name;
    const targetSymbol = findSymbolInFile(graph, targetFile.id, originalName);
    if (targetSymbol) {
      const node = graph.getNode(targetSymbol);
      if (node) return node;
    }
  }

  // Fallback: search all symbol nodes by name
  const candidates = graph.getNodesByLabel(name).filter((n) => n.kind === 'symbol');
  return candidates.length > 0 ? candidates[0] : null;
}

/**
 * Find a symbol node ID within a specific file.
 */
function findSymbolInFile(graph: SymbolGraph, fileNodeId: string, symbolName: string): string | null {
  const containsEdges = graph.getEdgesFrom(fileNodeId).filter((e) => e.kind === 'contains');
  for (const edge of containsEdges) {
    const symbolNode = graph.getNode(edge.toId);
    if (symbolNode && symbolNode.label === symbolName) {
      return symbolNode.id;
    }
  }
  return null;
}

/**
 * Detect if a file is a Next.js route by convention.
 */
function detectRoute(
  relativePath: string,
): { path: string; type: 'page' | 'api' | 'layout' | 'middleware'; httpMethods?: string[] } | null {
  const normalized = relativePath.replace(/\\/g, '/');

  // App Router: app/**/page.tsx
  const appPageMatch = normalized.match(/^app\/(.*)\/page\.[jt]sx?$/);
  if (appPageMatch) {
    const routePath = '/' + appPageMatch[1].replace(/\([^)]+\)\/?/g, '');
    return { path: routePath || '/', type: 'page' };
  }

  // App Router root page: app/page.tsx
  if (/^app\/page\.[jt]sx?$/.test(normalized)) {
    return { path: '/', type: 'page' };
  }

  // App Router: app/**/route.ts
  const appRouteMatch = normalized.match(/^app\/(.*)\/route\.[jt]sx?$/);
  if (appRouteMatch) {
    const routePath = '/api/' + appRouteMatch[1].replace(/^api\//, '');
    return { path: routePath, type: 'api', httpMethods: ['GET', 'POST'] };
  }

  // App Router API at app/api/**/route.ts
  if (/^app\/api\/.*\/route\.[jt]sx?$/.test(normalized)) {
    const path = '/' + normalized.replace(/\/route\.[jt]sx?$/, '');
    return { path, type: 'api', httpMethods: ['GET', 'POST'] };
  }

  // App Router: app/**/layout.tsx
  const layoutMatch = normalized.match(/^app\/(.*)\/layout\.[jt]sx?$/);
  if (layoutMatch) {
    return { path: '/' + layoutMatch[1], type: 'layout' };
  }

  // App Router root layout
  if (/^app\/layout\.[jt]sx?$/.test(normalized)) {
    return { path: '/', type: 'layout' };
  }

  // Pages Router: pages/**/*.tsx (but not _app, _document)
  const pagesMatch = normalized.match(/^pages\/(.+)\.[jt]sx?$/);
  if (pagesMatch && !pagesMatch[1].startsWith('_')) {
    const routePath = '/' + pagesMatch[1].replace(/\/index$/, '');
    return { path: routePath || '/', type: 'page' };
  }

  // Middleware
  if (/^middleware\.[jt]sx?$/.test(normalized) || /^src\/middleware\.[jt]sx?$/.test(normalized)) {
    return { path: '/', type: 'middleware' };
  }

  return null;
}

/**
 * Resolve an import source to a workspace-relative file path.
 */
function resolveImportPath(
  fromRelPath: string,
  importSource: string,
  knownFiles: Map<string, SourceFile>,
): string | null {
  // Skip node_modules / bare imports
  if (!importSource.startsWith('.') && !importSource.startsWith('/')) {
    return null;
  }

  const fromDir = dirname(fromRelPath);
  const resolved = join(fromDir, importSource).replace(/\\/g, '/');

  // Try exact match
  if (knownFiles.has(resolved)) return resolved;

  // Try adding extensions
  const extensions = ['.ts', '.tsx', '.js', '.jsx'];
  for (const ext of extensions) {
    const withExt = resolved + ext;
    if (knownFiles.has(withExt)) return withExt;
  }

  // Try index file
  for (const ext of extensions) {
    const indexPath = resolved + '/index' + ext;
    if (knownFiles.has(indexPath)) return indexPath;
  }

  return null;
}
