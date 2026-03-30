import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { CodeInsightEngine } from '../engine.js';
import { SummaryCache } from './summary-cache.js';
import { packFileContext, packSymbolContext } from './context-packer.js';
import { createSymbolGraph } from '../graph/symbol-graph.js';
import { buildGraph, type ParsedFileData } from '../graph/graph-builder.js';
import { resolve } from 'node:path';
import { rm } from 'node:fs/promises';
import { fileId } from '@code-insight/shared';
import type { SourceFile } from '@code-insight/shared';

const FIXTURE_PATH = resolve(__dirname, '../../../../examples/sample-next-app');

describe('SummaryCache', () => {
  it('stores and retrieves summaries', () => {
    const cache = new SummaryCache();
    cache.set('key1', 'summary text');
    expect(cache.get('key1')).toBe('summary text');
  });

  it('returns null for cache miss', () => {
    const cache = new SummaryCache();
    expect(cache.get('nonexistent')).toBeNull();
  });

  it('generates deterministic cache keys', () => {
    const key1 = SummaryCache.cacheKey('file:auth.ts', 100);
    const key2 = SummaryCache.cacheKey('file:auth.ts', 100);
    expect(key1).toBe(key2);
  });

  it('generates different keys for different inputs', () => {
    const key1 = SummaryCache.cacheKey('file:auth.ts', 100);
    const key2 = SummaryCache.cacheKey('file:db.ts', 100);
    expect(key1).not.toBe(key2);
  });

  it('clears cache', () => {
    const cache = new SummaryCache();
    cache.set('k', 'v');
    expect(cache.size).toBe(1);
    cache.clear();
    expect(cache.size).toBe(0);
  });
});

describe('context packer', () => {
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

  it('packs file context with symbols and dependencies', () => {
    const graph = createSymbolGraph();
    const range = { startLine: 1, startColumn: 0, endLine: 1, endColumn: 30 };
    const files: ParsedFileData[] = [
      {
        sourceFile: makeFile('lib/auth.ts'),
        symbols: [
          { name: 'getCurrentUser', kind: 'function', exportStatus: 'named', range },
        ],
        imports: [],
        exports: [],
      },
      {
        sourceFile: makeFile('app/page.tsx'),
        symbols: [],
        imports: [
          { source: '../lib/auth', specifiers: [{ name: 'getCurrentUser', isDefault: false, isNamespace: false }], isTypeOnly: false, isDynamic: false, range },
        ],
        exports: [],
      },
    ];
    buildGraph(graph, files);

    const ctx = packFileContext(graph, 'lib/auth.ts');
    expect(ctx).not.toBeNull();
    expect(ctx!.symbols.length).toBeGreaterThanOrEqual(1);
    expect(ctx!.dependencies.length).toBeGreaterThanOrEqual(1);
  });

  it('packs symbol context with callers', () => {
    const graph = createSymbolGraph();
    graph.addNode({ id: 's1', kind: 'symbol', label: 'foo', fileId: 'f1', metadata: { symbolKind: 'function' } });
    graph.addNode({ id: 's2', kind: 'symbol', label: 'bar', fileId: 'f1', metadata: { symbolKind: 'function' } });
    graph.addNode({ id: 'f1', kind: 'file', label: 'test.ts', metadata: {} });
    graph.addEdge({ id: 'e1', fromId: 's2', toId: 's1', kind: 'calls' });

    const ctx = packSymbolContext(graph, 'foo');
    expect(ctx).not.toBeNull();
    expect(ctx!.dependencies.length).toBeGreaterThanOrEqual(1);
  });

  it('returns null for nonexistent file', () => {
    const graph = createSymbolGraph();
    expect(packFileContext(graph, 'nonexistent.ts')).toBeNull();
  });
});

describe('summarize integration', () => {
  let engine: CodeInsightEngine;

  beforeAll(async () => {
    await rm(resolve(FIXTURE_PATH, '.codeinsight-summarize'), { recursive: true, force: true });
    engine = new CodeInsightEngine({
      workspacePath: FIXTURE_PATH,
      config: { indexing: { cacheDir: '.codeinsight-summarize' } },
    });
    await engine.index();
  });

  afterAll(async () => {
    await rm(resolve(FIXTURE_PATH, '.codeinsight-summarize'), { recursive: true, force: true });
  });

  it('summarizes a file', async () => {
    const result = await engine.summarizeFile('lib/auth.ts');
    expect(result).not.toBeNull();
    expect(result!.filePath).toBe('lib/auth.ts');
    expect(result!.description).toContain('auth.ts');
    expect(result!.symbols.length).toBeGreaterThan(0);
    expect(result!.exports.length).toBeGreaterThan(0);
    expect(result!.dependents).toBeGreaterThan(0);
  });

  it('summarizes a symbol', async () => {
    const result = await engine.summarizeSymbol('getCurrentUser');
    expect(result).not.toBeNull();
    expect(result!.name).toBe('getCurrentUser');
    expect(result!.kind).toBe('function');
    expect(result!.description).toContain('getCurrentUser');
  });

  it('summarizes a route', async () => {
    const result = await engine.summarizeRoute('/dashboard');
    expect(result).not.toBeNull();
    expect(result!.path).toBe('/dashboard');
    expect(result!.description).toContain('page');
  });

  it('returns null for nonexistent file', async () => {
    const result = await engine.summarizeFile('nonexistent.ts');
    expect(result).toBeNull();
  });

  it('returns null for nonexistent symbol', async () => {
    const result = await engine.summarizeSymbol('nonexistentSymbol');
    expect(result).toBeNull();
  });

  it('cache hit returns same result', async () => {
    const first = await engine.summarizeFile('lib/auth.ts');
    const second = await engine.summarizeFile('lib/auth.ts');
    expect(first).toEqual(second);
  });

  it('produces stable output for same input', async () => {
    const a = await engine.summarizeFile('lib/db.ts');
    const b = await engine.summarizeFile('lib/db.ts');
    expect(a!.description).toBe(b!.description);
  });
});
