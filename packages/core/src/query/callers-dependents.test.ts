import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { CodeInsightEngine } from '../engine.js';
import { resolve } from 'node:path';
import { rm } from 'node:fs/promises';

const FIXTURE_PATH = resolve(__dirname, '../../../../examples/sample-next-app');

describe('findCallers integration', () => {
  let engine: CodeInsightEngine;

  beforeAll(async () => {
    // Use a unique cache dir to avoid conflicts with parallel test files
    await rm(resolve(FIXTURE_PATH, '.codeinsight-callers'), { recursive: true, force: true });
    engine = new CodeInsightEngine({
      workspacePath: FIXTURE_PATH,
      config: { indexing: { cacheDir: '.codeinsight-callers' } },
    });
    await engine.index();
  });

  afterAll(async () => {
    await rm(resolve(FIXTURE_PATH, '.codeinsight-callers'), { recursive: true, force: true });
  });

  it('finds callers of getCurrentUser', async () => {
    const result = await engine.findCallers({ symbolName: 'getCurrentUser' });
    // getCurrentUser is called inside Header component and DashboardPage
    expect(result.items.length).toBeGreaterThanOrEqual(1);
  });

  it('finds callers of getDb', async () => {
    const result = await engine.findCallers({ symbolName: 'getDb' });
    // getDb is called inside the GET handler in route.ts
    expect(result.items.length).toBeGreaterThanOrEqual(1);
  });

  it('returns empty for uncalled symbols', async () => {
    const result = await engine.findCallers({ symbolName: 'slugify' });
    expect(result.items).toHaveLength(0);
  });
});

describe('findDependents integration', () => {
  let engine: CodeInsightEngine;

  beforeAll(async () => {
    await rm(resolve(FIXTURE_PATH, '.codeinsight-deps'), { recursive: true, force: true });
    engine = new CodeInsightEngine({
      workspacePath: FIXTURE_PATH,
      config: { indexing: { cacheDir: '.codeinsight-deps' } },
    });
    await engine.index();
  });

  afterAll(async () => {
    await rm(resolve(FIXTURE_PATH, '.codeinsight-deps'), { recursive: true, force: true });
  });

  it('finds dependents of lib/auth.ts', async () => {
    const result = await engine.findDependents('lib/auth.ts');
    expect(result.items.length).toBeGreaterThanOrEqual(2);
    const files = result.items.map((r) => r.filePath);
    expect(files.some((f) => f.includes('dashboard'))).toBe(true);
    expect(files.some((f) => f.includes('header'))).toBe(true);
  });

  it('includes distance in results', async () => {
    const result = await engine.findDependents('lib/auth.ts');
    expect(result.items.length).toBeGreaterThan(0);
    expect(result.items[0].distance).toBe(1);
  });

  it('finds transitive dependents', async () => {
    const result = await engine.findDependents('lib/auth.ts');
    // auth.ts is imported by header and dashboard directly,
    // and page.tsx imports header (transitive)
    expect(result.items.length).toBeGreaterThanOrEqual(2);
  });

  it('returns empty for leaf files', async () => {
    const result = await engine.findDependents('lib/utils.ts');
    expect(result.items).toHaveLength(0);
  });
});
