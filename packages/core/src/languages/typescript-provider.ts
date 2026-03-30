import { dirname, join, extname } from 'node:path';
import type { SourceFile } from '@code-insight/shared';
import type { LanguageProvider } from './types.js';
import type { TSTree } from '../parser/ts-node.js';
import type { ExtractedSymbol, ExtractedImport, ExtractedExport } from '../parser/types.js';
import type { ExtractedCall } from '../parser/call-extractor.js';
import { extractSymbols } from '../parser/symbol-extractor.js';
import { extractImports, extractExports } from '../parser/import-extractor.js';
import { extractCalls } from '../parser/call-extractor.js';

/**
 * TypeScript/JavaScript language provider.
 * Wraps existing extractors — no logic duplication.
 */
export function createTypescriptProvider(): LanguageProvider {
  return {
    id: 'typescript',
    displayName: 'TypeScript / JavaScript',
    fileExtensions: ['ts', 'tsx', 'js', 'jsx', 'mjs', 'cjs'],
    extensionToGrammar: {
      ts: 'typescript',
      tsx: 'tsx',
      js: 'javascript',
      jsx: 'javascript',
      mjs: 'javascript',
      cjs: 'javascript',
    },
    grammarPaths: {
      typescript: 'tree-sitter-typescript/tree-sitter-typescript.wasm',
      tsx: 'tree-sitter-typescript/tree-sitter-tsx.wasm',
      javascript: 'tree-sitter-javascript/tree-sitter-javascript.wasm',
    },

    classifyLanguage(fileName: string): string | null {
      const ext = extname(fileName).replace('.', '').toLowerCase();
      switch (ext) {
        case 'ts': return 'typescript';
        case 'tsx': return 'tsx';
        case 'js': case 'mjs': case 'cjs': return 'javascript';
        case 'jsx': return 'jsx';
        default: return null;
      }
    },

    extractSymbols(tree: TSTree, language: string): ExtractedSymbol[] {
      return extractSymbols(tree, language);
    },

    extractImports(tree: TSTree): ExtractedImport[] {
      return extractImports(tree);
    },

    extractExports(tree: TSTree): ExtractedExport[] {
      return extractExports(tree);
    },

    extractCalls(tree: TSTree): ExtractedCall[] {
      return extractCalls(tree);
    },

    resolveImportPath(
      fromRelPath: string,
      importSource: string,
      knownFiles: Map<string, SourceFile>,
    ): string | null {
      // Skip bare module imports
      if (!importSource.startsWith('.') && !importSource.startsWith('/')) {
        return null;
      }

      const fromDir = dirname(fromRelPath);
      const resolved = join(fromDir, importSource).replace(/\\/g, '/');

      if (knownFiles.has(resolved)) return resolved;

      const extensions = ['.ts', '.tsx', '.js', '.jsx'];
      for (const ext of extensions) {
        const withExt = resolved + ext;
        if (knownFiles.has(withExt)) return withExt;
      }

      for (const ext of extensions) {
        const indexPath = resolved + '/index' + ext;
        if (knownFiles.has(indexPath)) return indexPath;
      }

      return null;
    },

    builtinCallFilter: new Set([
      'console', 'log', 'warn', 'error', 'info', 'debug',
      'setTimeout', 'setInterval', 'clearTimeout', 'clearInterval',
      'parseInt', 'parseFloat', 'isNaN', 'isFinite',
      'JSON', 'parse', 'stringify',
      'Promise', 'resolve', 'reject', 'all', 'race',
      'Array', 'from', 'isArray',
      'Object', 'keys', 'values', 'entries', 'assign', 'freeze',
      'String', 'Number', 'Boolean',
      'Map', 'Set', 'WeakMap', 'WeakSet',
      'require',
    ]),

    projectMarkers: ['package.json', 'tsconfig.json'],
    ignorePatterns: ['node_modules', '.next', '.turbo', '*.lock', 'pnpm-lock.yaml', 'package-lock.json', 'yarn.lock'],
  };
}
