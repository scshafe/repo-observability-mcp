/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { JsonStorageBackend } from './json-backend.js';
import { SqliteStorageBackend } from './sqlite-backend.js';
import { LocalArtifactStore } from './s3-artifact-store.js';
import { createStorageBackend, createArtifactStore } from './backend-factory.js';
import { createSymbolGraph } from '../graph/symbol-graph.js';
import type { SourceFile } from '@code-insight/shared';

describe('StorageBackend interface', () => {
  let tmpDir: string;

  beforeAll(async () => {
    tmpDir = await mkdtemp(join(tmpdir(), 'codeinsight-backend-'));
  });

  afterAll(async () => {
    await rm(tmpDir, { recursive: true, force: true });
  });

  async function testBackend(name: string, createBackend: () => import('./backend.js').StorageBackend) {
    describe(name, () => {
      it('save and load round-trip', async () => {
        const backend = createBackend();
        const graph = createSymbolGraph();
        graph.addNode({ id: 'f1', kind: 'file', label: 'test.ts', metadata: {} });
        graph.addNode({ id: 's1', kind: 'symbol', label: 'foo', metadata: { symbolKind: 'function' } });
        graph.addEdge({ id: 'e1', fromId: 'f1', toId: 's1', kind: 'contains' });

        const files: SourceFile[] = [
          { id: 'f1', path: '/test.ts', relativePath: 'test.ts', language: 'typescript', hash: 'abc', sizeBytes: 100 },
        ];

        await backend.save(files, graph, 'hash1');
        const loaded = await backend.load();

        expect(loaded).not.toBeNull();
        expect(loaded!.files).toHaveLength(1);
        expect(loaded!.nodes).toHaveLength(2);
        expect(loaded!.edges).toHaveLength(1);
        expect(loaded!.meta.configHash).toBe('hash1');

        await backend.close();
      });

      it('getMeta returns metadata', async () => {
        const backend = createBackend();
        const graph = createSymbolGraph();
        const files: SourceFile[] = [];

        await backend.save(files, graph, 'meta-test');
        const meta = await backend.getMeta();

        expect(meta).not.toBeNull();
        expect(meta!.configHash).toBe('meta-test');

        await backend.close();
      });
    });
  }

  testBackend('JsonStorageBackend', () => new JsonStorageBackend(join(tmpDir, 'json-' + Date.now())));
  testBackend('SqliteStorageBackend', () => new SqliteStorageBackend(join(tmpDir, 'sqlite-' + Date.now())));
});

describe('backend factory', () => {
  it('creates json backend by default', () => {
    const backend = createStorageBackend(
      { storage: { backend: 'json' } } as any,
      '/tmp/test',
    );
    expect(backend.name).toBe('json');
  });

  it('creates sqlite backend', () => {
    const backend = createStorageBackend(
      { storage: { backend: 'sqlite' } } as any,
      '/tmp/test',
    );
    expect(backend.name).toBe('sqlite');
  });

  it('falls back to json for postgres without connection string', () => {
    const original = process.env.DATABASE_URL;
    delete process.env.DATABASE_URL;

    const backend = createStorageBackend(
      { storage: { backend: 'postgres', postgres: {} } } as any,
      '/tmp/test',
    );
    expect(backend.name).toBe('json');

    if (original) process.env.DATABASE_URL = original;
  });
});

describe('LocalArtifactStore', () => {
  it('put and get round-trip', async () => {
    const store = new LocalArtifactStore();
    await store.put('key1', 'data1');
    const result = await store.get('key1');
    expect(result?.toString()).toBe('data1');
  });

  it('returns null for missing key', async () => {
    const store = new LocalArtifactStore();
    expect(await store.get('missing')).toBeNull();
  });

  it('deletes keys', async () => {
    const store = new LocalArtifactStore();
    await store.put('key1', 'data1');
    await store.delete('key1');
    expect(await store.get('key1')).toBeNull();
  });

  it('lists keys with prefix', async () => {
    const store = new LocalArtifactStore();
    await store.put('graphs/a', 'data');
    await store.put('graphs/b', 'data');
    await store.put('other/c', 'data');

    const all = await store.list();
    expect(all).toHaveLength(3);

    const graphs = await store.list('graphs/');
    expect(graphs).toHaveLength(2);
  });

  it('creates artifact store from config', () => {
    const store = createArtifactStore(
      { storage: { artifacts: { backend: 'local' } } } as any,
    );
    expect(store.name).toBe('local');
  });
});
