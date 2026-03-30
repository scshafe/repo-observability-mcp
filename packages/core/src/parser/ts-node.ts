/**
 * Minimal tree-sitter node interface.
 * Avoids importing web-tree-sitter types directly (ESM/CJS compatibility).
 */
export interface TSNode {
  type: string;
  text: string;
  childCount: number;
  hasError: boolean;
  parent: TSNode | null;
  children: TSNode[];
  namedChildren: TSNode[];
  startPosition: { row: number; column: number };
  endPosition: { row: number; column: number };
  child(index: number): TSNode | null;
  childForFieldName(name: string): TSNode | null;
}

export interface TSTree {
  rootNode: TSNode;
}
