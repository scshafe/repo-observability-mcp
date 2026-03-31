import { dirname, join, extname, basename } from 'node:path';
import type { SourceFile } from '@code-insight/shared';
import type { LanguageProvider } from './types.js';
import type { TSTree, TSNode } from '../parser/ts-node.js';
import type { ExtractedSymbol, ExtractedImport, ExtractedExport } from '../parser/types.js';
import type { ExtractedCall } from '../parser/call-extractor.js';
import type { Range } from '@code-insight/shared';

/**
 * Makefile language provider.
 * Extracts targets, variables, include directives, and target dependencies.
 */
export function createMakefileProvider(): LanguageProvider {
  return {
    id: 'makefile',
    displayName: 'Makefile',
    fileExtensions: ['mk'],
    fileNames: ['Makefile', 'makefile', 'GNUmakefile'],
    extensionToGrammar: {
      mk: 'make',
    },
    grammarPaths: {
      make: 'tree-sitter-make/tree-sitter-make.wasm',
    },

    classifyLanguage(fileName: string): string | null {
      const ext = extname(fileName).replace('.', '').toLowerCase();
      if (ext === 'mk') return 'make';
      const base = basename(fileName);
      if (base === 'Makefile' || base === 'makefile' || base === 'GNUmakefile') return 'make';
      return null;
    },

    extractSymbols(tree: TSTree): ExtractedSymbol[] {
      const symbols: ExtractedSymbol[] = [];

      walkNode(tree.rootNode, (node) => {
        if (node.type === 'rule') {
          // Extract target names
          const targets = node.children.find((c) => c.type === 'targets');
          if (targets) {
            for (const child of targets.children) {
              if (child.type === 'word') {
                symbols.push({
                  name: child.text,
                  kind: 'target',
                  exportStatus: 'named', // targets are "public" by default
                  range: nodeRange(node),
                });
              }
            }
          }
        }

        if (node.type === 'variable_assignment') {
          const name = node.children.find((c) => c.type === 'word');
          if (name) {
            symbols.push({
              name: name.text,
              kind: 'variable',
              exportStatus: 'named',
              range: nodeRange(node),
            });
          }
        }
      });

      return symbols;
    },

    extractImports(tree: TSTree): ExtractedImport[] {
      const imports: ExtractedImport[] = [];

      walkNode(tree.rootNode, (node) => {
        if (node.type !== 'include_directive') return;

        const list = node.children.find((c) => c.type === 'list');
        if (list) {
          for (const child of list.children) {
            if (child.type === 'word') {
              imports.push({
                source: child.text,
                specifiers: [],
                isTypeOnly: false,
                isDynamic: false,
                range: nodeRange(node),
              });
            }
          }
        }
      });

      return imports;
    },

    extractExports(): ExtractedExport[] {
      return [];
    },

    extractCalls(tree: TSTree): ExtractedCall[] {
      const calls: ExtractedCall[] = [];
      // Collect defined target names for matching prerequisites
      const targetNames = new Set<string>();

      walkNode(tree.rootNode, (node) => {
        if (node.type === 'rule') {
          const targets = node.children.find((c) => c.type === 'targets');
          if (targets) {
            for (const child of targets.children) {
              if (child.type === 'word') targetNames.add(child.text);
            }
          }
        }
      });

      // Prerequisites that match target names are "calls" (dependencies)
      walkNode(tree.rootNode, (node) => {
        if (node.type !== 'rule') return;

        const targets = node.children.find((c) => c.type === 'targets');
        const prereqs = node.children.find((c) => c.type === 'prerequisites');
        if (!targets || !prereqs) return;

        const callerName = targets.children.find((c) => c.type === 'word')?.text ?? null;

        for (const child of prereqs.children) {
          if (child.type === 'word' && targetNames.has(child.text)) {
            calls.push({
              callerName,
              calledName: child.text,
              range: nodeRange(node),
            });
          }
        }
      });

      return calls;
    },

    resolveImportPath(
      fromRelPath: string,
      importSource: string,
      knownFiles: Map<string, SourceFile>,
    ): string | null {
      const fromDir = dirname(fromRelPath);
      const resolved = join(fromDir, importSource).replace(/\\/g, '/');

      if (knownFiles.has(resolved)) return resolved;
      return null;
    },

    builtinCallFilter: new Set([
      'wildcard', 'patsubst', 'notdir', 'dir', 'shell',
      'addprefix', 'addsuffix', 'basename', 'suffix',
      'foreach', 'call', 'eval', 'info', 'warning', 'error',
    ]),
    projectMarkers: ['Makefile', 'GNUmakefile'],
    ignorePatterns: ['*.o', '*.d'],
  };
}

function walkNode(node: TSNode, callback: (node: TSNode) => void): void {
  callback(node);
  for (let i = 0; i < node.childCount; i++) {
    const child = node.child(i);
    if (child) walkNode(child, callback);
  }
}

function nodeRange(node: TSNode): Range {
  return {
    startLine: node.startPosition.row + 1,
    startColumn: node.startPosition.column,
    endLine: node.endPosition.row + 1,
    endColumn: node.endPosition.column,
  };
}
