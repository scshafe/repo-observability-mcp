import { describe, it, expect } from 'vitest';
import { createSymbolGraph } from '../graph/symbol-graph.js';
import { buildGraph, type ParsedFileData } from '../graph/graph-builder.js';
import { search } from './searcher.js';
import { fileId } from '@code-insight/shared';
import type { SourceFile } from '@code-insight/shared';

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

function buildTestGraph() {
  const graph = createSymbolGraph();
  const range = { startLine: 1, startColumn: 0, endLine: 1, endColumn: 30 };

  const files: ParsedFileData[] = [
    {
      sourceFile: makeFile('lib/auth.ts'),
      symbols: [
        { name: 'getCurrentUser', kind: 'function', exportStatus: 'named', range },
        { name: 'requireAuth', kind: 'function', exportStatus: 'named', range },
        { name: 'AuthConfig', kind: 'interface', exportStatus: 'named', range },
      ],
      imports: [],
      exports: [],
    },
    {
      sourceFile: makeFile('lib/db.ts'),
      symbols: [
        { name: 'getDb', kind: 'function', exportStatus: 'named', range },
      ],
      imports: [],
      exports: [],
    },
    {
      sourceFile: makeFile('app/page.tsx'),
      symbols: [
        { name: 'HomePage', kind: 'component', exportStatus: 'default', range },
      ],
      imports: [],
      exports: [],
    },
    {
      sourceFile: makeFile('app/api/users/route.ts'),
      symbols: [
        { name: 'GET', kind: 'function', exportStatus: 'named', range },
      ],
      imports: [],
      exports: [],
    },
  ];

  buildGraph(graph, files);
  return graph;
}

describe('search', () => {
  const graph = buildTestGraph();

  it('finds symbols by name', () => {
    const results = search(graph, 'auth');
    expect(results.length).toBeGreaterThan(0);
    // auth-related results should be ranked first
    const authResults = results.filter((r) => r.name.toLowerCase().includes('auth'));
    expect(authResults.length).toBeGreaterThan(0);
  });

  it('exact match scores highest', () => {
    const results = search(graph, 'getDb');
    expect(results[0].name).toBe('getDb');
  });

  it('finds files by path', () => {
    const results = search(graph, 'auth.ts');
    const fileResults = results.filter((r) => r.type === 'file');
    expect(fileResults.length).toBeGreaterThan(0);
  });

  it('respects limit', () => {
    const results = search(graph, 'a', { limit: 2 });
    expect(results.length).toBeLessThanOrEqual(2);
  });

  it('returns empty for no match', () => {
    const results = search(graph, 'zzzzzznotfound');
    expect(results).toHaveLength(0);
  });

  it('includes metadata in results', () => {
    const results = search(graph, 'getCurrentUser');
    expect(results[0].metadata.kind).toBe('function');
  });

  it('finds routes', () => {
    const results = search(graph, 'users');
    const routeResults = results.filter((r) => r.type === 'route');
    expect(routeResults.length).toBeGreaterThan(0);
  });
});
