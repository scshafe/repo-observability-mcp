import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import type { TSTree } from './ts-node.js';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let ParserClass: any;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let LanguageClass: any;
let initialized = false;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const languages = new Map<string, any>();

/** Known grammar WASM paths keyed by language/grammar ID. */
const GRAMMAR_PATHS: Record<string, string> = {
  typescript: 'tree-sitter-typescript/tree-sitter-typescript.wasm',
  tsx: 'tree-sitter-typescript/tree-sitter-tsx.wasm',
  javascript: 'tree-sitter-javascript/tree-sitter-javascript.wasm',
  jsx: 'tree-sitter-javascript/tree-sitter-javascript.wasm',
  cpp: 'tree-sitter-cpp/tree-sitter-cpp.wasm',
  c: 'tree-sitter-c/tree-sitter-c.wasm',
  make: 'tree-sitter-make/tree-sitter-make.wasm',
};

/**
 * Initialize web-tree-sitter and load language grammars.
 * Safe to call multiple times — only initializes once.
 */
export async function initParser(): Promise<void> {
  if (initialized) return;

  // web-tree-sitter exports { Parser, Language, ... } as named exports
  const mod = await import('web-tree-sitter');
  ParserClass = mod.Parser ?? mod.default;
  LanguageClass = mod.Language;
  await ParserClass.init();
  initialized = true;
}

/**
 * Get or load a language grammar by language ID.
 */
async function getLanguage(lang: string) {
  const cached = languages.get(lang);
  if (cached) return cached;

  const require = createRequire(import.meta.url);

  const wasmResolvePath = GRAMMAR_PATHS[lang];
  if (!wasmResolvePath) {
    throw new Error(`Unsupported language: ${lang}. Known: ${Object.keys(GRAMMAR_PATHS).join(', ')}`);
  }

  const wasmPath = require.resolve(wasmResolvePath);
  const language = await LanguageClass.load(wasmPath);
  languages.set(lang, language);
  return language;
}

/**
 * Parse source code and return a tree-sitter Tree.
 */
export async function parseSource(source: string, language: string): Promise<TSTree> {
  await initParser();
  const lang = await getLanguage(language);
  const parser = new ParserClass();
  parser.setLanguage(lang);
  const tree = parser.parse(source);
  return tree as TSTree;
}

/**
 * Parse a file from disk and return a tree-sitter Tree + source.
 */
export async function parseFile(
  filePath: string,
  language: string,
): Promise<{ tree: TSTree; source: string }> {
  const source = await readFile(filePath, 'utf-8');
  const tree = await parseSource(source, language);
  return { tree, source };
}
