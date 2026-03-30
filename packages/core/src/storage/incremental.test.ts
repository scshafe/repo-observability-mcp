import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { CodeInsightEngine } from '../engine.js';
import { resolve, join } from 'node:path';
import { mkdtemp, writeFile, rm, mkdir, copyFile } from 'node:fs/promises';
import { readdirSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';

const FIXTURE_PATH = resolve(__dirname, '../../../../examples/sample-next-app');

describe('incremental re-indexing', () => {
  let workDir: string;
  const cacheDir = '.codeinsight-incr';

  async function copyDir(src: string, dest: string): Promise<void> {
    await mkdir(dest, { recursive: true });
    const entries = readdirSync(src, { withFileTypes: true });
    for (const entry of entries) {
      const srcPath = join(src, entry.name);
      const destPath = join(dest, entry.name);
      if (entry.name === 'node_modules' || entry.name.startsWith('.codeinsight')) continue;
      if (entry.isDirectory()) {
        await copyDir(srcPath, destPath);
      } else {
        await copyFile(srcPath, destPath);
      }
    }
  }

  beforeAll(async () => {
    workDir = await mkdtemp(join(tmpdir(), 'codeinsight-incr-'));
    await copyDir(FIXTURE_PATH, workDir);
  });

  afterAll(async () => {
    await rm(workDir, { recursive: true, force: true });
  });

  it('first index does full parse', async () => {
    const engine = new CodeInsightEngine({
      workspacePath: workDir,
      config: { indexing: { cacheDir } },
    });
    const result = await engine.index();
    expect(result.fromCache).toBe(false);
    expect(result.fileCount).toBeGreaterThanOrEqual(8);
  });

  it('second index with no changes loads from cache', async () => {
    const engine = new CodeInsightEngine({
      workspacePath: workDir,
      config: { indexing: { cacheDir } },
    });
    const result = await engine.index();
    expect(result.fromCache).toBe(true);
  });

  it('modifying a file triggers incremental re-index', async () => {
    // Modify auth.ts
    const authPath = join(workDir, 'lib', 'auth.ts');
    await writeFile(
      authPath,
      `export interface User { id: string; name: string; email: string; }
export function getCurrentUser(): User { return { id: '1', name: 'Updated', email: 'test@test.com' }; }
export function requireAuth(): User { const user = getCurrentUser(); if (!user) throw new Error('Unauthorized'); return user; }
export function isAdmin(): boolean { return false; }
`,
    );

    const engine = new CodeInsightEngine({
      workspacePath: workDir,
      config: { indexing: { cacheDir } },
    });
    const result = await engine.index();
    expect(result.fromCache).toBe(false);

    // New symbol should be findable
    const symResult = await engine.findSymbol({ name: 'isAdmin' });
    expect(symResult.items.length).toBeGreaterThanOrEqual(1);
  });

  it('deleting a file removes its nodes', async () => {
    // Delete utils.ts
    const utilsPath = join(workDir, 'lib', 'utils.ts');
    await rm(utilsPath);

    const engine = new CodeInsightEngine({
      workspacePath: workDir,
      config: { indexing: { cacheDir } },
    });
    const result = await engine.index();
    expect(result.fromCache).toBe(false);

    // slugify and formatDate should no longer be findable
    const symResult = await engine.findSymbol({ name: 'slugify' });
    expect(symResult.items).toHaveLength(0);

    const symResult2 = await engine.findSymbol({ name: 'formatDate' });
    expect(symResult2.items).toHaveLength(0);
  });

  it('adding a new file includes it in the index', async () => {
    await writeFile(
      join(workDir, 'lib', 'logger.ts'),
      'export function log(msg: string): void { console.error(msg); }\n',
    );

    const engine = new CodeInsightEngine({
      workspacePath: workDir,
      config: { indexing: { cacheDir } },
    });
    const result = await engine.index();
    expect(result.fromCache).toBe(false);

    const symResult = await engine.findSymbol({ name: 'log' });
    // Note: 'log' is filtered as a builtin in call extractor but should appear as a symbol
    expect(symResult.items.length).toBeGreaterThanOrEqual(1);
  });
});
