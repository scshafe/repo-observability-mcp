/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { PluginManager } from './plugin-manager.js';
import type { CodeInsightPlugin } from './types.js';
import { createTypescriptPlugin } from './typescript-plugin.js';
import { createNextjsPlugin } from './nextjs-plugin.js';
import { createReactPlugin } from './react-plugin.js';
import { getBuiltinPlugins } from './index.js';
import { CodeInsightEngine } from '../engine.js';
import { resolve } from 'node:path';
import { rm } from 'node:fs/promises';

const FIXTURE_PATH = resolve(__dirname, '../../../../examples/sample-next-app');

describe('PluginManager', () => {
  it('registers and sets up plugins', async () => {
    const manager = new PluginManager();

    const testPlugin: CodeInsightPlugin = {
      name: 'test-plugin',
      description: 'Test',
      setup: () => true,
      supportsFile: () => true,
    };

    manager.register(testPlugin);
    await manager.setupAll('/tmp');
    expect(manager.getPluginNames()).toContain('test-plugin');
  });

  it('skips plugins whose setup returns false', async () => {
    const manager = new PluginManager();

    const disabledPlugin: CodeInsightPlugin = {
      name: 'disabled',
      description: 'Disabled',
      setup: () => false,
      supportsFile: () => true,
    };

    manager.register(disabledPlugin);
    await manager.setupAll('/tmp');
    expect(manager.getPluginNames()).not.toContain('disabled');
  });

  it('isolates plugin errors in enrichFile', async () => {
    const manager = new PluginManager();

    const crashingPlugin: CodeInsightPlugin = {
      name: 'crasher',
      description: 'Crashes',
      supportsFile: () => true,
      enrichFile: () => {
        throw new Error('Plugin crash!');
      },
    };

    manager.register(crashingPlugin);
    await manager.setupAll('/tmp');

    // Should not throw
    const result = manager.enrichFile({
      sourceFile: { id: 'f1', path: '/a.ts', relativePath: 'a.ts', language: 'typescript', hash: 'x', sizeBytes: 10 },
      tree: { rootNode: {} } as any,
      symbols: [],
      imports: [],
      exports: [],
      calls: [],
    });

    expect(result).toBeDefined();
  });

  it('isolates plugin errors in enrichGraph', async () => {
    const manager = new PluginManager();
    const { createSymbolGraph } = await import('../graph/symbol-graph.js');

    const crashingPlugin: CodeInsightPlugin = {
      name: 'graph-crasher',
      description: 'Crashes on graph',
      supportsFile: () => true,
      enrichGraph: () => {
        throw new Error('Graph crash!');
      },
    };

    manager.register(crashingPlugin);
    await manager.setupAll('/tmp');

    const graph = createSymbolGraph();
    // Should not throw
    manager.enrichGraph(graph, []);
  });
});

describe('built-in plugins', () => {
  it('returns all three built-in plugins', () => {
    const plugins = getBuiltinPlugins();
    const names = plugins.map((p) => p.name);
    expect(names).toContain('language-typescript');
    expect(names).toContain('framework-nextjs');
    expect(names).toContain('framework-react');
  });
});

describe('TypeScript plugin', () => {
  it('supports TS/TSX/JS/JSX files', () => {
    const plugin = createTypescriptPlugin();
    expect(plugin.supportsFile({ language: 'typescript' } as any)).toBe(true);
    expect(plugin.supportsFile({ language: 'tsx' } as any)).toBe(true);
    expect(plugin.supportsFile({ language: 'javascript' } as any)).toBe(true);
    expect(plugin.supportsFile({ language: 'jsx' } as any)).toBe(true);
    expect(plugin.supportsFile({ language: 'json' } as any)).toBe(false);
  });
});

describe('Next.js plugin', () => {
  it('sets up for Next.js projects', () => {
    const plugin = createNextjsPlugin();
    const ok = (plugin.setup as (path: string) => boolean)(FIXTURE_PATH);
    expect(ok).toBe(true);
  });

  it('supports app/ files', () => {
    const plugin = createNextjsPlugin();
    (plugin.setup as (path: string) => boolean)(FIXTURE_PATH);
    expect(plugin.supportsFile({ relativePath: 'app/page.tsx' } as any)).toBe(true);
    expect(plugin.supportsFile({ relativePath: 'app/api/users/route.ts' } as any)).toBe(true);
  });

  it('does not support lib/ files', () => {
    const plugin = createNextjsPlugin();
    (plugin.setup as (path: string) => boolean)(FIXTURE_PATH);
    expect(plugin.supportsFile({ relativePath: 'lib/auth.ts' } as any)).toBe(false);
  });
});

describe('React plugin', () => {
  it('supports TSX and JSX files', () => {
    const plugin = createReactPlugin();
    expect(plugin.supportsFile({ language: 'tsx' } as any)).toBe(true);
    expect(plugin.supportsFile({ language: 'jsx' } as any)).toBe(true);
    expect(plugin.supportsFile({ language: 'typescript' } as any)).toBe(false);
  });
});

describe('engine with plugins integration', () => {
  let engine: CodeInsightEngine;

  beforeAll(async () => {
    await rm(resolve(FIXTURE_PATH, '.codeinsight-plugins'), { recursive: true, force: true });
    engine = new CodeInsightEngine({
      workspacePath: FIXTURE_PATH,
      config: { indexing: { cacheDir: '.codeinsight-plugins' } },
    });
    await engine.index();
  });

  afterAll(async () => {
    await rm(resolve(FIXTURE_PATH, '.codeinsight-plugins'), { recursive: true, force: true });
  });

  it('indexes successfully with plugins', async () => {
    const status = await engine.getStatus();
    expect(status.fileCount).toBeGreaterThan(0);
    expect(status.symbolCount).toBeGreaterThan(0);
  });

  it('all existing queries still work', async () => {
    const sym = await engine.findSymbol({ name: 'getCurrentUser' });
    expect(sym.items.length).toBeGreaterThanOrEqual(1);

    const refs = await engine.findReferences({ symbolName: 'getCurrentUser' });
    expect(refs.items.length).toBeGreaterThanOrEqual(2);

    const routes = await engine.findRoutes();
    expect(routes.items.length).toBeGreaterThanOrEqual(3);

    const results = await engine.search('auth');
    expect(results.length).toBeGreaterThan(0);
  });

  it('finds components from React plugin enrichment', async () => {
    const result = await engine.findSymbol({ name: 'Header', kind: 'component' });
    expect(result.items.length).toBeGreaterThanOrEqual(1);
  });
});
