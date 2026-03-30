import { describe, it, expect, beforeAll } from 'vitest';
import { CodeInsightEngine } from './engine.js';
import { resolve } from 'node:path';
import { rm } from 'node:fs/promises';

const FIXTURE_PATH = resolve(__dirname, '../../../examples/sample-next-app');
const CACHE_DIR = resolve(FIXTURE_PATH, '.codeinsight');

describe('CodeInsightEngine integration', () => {
  let engine: CodeInsightEngine;

  beforeAll(async () => {
    // Clean cache
    await rm(CACHE_DIR, { recursive: true, force: true });
    engine = new CodeInsightEngine({ workspacePath: FIXTURE_PATH });
  });

  describe('index', () => {
    it('indexes the sample app successfully', async () => {
      const result = await engine.index();
      expect(result.fileCount).toBeGreaterThanOrEqual(8);
      expect(result.symbolCount).toBeGreaterThan(0);
      expect(result.edgeCount).toBeGreaterThan(0);
      expect(result.routeCount).toBeGreaterThanOrEqual(3);
      expect(result.fromCache).toBe(false);
    });

    it('uses cache on second run', async () => {
      const engine2 = new CodeInsightEngine({ workspacePath: FIXTURE_PATH });
      const result = await engine2.index();
      expect(result.fromCache).toBe(true);
    });
  });

  describe('findSymbol', () => {
    it('finds getCurrentUser in lib/auth.ts', async () => {
      const result = await engine.findSymbol({ name: 'getCurrentUser' });
      expect(result.items.length).toBeGreaterThanOrEqual(1);
      expect(result.items[0].name).toBe('getCurrentUser');
      expect(result.items[0].filePath).toContain('lib/auth.ts');
      expect(result.items[0].kind).toBe('function');
    });

    it('finds components', async () => {
      const result = await engine.findSymbol({ name: 'Header', kind: 'component' });
      expect(result.items.length).toBeGreaterThanOrEqual(1);
    });

    it('finds interfaces', async () => {
      const result = await engine.findSymbol({ name: 'User', kind: 'interface' });
      expect(result.items.length).toBeGreaterThanOrEqual(1);
    });
  });

  describe('findReferences', () => {
    it('finds files importing getCurrentUser', async () => {
      const result = await engine.findReferences({ symbolName: 'getCurrentUser' });
      expect(result.items.length).toBeGreaterThanOrEqual(2);
      const fromFiles = result.items.map((r) => r.fromFile);
      expect(fromFiles.some((f) => f.includes('dashboard'))).toBe(true);
      expect(fromFiles.some((f) => f.includes('header'))).toBe(true);
    });
  });

  describe('findRoutes', () => {
    it('finds all routes', async () => {
      const result = await engine.findRoutes();
      expect(result.items.length).toBeGreaterThanOrEqual(3);
      const paths = result.items.map((r) => r.path);
      expect(paths).toContain('/');
      expect(paths.some((p) => p.includes('dashboard'))).toBe(true);
    });

    it('finds API routes', async () => {
      const result = await engine.findRoutes();
      const apiRoutes = result.items.filter((r) => r.type === 'api');
      expect(apiRoutes.length).toBeGreaterThanOrEqual(1);
    });
  });

  describe('search', () => {
    it('finds auth-related items', async () => {
      const results = await engine.search('auth');
      expect(results.length).toBeGreaterThan(0);
      expect(results.some((r) => r.name.toLowerCase().includes('auth'))).toBe(true);
    });

    it('finds by partial name', async () => {
      const results = await engine.search('getDb');
      expect(results.length).toBeGreaterThan(0);
      expect(results[0].name).toBe('getDb');
    });
  });

  describe('getStatus', () => {
    it('returns workspace status', async () => {
      const status = await engine.getStatus();
      expect(status.rootPath).toBe(FIXTURE_PATH);
      expect(status.fileCount).toBeGreaterThan(0);
      expect(status.symbolCount).toBeGreaterThan(0);
    });
  });
});
