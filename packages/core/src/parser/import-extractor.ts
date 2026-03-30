import type { TSNode, TSTree } from './ts-node.js';
import type { Range } from '@code-insight/shared';
import type { ExtractedImport, ExtractedExport } from './types.js';

/**
 * Extract import statements from a tree-sitter AST.
 */
export function extractImports(tree: TSTree): ExtractedImport[] {
  const imports: ExtractedImport[] = [];

  walkNode(tree.rootNode, (node) => {
    if (node.type === 'import_statement') {
      const imp = extractImportStatement(node);
      if (imp) imports.push(imp);
    }
  });

  return imports;
}

/**
 * Extract export statements from a tree-sitter AST.
 */
export function extractExports(tree: TSTree): ExtractedExport[] {
  const exports: ExtractedExport[] = [];

  walkNode(tree.rootNode, (node) => {
    if (node.type === 'export_statement') {
      const exps = extractExportStatement(node);
      exports.push(...exps);
    }
  });

  return exports;
}

function extractImportStatement(node: TSNode): ExtractedImport | null {
  const sourceNode = node.children.find((c) => c.type === 'string');
  if (!sourceNode) return null;

  const source = sourceNode.text.replace(/^['"`]|['"`]$/g, '');
  const specifiers: ExtractedImport['specifiers'] = [];

  const isTypeOnly = node.children.some((c) => c.type === 'type');

  // import foo from '...'
  const importClause = node.children.find((c) => c.type === 'import_clause');
  if (importClause) {
    for (const child of importClause.namedChildren) {
      if (child.type === 'identifier') {
        specifiers.push({ name: child.text, isDefault: true, isNamespace: false });
      }
      if (child.type === 'namespace_import') {
        const id = child.namedChildren.find((c) => c.type === 'identifier');
        if (id) {
          specifiers.push({ name: id.text, isDefault: false, isNamespace: true });
        }
      }
      if (child.type === 'named_imports') {
        for (const spec of child.namedChildren) {
          if (spec.type === 'import_specifier') {
            const name = spec.childForFieldName('name')?.text ?? spec.namedChildren[0]?.text;
            const alias = spec.childForFieldName('alias')?.text;
            if (name) {
              specifiers.push({
                name,
                alias: alias !== name ? alias : undefined,
                isDefault: false,
                isNamespace: false,
              });
            }
          }
        }
      }
    }
  }

  return {
    source,
    specifiers,
    isTypeOnly,
    isDynamic: false,
    range: nodeRange(node),
  };
}

function extractExportStatement(node: TSNode): ExtractedExport[] {
  const exports: ExtractedExport[] = [];
  const hasDefault = node.children.some((c) => c.type === 'default');

  // Re-export: export { ... } from '...'
  const sourceNode = node.children.find((c) => c.type === 'string');
  const source = sourceNode?.text.replace(/^['"`]|['"`]$/g, '');

  // export { foo, bar }
  const exportClause = node.children.find((c) => c.type === 'export_clause');
  if (exportClause) {
    for (const spec of exportClause.namedChildren) {
      if (spec.type === 'export_specifier') {
        const name = spec.childForFieldName('name')?.text ?? spec.namedChildren[0]?.text;
        if (name) {
          exports.push({
            name,
            isDefault: false,
            isReExport: !!source,
            source,
            range: nodeRange(node),
          });
        }
      }
    }
    return exports;
  }

  // export default expression / export default identifier
  if (hasDefault) {
    const declaration = node.namedChildren.find(
      (c) =>
        c.type === 'function_declaration' ||
        c.type === 'class_declaration' ||
        c.type === 'identifier' ||
        c.type === 'call_expression' ||
        c.type === 'arrow_function',
    );
    const name = declaration?.childForFieldName?.('name')?.text ?? declaration?.text ?? 'default';
    exports.push({
      name,
      isDefault: true,
      isReExport: false,
      range: nodeRange(node),
    });
    return exports;
  }

  // export function foo / export class Bar / export const x
  const declaration = node.namedChildren.find(
    (c) =>
      c.type === 'function_declaration' ||
      c.type === 'class_declaration' ||
      c.type === 'interface_declaration' ||
      c.type === 'type_alias_declaration' ||
      c.type === 'enum_declaration' ||
      c.type === 'lexical_declaration' ||
      c.type === 'variable_declaration',
  );
  if (declaration) {
    const name =
      declaration.childForFieldName('name')?.text ??
      declaration.namedChildren.find((c) => c.type === 'variable_declarator')?.childForFieldName('name')?.text;
    if (name) {
      exports.push({
        name,
        isDefault: false,
        isReExport: false,
        range: nodeRange(node),
      });
    }
  }

  // export * from '...'
  if (node.children.some((c) => c.text === '*') && source) {
    exports.push({
      name: '*',
      isDefault: false,
      isReExport: true,
      source,
      range: nodeRange(node),
    });
  }

  return exports;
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
