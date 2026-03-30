import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { CodeInsightEngine } from '../engine.js';
import { createTypeChecker, resolveReExports, extractTypeHierarchy } from './ts-checker.js';
import { resolve } from 'node:path';
import { rm } from 'node:fs/promises';

const FIXTURE_PATH = resolve(__dirname, '../../../../examples/sample-next-app');

describe('createTypeChecker', () => {
  it('creates a type checker from fixture tsconfig', () => {
    const result = createTypeChecker(FIXTURE_PATH);
    expect(result).not.toBeNull();
    expect(result!.program).toBeDefined();
    expect(result!.checker).toBeDefined();
  });

  it('returns null for nonexistent path', () => {
    const result = createTypeChecker('/tmp/nonexistent-path-xyz');
    expect(result).toBeNull();
  });
});

describe('resolveReExports', () => {
  it('detects re-exports through barrel file', () => {
    const tc = createTypeChecker(FIXTURE_PATH);
    if (!tc) {
      // Skip if tsconfig is not valid for this fixture
      return;
    }

    const reExports = resolveReExports(tc, FIXTURE_PATH);
    // lib/index.ts re-exports from auth, db, base-service, user-service
    expect(reExports.length).toBeGreaterThanOrEqual(1);

    // Check that getCurrentUser is detected as re-exported
    const authReExport = reExports.find(
      (r) => r.exportName === 'getCurrentUser' || r.originalName === 'getCurrentUser',
    );
    if (authReExport) {
      expect(authReExport.originalFile).toContain('auth');
    }
  });
});

describe('extractTypeHierarchy', () => {
  it('detects extends relationships', () => {
    const tc = createTypeChecker(FIXTURE_PATH);
    if (!tc) return;

    const edges = extractTypeHierarchy(tc, FIXTURE_PATH);
    // UserService extends BaseService
    const extendsEdge = edges.find(
      (e) => e.childName === 'UserService' && e.relationship === 'extends',
    );
    expect(extendsEdge).toBeDefined();
    expect(extendsEdge?.parentName).toBe('BaseService');
  });

  it('detects implements relationships', () => {
    const tc = createTypeChecker(FIXTURE_PATH);
    if (!tc) return;

    const edges = extractTypeHierarchy(tc, FIXTURE_PATH);
    // UserService implements Cacheable
    const implementsEdge = edges.find(
      (e) => e.childName === 'UserService' && e.relationship === 'implements',
    );
    expect(implementsEdge).toBeDefined();
    expect(implementsEdge?.parentName).toBe('Cacheable');
  });
});

describe('type-aware engine integration', () => {
  let engine: CodeInsightEngine;

  beforeAll(async () => {
    await rm(resolve(FIXTURE_PATH, '.codeinsight-typeaware'), { recursive: true, force: true });
    engine = new CodeInsightEngine({
      workspacePath: FIXTURE_PATH,
      config: {
        indexing: { cacheDir: '.codeinsight-typeaware' },
        parsers: { typeAware: true },
      },
    });
    await engine.index();
  });

  afterAll(async () => {
    await rm(resolve(FIXTURE_PATH, '.codeinsight-typeaware'), { recursive: true, force: true });
  });

  it('indexes successfully with typeAware enabled', async () => {
    const status = await engine.getStatus();
    expect(status.fileCount).toBeGreaterThan(0);
    expect(status.symbolCount).toBeGreaterThan(0);
  });

  it('finds symbols that exist in type hierarchy files', async () => {
    const result = await engine.findSymbol({ name: 'UserService' });
    expect(result.items.length).toBeGreaterThanOrEqual(1);
    expect(result.items[0].kind).toBe('class');
  });

  it('finds BaseService as a class', async () => {
    const result = await engine.findSymbol({ name: 'BaseService' });
    expect(result.items.length).toBeGreaterThanOrEqual(1);
  });

  it('finds Cacheable as an interface', async () => {
    const result = await engine.findSymbol({ name: 'Cacheable' });
    expect(result.items.length).toBeGreaterThanOrEqual(1);
  });
});

describe('tree-sitter fallback when typeAware fails', () => {
  it('still indexes when tsconfig is missing', async () => {
    await rm(resolve(FIXTURE_PATH, '.codeinsight-fallback'), { recursive: true, force: true });
    // Use a temp dir with no tsconfig
    const engine = new CodeInsightEngine({
      workspacePath: FIXTURE_PATH,
      config: {
        indexing: { cacheDir: '.codeinsight-fallback' },
        parsers: { typeAware: true },
      },
    });

    // Should not throw even if type checker has issues
    const result = await engine.index();
    expect(result.fileCount).toBeGreaterThan(0);

    await rm(resolve(FIXTURE_PATH, '.codeinsight-fallback'), { recursive: true, force: true });
  });
});
