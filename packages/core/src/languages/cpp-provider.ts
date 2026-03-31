import { dirname, join, extname } from 'node:path';
import type { SourceFile } from '@code-insight/shared';
import type { LanguageProvider } from './types.js';
import type { TSTree, TSNode } from '../parser/ts-node.js';
import type { ExtractedSymbol, ExtractedImport, ExtractedExport } from '../parser/types.js';
import type { ExtractedCall } from '../parser/call-extractor.js';
import type { Range } from '@code-insight/shared';

/**
 * C/C++ language provider.
 * Extracts symbols, #include directives, and call sites from C/C++ source.
 */
export function createCppProvider(): LanguageProvider {
  return {
    id: 'cpp',
    displayName: 'C / C++',
    fileExtensions: ['cpp', 'c', 'h', 'hpp', 'cc', 'cxx', 'hxx'],
    extensionToGrammar: {
      cpp: 'cpp', cc: 'cpp', cxx: 'cpp', hpp: 'cpp', hxx: 'cpp',
      c: 'c', h: 'c',
    },
    grammarPaths: {
      cpp: 'tree-sitter-cpp/tree-sitter-cpp.wasm',
      c: 'tree-sitter-c/tree-sitter-c.wasm',
    },

    classifyLanguage(fileName: string): string | null {
      const ext = extname(fileName).replace('.', '').toLowerCase();
      switch (ext) {
        case 'cpp': case 'cc': case 'cxx': case 'hpp': case 'hxx': return 'cpp';
        case 'c': case 'h': return 'c';
        default: return null;
      }
    },

    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    extractSymbols(tree: TSTree, _language: string): ExtractedSymbol[] {
      const symbols: ExtractedSymbol[] = [];

      walkNode(tree.rootNode, (node) => {
        const parent = node.parent;
        // Only extract top-level, namespace-level, or ifdef-guarded declarations
        const topLevelParents = new Set(['translation_unit', 'declaration_list', 'preproc_ifdef', 'preproc_if', 'preproc_else']);
        if (parent && !topLevelParents.has(parent.type)) {
          return;
        }

        switch (node.type) {
          case 'function_definition': {
            const declarator = node.childForFieldName('declarator');
            const name = extractDeclaratorName(declarator);
            if (name) {
              symbols.push({ name, kind: 'function', exportStatus: 'none', range: nodeRange(node) });
            }
            break;
          }
          case 'declaration': {
            // Could be a function declaration or variable declaration
            const declarator = node.childForFieldName('declarator');
            const name = extractDeclaratorName(declarator);
            if (name) {
              const isFuncDecl = declarator?.type === 'function_declarator';
              symbols.push({
                name,
                kind: isFuncDecl ? 'function' : 'variable',
                exportStatus: 'none',
                range: nodeRange(node),
              });
            }
            break;
          }
          case 'class_specifier': {
            const name = node.childForFieldName('name')?.text;
            if (name) {
              symbols.push({ name, kind: 'class', exportStatus: 'none', range: nodeRange(node) });
            }
            break;
          }
          case 'struct_specifier': {
            const name = node.childForFieldName('name')?.text;
            if (name) {
              symbols.push({ name, kind: 'struct', exportStatus: 'none', range: nodeRange(node) });
            }
            break;
          }
          case 'enum_specifier': {
            const name = node.childForFieldName('name')?.text;
            if (name) {
              symbols.push({ name, kind: 'enum', exportStatus: 'none', range: nodeRange(node) });
            }
            break;
          }
          case 'namespace_definition': {
            const name = node.children.find((c) => c.type === 'namespace_identifier')?.text;
            if (name) {
              symbols.push({ name, kind: 'namespace', exportStatus: 'none', range: nodeRange(node) });
            }
            break;
          }
          case 'preproc_def':
          case 'preproc_function_def': {
            const name = node.childForFieldName('name')?.text;
            if (name) {
              symbols.push({ name, kind: 'macro', exportStatus: 'none', range: nodeRange(node) });
            }
            break;
          }
        }
      });

      return symbols;
    },

    extractImports(tree: TSTree): ExtractedImport[] {
      const imports: ExtractedImport[] = [];

      walkNode(tree.rootNode, (node) => {
        if (node.type !== 'preproc_include') return;

        const pathNode = node.children.find(
          (c) => c.type === 'string_literal' || c.type === 'system_lib_string',
        );
        if (!pathNode) return;

        const source = pathNode.text.replace(/^[<"']|[>"']$/g, '');

        imports.push({
          source,
          specifiers: [],
          isTypeOnly: false,
          isDynamic: false,
          range: nodeRange(node),
        });
      });

      return imports;
    },

    extractExports(): ExtractedExport[] {
      // C/C++ has no module export system
      return [];
    },

    extractCalls(tree: TSTree): ExtractedCall[] {
      const calls: ExtractedCall[] = [];

      walkNode(tree.rootNode, (node) => {
        if (node.type !== 'call_expression') return;

        const fn = node.childForFieldName('function');
        if (!fn) return;

        let calledName: string | null = null;
        if (fn.type === 'identifier') {
          calledName = fn.text;
        } else if (fn.type === 'field_expression') {
          const field = fn.childForFieldName('field');
          calledName = field?.text ?? null;
        } else if (fn.type === 'qualified_identifier' || fn.type === 'template_function') {
          calledName = fn.text;
        }

        if (!calledName || CPP_BUILTINS.has(calledName)) return;

        const callerName = findEnclosingFunction(node);
        calls.push({
          callerName,
          calledName,
          range: nodeRange(node),
        });
      });

      return calls;
    },

    resolveImportPath(
      fromRelPath: string,
      importSource: string,
      knownFiles: Map<string, SourceFile>,
    ): string | null {
      // Skip system includes like <iostream>
      if (!importSource.includes('.') && !importSource.includes('/')) {
        return null;
      }

      const fromDir = dirname(fromRelPath);
      const resolved = join(fromDir, importSource).replace(/\\/g, '/');

      if (knownFiles.has(resolved)) return resolved;

      // Try adding extensions
      const extensions = ['.h', '.hpp', '.cpp', '.c'];
      for (const ext of extensions) {
        const withExt = resolved + ext;
        if (knownFiles.has(withExt)) return withExt;
      }

      return null;
    },

    builtinCallFilter: CPP_BUILTINS,
    projectMarkers: ['CMakeLists.txt', 'Makefile', '.clangd', 'compile_commands.json'],
    ignorePatterns: ['*.o', '*.a', '*.so', '*.dylib', 'build', 'cmake-build-*'],
  };
}

const CPP_BUILTINS = new Set([
  'printf', 'fprintf', 'sprintf', 'snprintf',
  'malloc', 'calloc', 'realloc', 'free',
  'memcpy', 'memset', 'memmove', 'memcmp',
  'strlen', 'strcpy', 'strncpy', 'strcmp', 'strncmp',
  'sizeof', 'static_cast', 'dynamic_cast', 'reinterpret_cast', 'const_cast',
  'std', 'cout', 'cerr', 'cin', 'endl',
]);

function extractDeclaratorName(node: TSNode | null): string | null {
  if (!node) return null;
  if (node.type === 'identifier') return node.text;
  if (node.type === 'field_identifier') return node.text;
  if (node.type === 'function_declarator') {
    return extractDeclaratorName(node.childForFieldName('declarator'));
  }
  if (node.type === 'pointer_declarator' || node.type === 'reference_declarator') {
    return extractDeclaratorName(node.childForFieldName('declarator'));
  }
  if (node.type === 'qualified_identifier') {
    const name = node.childForFieldName('name');
    return name?.text ?? null;
  }
  return null;
}

function findEnclosingFunction(node: TSNode): string | null {
  let current = node.parent;
  while (current) {
    if (current.type === 'function_definition') {
      const declarator = current.childForFieldName('declarator');
      return extractDeclaratorName(declarator);
    }
    current = current.parent;
  }
  return null;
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
