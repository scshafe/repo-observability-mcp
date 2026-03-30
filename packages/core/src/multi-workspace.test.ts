import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { MultiWorkspaceManager } from './multi-workspace.js';
import { resolve } from 'node:path';
import { rm } from 'node:fs/promises';

const FIXTURE_PATH = resolve(__dirname, '../../../examples/sample-next-app');

describe('MultiWorkspaceManager', () => {
  afterAll(async () => {
    await rm(resolve(FIXTURE_PATH, '.codeinsight-mw1'), { recursive: true, force: true });
    await rm(resolve(FIXTURE_PATH, '.codeinsight-mw2'), { recursive: true, force: true });
  });

  it('adds and retrieves workspaces', () => {
    const manager = new MultiWorkspaceManager();
    manager.add('ws1', FIXTURE_PATH, { config: { indexing: { cacheDir: '.codeinsight-mw1' } } });
    expect(manager.size).toBe(1);
    expect(manager.get('ws1')).toBeDefined();
  });

  it('throws on duplicate workspace ID', () => {
    const manager = new MultiWorkspaceManager();
    manager.add('ws1', FIXTURE_PATH);
    expect(() => manager.add('ws1', FIXTURE_PATH)).toThrow();
  });

  it('removes workspaces', () => {
    const manager = new MultiWorkspaceManager();
    manager.add('ws1', FIXTURE_PATH);
    expect(manager.remove('ws1')).toBe(true);
    expect(manager.size).toBe(0);
  });

  it('lists all workspaces', () => {
    const manager = new MultiWorkspaceManager();
    manager.add('ws1', FIXTURE_PATH, { config: { indexing: { cacheDir: '.codeinsight-mw1' } } });
    manager.add('ws2', FIXTURE_PATH, { config: { indexing: { cacheDir: '.codeinsight-mw2' } } });
    const list = manager.list();
    expect(list).toHaveLength(2);
    expect(list.map((w) => w.id)).toContain('ws1');
    expect(list.map((w) => w.id)).toContain('ws2');
  });

  it('indexes a single workspace', async () => {
    const manager = new MultiWorkspaceManager();
    manager.add('ws1', FIXTURE_PATH, { config: { indexing: { cacheDir: '.codeinsight-mw1' } } });

    const result = await manager.index('ws1');
    expect(result.fileCount).toBeGreaterThan(0);

    const entry = manager.list().find((w) => w.id === 'ws1');
    expect(entry?.status).not.toBeNull();
    expect(entry?.lastError).toBeNull();
  });

  it('indexes all workspaces', async () => {
    const manager = new MultiWorkspaceManager();
    manager.add('ws1', FIXTURE_PATH, { config: { indexing: { cacheDir: '.codeinsight-mw1' } } });
    manager.add('ws2', FIXTURE_PATH, { config: { indexing: { cacheDir: '.codeinsight-mw2' } } });

    const results = await manager.indexAll();
    expect(results.size).toBe(2);

    for (const [, result] of results) {
      expect(result.fileCount).toBeGreaterThan(0);
    }
  });

  it('returns undefined for nonexistent workspace', () => {
    const manager = new MultiWorkspaceManager();
    expect(manager.get('nonexistent')).toBeUndefined();
  });
});
