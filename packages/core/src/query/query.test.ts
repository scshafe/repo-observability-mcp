import { describe, it, expect } from 'vitest';
import { createSymbolGraph } from '../graph/symbol-graph.js';
import { buildGraph, type ParsedFileData } from '../graph/graph-builder.js';
import { findSymbol } from './find-symbol.js';
import { findReferences } from './find-references.js';
import { findRoutes } from './find-routes.js';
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
      sourceFile: makeFile('app/dashboard/page.tsx'),
      symbols: [
        { name: 'DashboardPage', kind: 'component', exportStatus: 'default', range },
      ],
      imports: [
        { source: '../../lib/auth', specifiers: [{ name: 'getCurrentUser', isDefault: false, isNamespace: false }], isTypeOnly: false, isDynamic: false, range },
      ],
      exports: [],
    },
    {
      sourceFile: makeFile('components/header.tsx'),
      symbols: [
        { name: 'Header', kind: 'component', exportStatus: 'named', range },
      ],
      imports: [
        { source: '../lib/auth', specifiers: [{ name: 'getCurrentUser', isDefault: false, isNamespace: false }], isTypeOnly: false, isDynamic: false, range },
      ],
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
      imports: [
        { source: '../../../lib/db', specifiers: [{ name: 'getDb', isDefault: false, isNamespace: false }], isTypeOnly: false, isDynamic: false, range },
      ],
      exports: [],
    },
  ];

  buildGraph(graph, files);
  return graph;
}

describe('findSymbol', () => {
  const graph = buildTestGraph();

  it('finds symbol by exact name', () => {
    const result = findSymbol(graph, { name: 'getCurrentUser' });
    expect(result.items).toHaveLength(1);
    expect(result.items[0].name).toBe('getCurrentUser');
    expect(result.items[0].filePath).toBe('lib/auth.ts');
  });

  it('finds symbol case-insensitively', () => {
    const result = findSymbol(graph, { name: 'getcurrentuser' });
    expect(result.items).toHaveLength(1);
  });

  it('returns empty for non-existent symbol', () => {
    const result = findSymbol(graph, { name: 'doesNotExist' });
    expect(result.items).toHaveLength(0);
  });

  it('filters by kind', () => {
    const result = findSymbol(graph, { name: 'Header', kind: 'component' });
    expect(result.items).toHaveLength(1);
    expect(result.items[0].kind).toBe('component');
  });

  it('finds multiple matches for prefix', () => {
    const result = findSymbol(graph, { name: 'get' });
    expect(result.items.length).toBeGreaterThanOrEqual(2); // getCurrentUser, getDb
  });
});

describe('findReferences', () => {
  const graph = buildTestGraph();

  it('finds files importing a symbol', () => {
    const result = findReferences(graph, { symbolName: 'getCurrentUser' });
    expect(result.items.length).toBeGreaterThanOrEqual(2);
    const fromFiles = result.items.map((r) => r.fromFile);
    expect(fromFiles).toContain('app/dashboard/page.tsx');
    expect(fromFiles).toContain('components/header.tsx');
  });

  it('returns empty for symbol in unimported file', () => {
    // getDb is only in lib/db.ts; only api/users/route.ts imports it
    const result = findReferences(graph, { symbolName: 'HomePage' });
    // HomePage is in app/page.tsx which nothing imports
    expect(result.items).toHaveLength(0);
  });
});

describe('findRoutes', () => {
  const graph = buildTestGraph();

  it('finds all routes', () => {
    const result = findRoutes(graph);
    expect(result.items.length).toBeGreaterThanOrEqual(3);
  });

  it('finds routes by pattern', () => {
    const result = findRoutes(graph, 'dashboard');
    expect(result.items).toHaveLength(1);
    expect(result.items[0].path).toBe('/dashboard');
  });

  it('includes route metadata', () => {
    const result = findRoutes(graph);
    const apiRoute = result.items.find((r) => r.type === 'api');
    expect(apiRoute).toBeDefined();
    expect(apiRoute?.httpMethods).toBeDefined();
  });
});
