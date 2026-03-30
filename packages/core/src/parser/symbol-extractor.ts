import type { TSNode, TSTree } from './ts-node.js';
import type { SymbolKind, ExportStatus, Range } from '@code-insight/shared';
import type { ExtractedSymbol } from './types.js';

/**
 * Extract symbol declarations from a tree-sitter AST.
 */
export function extractSymbols(tree: TSTree, language: string): ExtractedSymbol[] {
  const symbols: ExtractedSymbol[] = [];
  const exportedNames = collectExportedNames(tree);

  walkNode(tree.rootNode, (node) => {
    const symbol = extractSymbolFromNode(node, language, exportedNames);
    if (symbol) {
      symbols.push(symbol);
    }
  });

  return symbols;
}

function extractSymbolFromNode(
  node: TSNode,
  language: string,
  exportedNames: Map<string, ExportStatus>,
): ExtractedSymbol | null {
  switch (node.type) {
    case 'function_declaration': {
      const name = node.childForFieldName('name')?.text;
      if (!name) return null;
      return {
        name,
        kind: classifyFunctionKind(name),
        exportStatus: getExportStatus(node, name, exportedNames),
        range: nodeRange(node),
      };
    }

    case 'class_declaration':
    case 'abstract_class_declaration': {
      const name = node.childForFieldName('name')?.text;
      if (!name) return null;
      return {
        name,
        kind: 'class',
        exportStatus: getExportStatus(node, name, exportedNames),
        range: nodeRange(node),
      };
    }

    case 'interface_declaration': {
      const name = node.childForFieldName('name')?.text;
      if (!name) return null;
      return {
        name,
        kind: 'interface',
        exportStatus: getExportStatus(node, name, exportedNames),
        range: nodeRange(node),
      };
    }

    case 'type_alias_declaration': {
      const name = node.childForFieldName('name')?.text;
      if (!name) return null;
      return {
        name,
        kind: 'type_alias',
        exportStatus: getExportStatus(node, name, exportedNames),
        range: nodeRange(node),
      };
    }

    case 'enum_declaration': {
      const name = node.childForFieldName('name')?.text;
      if (!name) return null;
      return {
        name,
        kind: 'enum',
        exportStatus: getExportStatus(node, name, exportedNames),
        range: nodeRange(node),
      };
    }

    case 'lexical_declaration':
    case 'variable_declaration': {
      // Only extract top-level declarations
      if (node.parent?.type !== 'program' && node.parent?.type !== 'export_statement') {
        return null;
      }
      return extractVariableDeclaration(node, language, exportedNames);
    }

    default:
      return null;
  }
}

function extractVariableDeclaration(
  node: TSNode,
  language: string,
  exportedNames: Map<string, ExportStatus>,
): ExtractedSymbol | null {
  // Find the variable declarator
  const declarator =
    node.namedChildren.find((c) => c.type === 'variable_declarator');
  if (!declarator) return null;

  const name = declarator.childForFieldName('name')?.text;
  if (!name) return null;

  const value = declarator.childForFieldName('value');
  const kind = classifyVariableKind(name, value, language);

  return {
    name,
    kind,
    exportStatus: getExportStatus(node, name, exportedNames),
    range: nodeRange(node),
  };
}

function classifyFunctionKind(name: string): SymbolKind {
  if (name.startsWith('use') && name.length > 3 && name[3] === name[3].toUpperCase()) {
    return 'hook';
  }
  if (name[0] === name[0].toUpperCase() && name[0] !== '_') {
    return 'component';
  }
  return 'function';
}

function classifyVariableKind(
  name: string,
  value: TSNode | null,
  language: string,
): SymbolKind {
  if (!value) return 'variable';

  // Arrow function or function expression
  if (value.type === 'arrow_function' || value.type === 'function_expression' || value.type === 'function') {
    if (name.startsWith('use') && name.length > 3 && name[3] === name[3].toUpperCase()) {
      return 'hook';
    }
    // Check if it's a React component (PascalCase + returns JSX)
    if (name[0] === name[0].toUpperCase() && name[0] !== '_') {
      if (containsJSX(value) || language === 'tsx' || language === 'jsx') {
        return 'component';
      }
    }
    return 'function';
  }

  return 'variable';
}

function containsJSX(node: TSNode): boolean {
  if (node.type === 'jsx_element' || node.type === 'jsx_self_closing_element' || node.type === 'jsx_fragment') {
    return true;
  }
  for (let i = 0; i < node.childCount; i++) {
    const child = node.child(i);
    if (child && containsJSX(child)) return true;
  }
  return false;
}

function getExportStatus(
  node: TSNode,
  name: string,
  exportedNames: Map<string, ExportStatus>,
): ExportStatus {
  // Direct: export function foo() or export default function foo()
  if (node.parent?.type === 'export_statement') {
    const hasDefault = node.parent.children.some((c) => c.type === 'default');
    return hasDefault ? 'default' : 'named';
  }

  // Referenced in a separate export statement
  return exportedNames.get(name) ?? 'none';
}

/**
 * Pre-scan the tree for export statements to build a map of exported names.
 */
function collectExportedNames(tree: TSTree): Map<string, ExportStatus> {
  const names = new Map<string, ExportStatus>();

  walkNode(tree.rootNode, (node) => {
    if (node.type !== 'export_statement') return;

    const hasDefault = node.children.some((c) => c.type === 'default');

    // export { foo, bar }
    const exportClause = node.children.find((c) => c.type === 'export_clause');
    if (exportClause) {
      for (const spec of exportClause.namedChildren) {
        if (spec.type === 'export_specifier') {
          const exportedName = spec.childForFieldName('alias')?.text ??
            spec.childForFieldName('name')?.text ??
            spec.namedChildren[0]?.text;
          if (exportedName) {
            names.set(exportedName, 'named');
          }
        }
      }
    }

    // export default <identifier>
    if (hasDefault) {
      const id = node.children.find((c) => c.type === 'identifier');
      if (id) {
        names.set(id.text, 'default');
      }
    }
  });

  return names;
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
