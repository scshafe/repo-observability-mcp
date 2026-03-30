import { describe, it, expect } from 'vitest';
import { createSymbolGraph } from './symbol-graph.js';
import { buildGraph, type ParsedFileData } from './graph-builder.js';
import type { SourceFile } from '@code-insight/shared';
import { fileId } from '@code-insight/shared';

describe('createSymbolGraph', () => {
  it('stores and retrieves nodes', () => {
    const graph = createSymbolGraph();
    graph.addNode({ id: 'n1', kind: 'file', label: 'test.ts', metadata: {} });
    expect(graph.getNode('n1')).toBeDefined();
    expect(graph.nodeCount).toBe(1);
  });

  it('stores and retrieves edges', () => {
    const graph = createSymbolGraph();
    graph.addNode({ id: 'n1', kind: 'file', label: 'a.ts', metadata: {} });
    graph.addNode({ id: 'n2', kind: 'file', label: 'b.ts', metadata: {} });
    graph.addEdge({ id: 'e1', fromId: 'n1', toId: 'n2', kind: 'imports' });
    expect(graph.getEdge('e1')).toBeDefined();
    expect(graph.edgeCount).toBe(1);
  });

  it('queries edges from a node', () => {
    const graph = createSymbolGraph();
    graph.addNode({ id: 'n1', kind: 'file', label: 'a.ts', metadata: {} });
    graph.addNode({ id: 'n2', kind: 'file', label: 'b.ts', metadata: {} });
    graph.addEdge({ id: 'e1', fromId: 'n1', toId: 'n2', kind: 'imports' });
    expect(graph.getEdgesFrom('n1')).toHaveLength(1);
    expect(graph.getEdgesTo('n2')).toHaveLength(1);
  });

  it('queries nodes by kind', () => {
    const graph = createSymbolGraph();
    graph.addNode({ id: 'n1', kind: 'file', label: 'a.ts', metadata: {} });
    graph.addNode({ id: 'n2', kind: 'symbol', label: 'foo', metadata: {} });
    expect(graph.getNodesByKind('file')).toHaveLength(1);
    expect(graph.getNodesByKind('symbol')).toHaveLength(1);
  });

  it('queries nodes by label', () => {
    const graph = createSymbolGraph();
    graph.addNode({ id: 'n1', kind: 'symbol', label: 'getCurrentUser', metadata: {} });
    expect(graph.getNodesByLabel('getcurrentuser')).toHaveLength(1); // case insensitive
  });

  it('removes nodes and connected edges', () => {
    const graph = createSymbolGraph();
    graph.addNode({ id: 'n1', kind: 'file', label: 'a.ts', metadata: {} });
    graph.addNode({ id: 'n2', kind: 'file', label: 'b.ts', metadata: {} });
    graph.addEdge({ id: 'e1', fromId: 'n1', toId: 'n2', kind: 'imports' });
    graph.removeNode('n1');
    expect(graph.nodeCount).toBe(1);
    expect(graph.edgeCount).toBe(0);
  });

  it('clears all data', () => {
    const graph = createSymbolGraph();
    graph.addNode({ id: 'n1', kind: 'file', label: 'a.ts', metadata: {} });
    graph.addEdge({ id: 'e1', fromId: 'n1', toId: 'n1', kind: 'contains' });
    graph.clear();
    expect(graph.nodeCount).toBe(0);
    expect(graph.edgeCount).toBe(0);
  });
});

describe('buildGraph', () => {
  function makeFile(relPath: string): SourceFile {
    return {
      id: fileId(relPath),
      path: `/workspace/${relPath}`,
      relativePath: relPath,
      language: 'typescript',
      hash: 'abc',
      sizeBytes: 100,
    };
  }

  it('creates file nodes', () => {
    const graph = createSymbolGraph();
    const files: ParsedFileData[] = [
      { sourceFile: makeFile('src/index.ts'), symbols: [], imports: [], exports: [] },
    ];
    buildGraph(graph, files);
    expect(graph.getNodesByKind('file')).toHaveLength(1);
  });

  it('creates symbol nodes with contains edges', () => {
    const graph = createSymbolGraph();
    const files: ParsedFileData[] = [
      {
        sourceFile: makeFile('src/auth.ts'),
        symbols: [
          { name: 'getCurrentUser', kind: 'function', exportStatus: 'named', range: { startLine: 1, startColumn: 0, endLine: 1, endColumn: 30 } },
        ],
        imports: [],
        exports: [],
      },
    ];
    buildGraph(graph, files);
    expect(graph.getNodesByKind('symbol')).toHaveLength(1);
    const containsEdges = graph.getEdgesByKind('contains');
    expect(containsEdges).toHaveLength(1);
  });

  it('creates import edges between files', () => {
    const graph = createSymbolGraph();
    const files: ParsedFileData[] = [
      {
        sourceFile: makeFile('src/index.ts'),
        symbols: [],
        imports: [
          { source: './auth', specifiers: [{ name: 'getCurrentUser', isDefault: false, isNamespace: false }], isTypeOnly: false, isDynamic: false, range: { startLine: 1, startColumn: 0, endLine: 1, endColumn: 40 } },
        ],
        exports: [],
      },
      { sourceFile: makeFile('src/auth.ts'), symbols: [], imports: [], exports: [] },
    ];
    buildGraph(graph, files);
    const importEdges = graph.getEdgesByKind('imports');
    expect(importEdges).toHaveLength(1);
  });

  it('detects Next.js routes by file path', () => {
    const graph = createSymbolGraph();
    const files: ParsedFileData[] = [
      { sourceFile: makeFile('app/page.tsx'), symbols: [], imports: [], exports: [] },
      { sourceFile: makeFile('app/dashboard/page.tsx'), symbols: [], imports: [], exports: [] },
      { sourceFile: makeFile('app/api/users/route.ts'), symbols: [], imports: [], exports: [] },
    ];
    buildGraph(graph, files);
    const routeNodes = graph.getNodesByKind('route');
    expect(routeNodes.length).toBeGreaterThanOrEqual(3);
    const routePaths = routeNodes.map((n) => n.metadata.routePath);
    expect(routePaths).toContain('/');
    expect(routePaths).toContain('/dashboard');
  });

  it('skips bare module imports', () => {
    const graph = createSymbolGraph();
    const files: ParsedFileData[] = [
      {
        sourceFile: makeFile('src/index.ts'),
        symbols: [],
        imports: [
          { source: 'react', specifiers: [], isTypeOnly: false, isDynamic: false, range: { startLine: 1, startColumn: 0, endLine: 1, endColumn: 20 } },
        ],
        exports: [],
      },
    ];
    buildGraph(graph, files);
    const importEdges = graph.getEdgesByKind('imports');
    expect(importEdges).toHaveLength(0);
  });

  it('resolves imports with index files', () => {
    const graph = createSymbolGraph();
    const files: ParsedFileData[] = [
      {
        sourceFile: makeFile('src/app.ts'),
        symbols: [],
        imports: [
          { source: './lib', specifiers: [], isTypeOnly: false, isDynamic: false, range: { startLine: 1, startColumn: 0, endLine: 1, endColumn: 20 } },
        ],
        exports: [],
      },
      { sourceFile: makeFile('src/lib/index.ts'), symbols: [], imports: [], exports: [] },
    ];
    buildGraph(graph, files);
    const importEdges = graph.getEdgesByKind('imports');
    expect(importEdges).toHaveLength(1);
  });
});
