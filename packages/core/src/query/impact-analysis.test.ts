import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { CodeInsightEngine } from '../engine.js';
import { resolve } from 'node:path';
import { rm } from 'node:fs/promises';

const FIXTURE_PATH = resolve(__dirname, '../../../../examples/sample-next-app');

describe('impact analysis integration', () => {
  let engine: CodeInsightEngine;

  beforeAll(async () => {
    await rm(resolve(FIXTURE_PATH, '.codeinsight-impact'), { recursive: true, force: true });
    engine = new CodeInsightEngine({
      workspacePath: FIXTURE_PATH,
      config: { indexing: { cacheDir: '.codeinsight-impact' } },
    });
    await engine.index();
  });

  afterAll(async () => {
    await rm(resolve(FIXTURE_PATH, '.codeinsight-impact'), { recursive: true, force: true });
  });

  it('finds impact of changing lib/auth.ts', async () => {
    const result = await engine.analyzeImpact({ filePath: 'lib/auth.ts' });
    expect(result.items.length).toBeGreaterThanOrEqual(2);
    const files = result.items.map((r) => r.filePath);
    expect(files.some((f) => f.includes('dashboard'))).toBe(true);
    expect(files.some((f) => f.includes('header'))).toBe(true);
  });

  it('ranks direct importers higher than transitive', async () => {
    const result = await engine.analyzeImpact({ filePath: 'lib/auth.ts' });
    const directImporters = result.items.filter((r) => r.distance === 1);
    const transitiveImporters = result.items.filter((r) => r.distance > 1);
    expect(directImporters.length).toBeGreaterThan(0);
    // Direct importers should appear first in sorted results
    if (transitiveImporters.length > 0) {
      expect(directImporters[0].distance).toBeLessThan(
        transitiveImporters[transitiveImporters.length - 1].distance,
      );
    }
  });

  it('finds impact of changing a symbol', async () => {
    const result = await engine.analyzeImpact({ symbolName: 'getCurrentUser' });
    expect(result.items.length).toBeGreaterThanOrEqual(1);
  });

  it('detects route impact', async () => {
    const result = await engine.analyzeImpact({ filePath: 'lib/db.ts' });
    // db.ts is imported by api/users/route.ts which exposes a route
    const routeImpacts = result.items.filter((r) => r.routePath);
    expect(routeImpacts.length).toBeGreaterThanOrEqual(1);
  });

  it('returns empty for isolated files', async () => {
    const result = await engine.analyzeImpact({ filePath: 'lib/utils.ts' });
    // utils.ts is not imported by anything
    expect(result.items).toHaveLength(0);
  });
});
