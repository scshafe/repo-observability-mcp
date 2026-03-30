import type { TSTree } from '../parser/ts-node.js';
import type { ExtractedSymbol, ExtractedImport, ExtractedExport } from '../parser/types.js';
import type { ExtractedCall } from '../parser/call-extractor.js';
import type { SourceFile } from '@code-insight/shared';

/**
 * A LanguageProvider encapsulates all language-specific concerns:
 * grammar loading, symbol extraction, import/include parsing,
 * call detection, import resolution, and project detection.
 *
 * Providers produce parse data. Plugins enrich it.
 */
export interface LanguageProvider {
  /** Unique identifier: 'typescript', 'cpp', 'makefile' */
  readonly id: string;
  readonly displayName: string;

  /** File extensions this provider handles (without dots) */
  readonly fileExtensions: string[];
  /** Basenames for extensionless files: ['Makefile', 'GNUmakefile'] */
  readonly fileNames?: string[];

  /** Map extension -> tree-sitter grammar id */
  readonly extensionToGrammar: Record<string, string>;
  /** Map grammar id -> WASM resolve path */
  readonly grammarPaths: Record<string, string>;

  /** Classify a filename into a language string. Return null if not handled. */
  classifyLanguage(fileName: string): string | null;

  /** Extract symbols from a tree-sitter AST. */
  extractSymbols(tree: TSTree, language: string): ExtractedSymbol[];

  /** Extract import/include directives. */
  extractImports(tree: TSTree, language: string): ExtractedImport[];

  /** Extract export directives. Return [] for languages without exports. */
  extractExports(tree: TSTree, language: string): ExtractedExport[];

  /** Extract function/method call sites. */
  extractCalls(tree: TSTree, language: string): ExtractedCall[];

  /** Resolve an import source to a workspace-relative path. Return null if unresolvable. */
  resolveImportPath(
    fromRelPath: string,
    importSource: string,
    knownFiles: Map<string, SourceFile>,
  ): string | null;

  /** Built-in call names to filter out. */
  readonly builtinCallFilter: Set<string>;

  /** Files indicating this language is present in a workspace. */
  readonly projectMarkers: string[];

  /** Ignore patterns for this language's ecosystem. */
  readonly ignorePatterns: string[];
}
