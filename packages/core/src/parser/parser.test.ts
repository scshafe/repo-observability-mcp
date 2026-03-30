import { describe, it, expect, beforeAll } from 'vitest';
import { parseSource, initParser } from './tree-sitter-parser.js';
import { extractSymbols } from './symbol-extractor.js';
import { extractImports, extractExports } from './import-extractor.js';

beforeAll(async () => {
  await initParser();
});

describe('parseSource', () => {
  it('parses typescript', async () => {
    const tree = await parseSource('const x: number = 1;', 'typescript');
    expect(tree.rootNode.type).toBe('program');
  });

  it('parses tsx', async () => {
    const tree = await parseSource('const App = () => <div/>;', 'tsx');
    expect(tree.rootNode.type).toBe('program');
  });

  it('parses javascript', async () => {
    const tree = await parseSource('const x = 1;', 'javascript');
    expect(tree.rootNode.type).toBe('program');
  });

  it('handles syntax errors gracefully', async () => {
    const tree = await parseSource('const x = {;', 'typescript');
    expect(tree.rootNode.type).toBe('program');
    expect(tree.rootNode.hasError).toBe(true);
  });
});

describe('extractSymbols', () => {
  it('extracts function declarations', async () => {
    const tree = await parseSource('function greet(name: string) { return name; }', 'typescript');
    const symbols = extractSymbols(tree, 'typescript');
    expect(symbols).toHaveLength(1);
    expect(symbols[0].name).toBe('greet');
    expect(symbols[0].kind).toBe('function');
    expect(symbols[0].exportStatus).toBe('none');
  });

  it('extracts exported functions', async () => {
    const tree = await parseSource('export function greet() {}', 'typescript');
    const symbols = extractSymbols(tree, 'typescript');
    expect(symbols[0].exportStatus).toBe('named');
  });

  it('extracts default exported functions', async () => {
    const tree = await parseSource('export default function greet() {}', 'typescript');
    const symbols = extractSymbols(tree, 'typescript');
    expect(symbols[0].exportStatus).toBe('default');
  });

  it('extracts class declarations', async () => {
    const tree = await parseSource('class UserService {}', 'typescript');
    const symbols = extractSymbols(tree, 'typescript');
    expect(symbols[0].name).toBe('UserService');
    expect(symbols[0].kind).toBe('class');
  });

  it('extracts interfaces', async () => {
    const tree = await parseSource('interface User { name: string; }', 'typescript');
    const symbols = extractSymbols(tree, 'typescript');
    expect(symbols[0].name).toBe('User');
    expect(symbols[0].kind).toBe('interface');
  });

  it('extracts type aliases', async () => {
    const tree = await parseSource('type UserID = string;', 'typescript');
    const symbols = extractSymbols(tree, 'typescript');
    expect(symbols[0].name).toBe('UserID');
    expect(symbols[0].kind).toBe('type_alias');
  });

  it('extracts enums', async () => {
    const tree = await parseSource('enum Status { Active, Inactive }', 'typescript');
    const symbols = extractSymbols(tree, 'typescript');
    expect(symbols[0].name).toBe('Status');
    expect(symbols[0].kind).toBe('enum');
  });

  it('extracts arrow function variables', async () => {
    const tree = await parseSource('const helper = () => {};', 'typescript');
    const symbols = extractSymbols(tree, 'typescript');
    expect(symbols[0].name).toBe('helper');
    expect(symbols[0].kind).toBe('function');
  });

  it('detects React components (PascalCase arrow functions in tsx)', async () => {
    const tree = await parseSource('const Header = () => { return null; };', 'tsx');
    const symbols = extractSymbols(tree, 'tsx');
    expect(symbols[0].name).toBe('Header');
    expect(symbols[0].kind).toBe('component');
  });

  it('detects hooks (useXxx pattern)', async () => {
    const tree = await parseSource('function useAuth() { return null; }', 'typescript');
    const symbols = extractSymbols(tree, 'typescript');
    expect(symbols[0].name).toBe('useAuth');
    expect(symbols[0].kind).toBe('hook');
  });

  it('detects hook arrow functions', async () => {
    const tree = await parseSource('const useUser = () => {};', 'typescript');
    const symbols = extractSymbols(tree, 'typescript');
    expect(symbols[0].name).toBe('useUser');
    expect(symbols[0].kind).toBe('hook');
  });

  it('extracts top-level variables', async () => {
    const tree = await parseSource('const CONFIG = { port: 3000 };', 'typescript');
    const symbols = extractSymbols(tree, 'typescript');
    expect(symbols[0].name).toBe('CONFIG');
    expect(symbols[0].kind).toBe('variable');
  });

  it('does not extract nested function variables', async () => {
    const code = 'function outer() { const inner = () => {}; }';
    const tree = await parseSource(code, 'typescript');
    const symbols = extractSymbols(tree, 'typescript');
    expect(symbols).toHaveLength(1);
    expect(symbols[0].name).toBe('outer');
  });

  it('detects separately exported names', async () => {
    const code = 'function foo() {}\nfunction bar() {}\nexport { foo, bar };';
    const tree = await parseSource(code, 'typescript');
    const symbols = extractSymbols(tree, 'typescript');
    const foo = symbols.find((s) => s.name === 'foo');
    const bar = symbols.find((s) => s.name === 'bar');
    expect(foo?.exportStatus).toBe('named');
    expect(bar?.exportStatus).toBe('named');
  });

  it('provides source ranges', async () => {
    const tree = await parseSource('function hello() {}', 'typescript');
    const symbols = extractSymbols(tree, 'typescript');
    expect(symbols[0].range.startLine).toBe(1);
    expect(symbols[0].range.startColumn).toBe(0);
  });

  it('extracts multiple symbols from a file', async () => {
    const code = `
interface User { name: string; }
type ID = string;
function getUser(id: ID): User { return {} as User; }
const helper = () => {};
export { getUser, helper };
`.trim();
    const tree = await parseSource(code, 'typescript');
    const symbols = extractSymbols(tree, 'typescript');
    expect(symbols.length).toBeGreaterThanOrEqual(4);
  });
});

describe('extractImports', () => {
  it('extracts named imports', async () => {
    const tree = await parseSource("import { foo, bar } from './lib';", 'typescript');
    const imports = extractImports(tree);
    expect(imports).toHaveLength(1);
    expect(imports[0].source).toBe('./lib');
    expect(imports[0].specifiers).toHaveLength(2);
    expect(imports[0].specifiers[0].name).toBe('foo');
    expect(imports[0].specifiers[1].name).toBe('bar');
  });

  it('extracts default imports', async () => {
    const tree = await parseSource("import React from 'react';", 'typescript');
    const imports = extractImports(tree);
    expect(imports[0].specifiers[0].isDefault).toBe(true);
    expect(imports[0].specifiers[0].name).toBe('React');
  });

  it('extracts namespace imports', async () => {
    const tree = await parseSource("import * as path from 'path';", 'typescript');
    const imports = extractImports(tree);
    expect(imports[0].specifiers[0].isNamespace).toBe(true);
    expect(imports[0].specifiers[0].name).toBe('path');
  });

  it('extracts aliased imports', async () => {
    const tree = await parseSource("import { foo as bar } from './lib';", 'typescript');
    const imports = extractImports(tree);
    expect(imports[0].specifiers[0].name).toBe('foo');
    expect(imports[0].specifiers[0].alias).toBe('bar');
  });

  it('detects type-only imports', async () => {
    const tree = await parseSource("import type { User } from './types';", 'typescript');
    const imports = extractImports(tree);
    expect(imports[0].isTypeOnly).toBe(true);
  });

  it('extracts multiple import statements', async () => {
    const code = "import { a } from './a';\nimport { b } from './b';";
    const tree = await parseSource(code, 'typescript');
    const imports = extractImports(tree);
    expect(imports).toHaveLength(2);
  });
});

describe('extractExports', () => {
  it('extracts named exports', async () => {
    const tree = await parseSource('export function greet() {}', 'typescript');
    const exports = extractExports(tree);
    expect(exports).toHaveLength(1);
    expect(exports[0].name).toBe('greet');
    expect(exports[0].isDefault).toBe(false);
  });

  it('extracts default exports', async () => {
    const tree = await parseSource('export default function greet() {}', 'typescript');
    const exports = extractExports(tree);
    expect(exports[0].isDefault).toBe(true);
  });

  it('extracts export clause', async () => {
    const code = 'const a = 1;\nconst b = 2;\nexport { a, b };';
    const tree = await parseSource(code, 'typescript');
    const exports = extractExports(tree);
    expect(exports.length).toBeGreaterThanOrEqual(2);
  });

  it('extracts re-exports', async () => {
    const tree = await parseSource("export { foo } from './lib';", 'typescript');
    const exports = extractExports(tree);
    expect(exports[0].isReExport).toBe(true);
    expect(exports[0].source).toBe('./lib');
  });

  it('extracts star re-exports', async () => {
    const tree = await parseSource("export * from './lib';", 'typescript');
    const exports = extractExports(tree);
    expect(exports[0].name).toBe('*');
    expect(exports[0].isReExport).toBe(true);
    expect(exports[0].source).toBe('./lib');
  });

  it('extracts exported const', async () => {
    const tree = await parseSource('export const VERSION = "1.0";', 'typescript');
    const exports = extractExports(tree);
    expect(exports[0].name).toBe('VERSION');
  });
});
