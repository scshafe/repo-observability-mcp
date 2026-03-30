import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createSymbolGraph } from '../graph/symbol-graph.js';
import { restoreGraph } from './json-cache.js';
import { SqliteCache } from './sqlite-cache.js';
import type { SourceFile } from '@code-insight/shared';

describe('SqliteCache', () => {
  let tmpDir: string;
  let cache: SqliteCache;

  beforeAll(async () => {
    tmpDir = await mkdtemp(join(tmpdir(), 'codeinsight-sqlite-'));
    cache = new SqliteCache(tmpDir);
  });

  afterAll(async () => {
    cache.close();
    await rm(tmpDir, { recursive: true, force: true });
  });

  it('saves and loads round-trip', () => {
    const graph = createSymbolGraph();
    graph.addNode({ id: 'f1', kind: 'file', label: 'src/auth.ts', metadata: { language: 'typescript' } });
    graph.addNode({
      id: 's1',
      kind: 'symbol',
      label: 'getCurrentUser',
      fileId: 'f1',
      symbolId: 's1',
      metadata: { symbolKind: 'function', exportStatus: 'named' },
    });
    graph.addEdge({ id: 'e1', fromId: 'f1', toId: 's1', kind: 'contains' });

    const files: SourceFile[] = [
      { id: 'f1', path: '/src/auth.ts', relativePath: 'src/auth.ts', language: 'typescript', hash: 'abc', sizeBytes: 100 },
    ];

    cache.save(files, graph, 'hash123');

    const loaded = cache.load();
    expect(loaded).not.toBeNull();
    expect(loaded!.files).toHaveLength(1);
    expect(loaded!.nodes).toHaveLength(2);
    expect(loaded!.edges).toHaveLength(1);
    expect(loaded!.meta.configHash).toBe('hash123');
  });

  it('restores graph from loaded data', () => {
    const loaded = cache.load();
    expect(loaded).not.toBeNull();

    const restored = createSymbolGraph();
    restoreGraph(restored, loaded!);

    expect(restored.nodeCount).toBe(2);
    expect(restored.edgeCount).toBe(1);
    expect(restored.getNode('f1')?.label).toBe('src/auth.ts');
  });

  it('FTS5 search finds symbols by name', () => {
    const results = cache.ftsSearch('getCurrentUser');
    expect(results.length).toBeGreaterThan(0);
    expect(results[0].name).toBe('getCurrentUser');
    expect(results[0].contentType).toBe('symbol');
  });

  it('FTS5 search finds files by path', () => {
    const results = cache.ftsSearch('auth');
    expect(results.length).toBeGreaterThan(0);
    expect(results.some((r) => r.contentType === 'file')).toBe(true);
  });

  it('FTS5 search respects limit', () => {
    const results = cache.ftsSearch('a', 1);
    expect(results.length).toBeLessThanOrEqual(1);
  });

  it('FTS5 search returns empty for no match', () => {
    const results = cache.ftsSearch('zzzznotfound');
    expect(results).toHaveLength(0);
  });

  it('getMeta returns cache metadata', () => {
    const meta = cache.getMeta();
    expect(meta).not.toBeNull();
    expect(meta!.configHash).toBe('hash123');
    expect(meta!.fileCount).toBe(1);
  });
});

describe('SqliteCache with routes', () => {
  let tmpDir: string;
  let cache: SqliteCache;

  beforeAll(async () => {
    tmpDir = await mkdtemp(join(tmpdir(), 'codeinsight-sqlite-routes-'));
    cache = new SqliteCache(tmpDir);

    const graph = createSymbolGraph();
    graph.addNode({ id: 'f1', kind: 'file', label: 'app/page.tsx', metadata: { language: 'tsx' } });
    graph.addNode({
      id: 'r1',
      kind: 'route',
      label: '/',
      fileId: 'f1',
      metadata: { routePath: '/', routeType: 'page' },
    });
    graph.addEdge({ id: 'e1', fromId: 'f1', toId: 'r1', kind: 'exposes_route' });

    cache.save([], graph, 'hash');
  });

  afterAll(async () => {
    cache.close();
    await rm(tmpDir, { recursive: true, force: true });
  });

  it('FTS5 search finds routes', () => {
    const results = cache.ftsSearch('page');
    expect(results.length).toBeGreaterThan(0);
  });
});
