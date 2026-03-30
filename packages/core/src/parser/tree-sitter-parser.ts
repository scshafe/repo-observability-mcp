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
 * Get or load a language grammar.
 */
async function getLanguage(lang: string) {
  const cached = languages.get(lang);
  if (cached) return cached;

  const require = createRequire(import.meta.url);

  let wasmPath: string;
  switch (lang) {
    case 'typescript':
      wasmPath = require.resolve('tree-sitter-typescript/tree-sitter-typescript.wasm');
      break;
    case 'tsx':
      wasmPath = require.resolve('tree-sitter-typescript/tree-sitter-tsx.wasm');
      break;
    case 'javascript':
    case 'jsx':
      wasmPath = require.resolve('tree-sitter-javascript/tree-sitter-javascript.wasm');
      break;
    default:
      throw new Error(`Unsupported language: ${lang}`);
  }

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
