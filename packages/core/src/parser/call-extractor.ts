import type { Range } from '@code-insight/shared';
import type { TSNode, TSTree } from './ts-node.js';

export interface ExtractedCall {
  callerName: string | null;
  calledName: string;
  range: Range;
}

/**
 * Extract function call sites from a tree-sitter AST.
 * Finds identifiers used in call expressions and maps them to
 * the enclosing function/method scope when possible.
 */
export function extractCalls(tree: TSTree): ExtractedCall[] {
  const calls: ExtractedCall[] = [];

  walkNode(tree.rootNode, (node) => {
    if (node.type !== 'call_expression') return;

    const calledName = extractCalledName(node);
    if (!calledName) return;

    // Skip common built-ins / noise
    if (isBuiltinCall(calledName)) return;

    const callerName = findEnclosingFunctionName(node);

    calls.push({
      callerName,
      calledName,
      range: {
        startLine: node.startPosition.row + 1,
        startColumn: node.startPosition.column,
        endLine: node.endPosition.row + 1,
        endColumn: node.endPosition.column,
      },
    });
  });

  return calls;
}

/**
 * Extract the name being called from a call expression.
 * Handles: foo(), this.foo(), obj.foo(), foo.bar.baz()
 */
function extractCalledName(callNode: TSNode): string | null {
  const fn = callNode.childForFieldName('function');
  if (!fn) return null;

  if (fn.type === 'identifier') {
    return fn.text;
  }

  // member_expression: obj.method()
  if (fn.type === 'member_expression') {
    const property = fn.childForFieldName('property');
    if (property) return property.text;
  }

  return null;
}

/**
 * Walk up the AST to find the enclosing function name.
 */
function findEnclosingFunctionName(node: TSNode): string | null {
  let current = node.parent;
  while (current) {
    if (
      current.type === 'function_declaration' ||
      current.type === 'method_definition'
    ) {
      return current.childForFieldName('name')?.text ?? null;
    }

    if (current.type === 'arrow_function' || current.type === 'function_expression') {
      // Check if assigned to a variable: const foo = () => {}
      const parent = current.parent;
      if (parent?.type === 'variable_declarator') {
        return parent.childForFieldName('name')?.text ?? null;
      }
      // Property assignment: { foo: () => {} }
      if (parent?.type === 'pair') {
        return parent.childForFieldName('key')?.text ?? null;
      }
    }

    current = current.parent;
  }
  return null; // top-level call
}

function isBuiltinCall(name: string): boolean {
  const builtins = new Set([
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
  ]);
  return builtins.has(name);
}

function walkNode(node: TSNode, callback: (node: TSNode) => void): void {
  callback(node);
  for (let i = 0; i < node.childCount; i++) {
    const child = node.child(i);
    if (child) walkNode(child, callback);
  }
}
