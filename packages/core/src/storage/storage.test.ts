import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createSymbolGraph } from '../graph/symbol-graph.js';
import { saveIndex, loadIndex, restoreGraph, findStaleFiles } from './json-cache.js';
import type { SourceFile } from '@code-insight/shared';

describe('JSON cache', () => {
  let tmpDir: string;

  beforeAll(async () => {
    tmpDir = await mkdtemp(join(tmpdir(), 'codeinsight-cache-'));
  });

  afterAll(async () => {
    await rm(tmpDir, { recursive: true, force: true });
  });

  it('saves and loads index round-trip', async () => {
    const cacheDir = join(tmpDir, '.codeinsight');
    const graph = createSymbolGraph();
    graph.addNode({ id: 'n1', kind: 'file', label: 'test.ts', metadata: {} });
    graph.addNode({ id: 'n2', kind: 'symbol', label: 'foo', metadata: {} });
    graph.addEdge({ id: 'e1', fromId: 'n1', toId: 'n2', kind: 'contains' });

    const files: SourceFile[] = [
      { id: 'f1', path: '/test.ts', relativePath: 'test.ts', language: 'typescript', hash: 'abc', sizeBytes: 100 },
    ];

    await saveIndex(cacheDir, files, graph, 'hash123');
    const loaded = await loadIndex(cacheDir);

    expect(loaded).not.toBeNull();
    expect(loaded!.files).toHaveLength(1);
    expect(loaded!.nodes).toHaveLength(2);
    expect(loaded!.edges).toHaveLength(1);
    expect(loaded!.meta.configHash).toBe('hash123');
  });

  it('restores graph from cache', async () => {
    const cacheDir = join(tmpDir, '.codeinsight2');
    const original = createSymbolGraph();
    original.addNode({ id: 'n1', kind: 'file', label: 'a.ts', metadata: {} });
    original.addNode({ id: 'n2', kind: 'symbol', label: 'hello', metadata: {} });
    original.addEdge({ id: 'e1', fromId: 'n1', toId: 'n2', kind: 'contains' });

    await saveIndex(cacheDir, [], original, 'h');

    const loaded = await loadIndex(cacheDir);
    expect(loaded).not.toBeNull();

    const restored = createSymbolGraph();
    restoreGraph(restored, loaded!);

    expect(restored.nodeCount).toBe(2);
    expect(restored.edgeCount).toBe(1);
    expect(restored.getNode('n1')?.label).toBe('a.ts');
  });

  it('returns null for missing cache', async () => {
    const result = await loadIndex(join(tmpDir, 'nonexistent'));
    expect(result).toBeNull();
  });
});

describe('findStaleFiles', () => {
  const base: SourceFile = {
    id: 'f1',
    path: '/a.ts',
    relativePath: 'a.ts',
    language: 'typescript',
    hash: 'hash1',
    sizeBytes: 100,
  };

  it('detects added files', () => {
    const current = [base, { ...base, id: 'f2', relativePath: 'b.ts', hash: 'hash2' }];
    const cached = [base];
    const result = findStaleFiles(current, cached);
    expect(result.added).toHaveLength(1);
    expect(result.added[0].relativePath).toBe('b.ts');
  });

  it('detects modified files', () => {
    const current = [{ ...base, hash: 'newhash' }];
    const cached = [base];
    const result = findStaleFiles(current, cached);
    expect(result.modified).toHaveLength(1);
  });

  it('detects removed files', () => {
    const current: SourceFile[] = [];
    const cached = [base];
    const result = findStaleFiles(current, cached);
    expect(result.removed).toHaveLength(1);
  });

  it('detects no changes for identical files', () => {
    const result = findStaleFiles([base], [base]);
    expect(result.added).toHaveLength(0);
    expect(result.modified).toHaveLength(0);
    expect(result.removed).toHaveLength(0);
  });
});
