/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { initParser, parseSource } from '../parser/tree-sitter-parser.js';
import { createCppProvider } from './cpp-provider.js';
import { createMakefileProvider } from './makefile-provider.js';
import { createTypescriptProvider } from './typescript-provider.js';
import { LanguageRegistry } from './registry.js';
import { getBuiltinProviders } from './index.js';
import { CodeInsightEngine } from '../engine.js';
import { resolve } from 'node:path';
import { rm } from 'node:fs/promises';

const CPP_FIXTURE = resolve(__dirname, '../../../../examples/sample-cpp-project');

beforeAll(async () => {
  await initParser();
});

describe('CppProvider', () => {
  const provider = createCppProvider();

  it('classifies C++ files', () => {
    expect(provider.classifyLanguage('main.cpp')).toBe('cpp');
    expect(provider.classifyLanguage('utils.h')).toBe('c');
    expect(provider.classifyLanguage('header.hpp')).toBe('cpp');
    expect(provider.classifyLanguage('main.ts')).toBeNull();
  });

  it('extracts function definitions', async () => {
    const tree = await parseSource('int add(int a, int b) { return a + b; }', 'cpp');
    const symbols = provider.extractSymbols(tree, 'cpp');
    expect(symbols.some((s) => s.name === 'add' && s.kind === 'function')).toBe(true);
  });

  it('extracts class specifiers', async () => {
    const tree = await parseSource('class MyClass { public: void doThing(); };', 'cpp');
    const symbols = provider.extractSymbols(tree, 'cpp');
    expect(symbols.some((s) => s.name === 'MyClass' && s.kind === 'class')).toBe(true);
  });

  it('extracts struct specifiers', async () => {
    const tree = await parseSource('struct Point { int x; int y; };', 'c');
    const symbols = provider.extractSymbols(tree, 'c');
    expect(symbols.some((s) => s.name === 'Point' && s.kind === 'struct')).toBe(true);
  });

  it('extracts enum specifiers', async () => {
    const tree = await parseSource('enum Color { Red, Green, Blue };', 'c');
    const symbols = provider.extractSymbols(tree, 'c');
    expect(symbols.some((s) => s.name === 'Color' && s.kind === 'enum')).toBe(true);
  });

  it('extracts namespace definitions', async () => {
    const tree = await parseSource('namespace myns { int x; }', 'cpp');
    const symbols = provider.extractSymbols(tree, 'cpp');
    expect(symbols.some((s) => s.name === 'myns' && s.kind === 'namespace')).toBe(true);
  });

  it('extracts macros', async () => {
    const tree = await parseSource('#define MAX_SIZE 100', 'c');
    const symbols = provider.extractSymbols(tree, 'c');
    expect(symbols.some((s) => s.name === 'MAX_SIZE' && s.kind === 'macro')).toBe(true);
  });

  it('extracts #include directives', async () => {
    const tree = await parseSource('#include <iostream>\n#include "myheader.h"', 'cpp');
    const imports = provider.extractImports(tree, 'cpp');
    expect(imports).toHaveLength(2);
    expect(imports[0].source).toBe('iostream');
    expect(imports[1].source).toBe('myheader.h');
  });

  it('extracts call expressions', async () => {
    const tree = await parseSource('int main() { add(1, 2); }', 'cpp');
    const calls = provider.extractCalls(tree, 'cpp');
    expect(calls.some((c) => c.calledName === 'add')).toBe(true);
  });

  it('resolves project-local includes', () => {
    const knownFiles = new Map([
      ['include/utils.h', { id: '1', path: '/include/utils.h', relativePath: 'include/utils.h', language: 'c', hash: 'x', sizeBytes: 10 }],
    ]);
    const result = provider.resolveImportPath('src/main.cpp', '../include/utils.h', knownFiles);
    expect(result).toBe('include/utils.h');
  });

  it('skips system includes', () => {
    const knownFiles = new Map() as Map<string, any>;
    const result = provider.resolveImportPath('src/main.cpp', 'iostream', knownFiles);
    expect(result).toBeNull();
  });

  it('returns empty exports for C++', async () => {
    const tree = await parseSource('int x = 1;', 'cpp');
    expect(provider.extractExports(tree, 'cpp')).toHaveLength(0);
  });
});

describe('MakefileProvider', () => {
  const provider = createMakefileProvider();

  it('classifies Makefile files', () => {
    expect(provider.classifyLanguage('Makefile')).toBe('make');
    expect(provider.classifyLanguage('build.mk')).toBe('make');
    expect(provider.classifyLanguage('GNUmakefile')).toBe('make');
    expect(provider.classifyLanguage('main.cpp')).toBeNull();
  });

  it('extracts targets', async () => {
    const tree = await parseSource('all: main\n\t@echo done\n\nmain:\n\tgcc -o main main.c', 'make');
    const symbols = provider.extractSymbols(tree, 'make');
    expect(symbols.some((s) => s.name === 'all' && s.kind === 'target')).toBe(true);
    expect(symbols.some((s) => s.name === 'main' && s.kind === 'target')).toBe(true);
  });

  it('extracts variables', async () => {
    const tree = await parseSource('CC = gcc\nCFLAGS = -Wall', 'make');
    const symbols = provider.extractSymbols(tree, 'make');
    expect(symbols.some((s) => s.name === 'CC' && s.kind === 'variable')).toBe(true);
    expect(symbols.some((s) => s.name === 'CFLAGS' && s.kind === 'variable')).toBe(true);
  });

  it('extracts include directives', async () => {
    const tree = await parseSource('include config.mk', 'make');
    const imports = provider.extractImports(tree, 'make');
    expect(imports).toHaveLength(1);
    expect(imports[0].source).toBe('config.mk');
  });

  it('extracts target dependencies as calls', async () => {
    const tree = await parseSource('all: main\n\t@echo done\n\nmain:\n\tgcc main.c', 'make');
    const calls = provider.extractCalls(tree, 'make');
    expect(calls.some((c) => c.callerName === 'all' && c.calledName === 'main')).toBe(true);
  });

  it('returns empty exports', async () => {
    const tree = await parseSource('all:\n\t@echo done', 'make');
    expect(provider.extractExports(tree, 'make')).toHaveLength(0);
  });
});

describe('LanguageRegistry', () => {
  it('registers and dispatches to providers', () => {
    const registry = new LanguageRegistry();
    registry.register(createTypescriptProvider());
    registry.register(createCppProvider());
    registry.register(createMakefileProvider());

    expect(registry.getProviderForFile('main.ts')?.id).toBe('typescript');
    expect(registry.getProviderForFile('main.cpp')?.id).toBe('cpp');
    expect(registry.getProviderForFile('utils.h')?.id).toBe('cpp');
    expect(registry.getProviderForFile('Makefile')?.id).toBe('makefile');
    expect(registry.getProviderForFile('build.mk')?.id).toBe('makefile');
    expect(registry.getProviderForFile('unknown.py')).toBeNull();
  });

  it('classifies languages through registry', () => {
    const registry = new LanguageRegistry();
    registry.register(createTypescriptProvider());
    registry.register(createCppProvider());

    expect(registry.classifyLanguage('main.ts')).toBe('typescript');
    expect(registry.classifyLanguage('main.cpp')).toBe('cpp');
  });

  it('getAllExtensions includes all registered extensions', () => {
    const registry = new LanguageRegistry();
    registry.register(createTypescriptProvider());
    registry.register(createCppProvider());

    const exts = registry.getAllExtensions();
    expect(exts.has('ts')).toBe(true);
    expect(exts.has('cpp')).toBe(true);
    expect(exts.has('h')).toBe(true);
  });

  it('getBuiltinProviders returns all three providers', () => {
    const providers = getBuiltinProviders();
    expect(providers).toHaveLength(3);
    const ids = providers.map((p) => p.id);
    expect(ids).toContain('typescript');
    expect(ids).toContain('cpp');
    expect(ids).toContain('makefile');
  });
});

describe('C++ engine integration', () => {
  let engine: CodeInsightEngine;

  beforeAll(async () => {
    await rm(resolve(CPP_FIXTURE, '.codeinsight-cpp'), { recursive: true, force: true });
    engine = new CodeInsightEngine({
      workspacePath: CPP_FIXTURE,
      config: { indexing: { cacheDir: '.codeinsight-cpp' } },
    });
    await engine.index();
  });

  afterAll(async () => {
    await rm(resolve(CPP_FIXTURE, '.codeinsight-cpp'), { recursive: true, force: true });
  });

  it('indexes C++ files', async () => {
    const status = await engine.getStatus();
    expect(status.fileCount).toBeGreaterThanOrEqual(3); // main.cpp, utils.cpp, utils.h
  });

  it('finds C++ functions', async () => {
    const result = await engine.findSymbol({ name: 'add' });
    expect(result.items.length).toBeGreaterThanOrEqual(1);
  });

  it('finds C++ structs', async () => {
    const result = await engine.findSymbol({ name: 'Point' });
    expect(result.items.length).toBeGreaterThanOrEqual(1);
  });

  it('finds C++ macros', async () => {
    const result = await engine.findSymbol({ name: 'MAX_SIZE' });
    expect(result.items.length).toBeGreaterThanOrEqual(1);
  });

  it('finds Makefile targets', async () => {
    const result = await engine.findSymbol({ name: 'clean' });
    expect(result.items.length).toBeGreaterThanOrEqual(1);
  });

  it('searches across languages', async () => {
    const results = await engine.search('add');
    expect(results.length).toBeGreaterThan(0);
  });
});
