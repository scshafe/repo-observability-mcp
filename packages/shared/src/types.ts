/** Source range within a file */
export interface Range {
  startLine: number;
  startColumn: number;
  endLine: number;
  endColumn: number;
}

/** Kinds of symbols the system can extract */
export type SymbolKind =
  | 'function'
  | 'class'
  | 'interface'
  | 'type_alias'
  | 'variable'
  | 'component'
  | 'hook'
  | 'enum'
  | 'namespace'
  | 'struct'
  | 'macro'
  | 'target';

/** Export status of a symbol */
export type ExportStatus = 'named' | 'default' | 'none';

/** Kinds of references */
export type ReferenceKind = 'import' | 'call' | 'type_reference' | 'value_reference';

/** Kinds of graph edges */
export type EdgeKind =
  | 'imports'
  | 'exports'
  | 'contains'
  | 'references'
  | 'calls'
  | 'depends_on'
  | 'exposes_route'
  | 'includes';

/** A file in the workspace */
export interface SourceFile {
  id: string;
  path: string;
  relativePath: string;
  language: string;
  hash: string;
  sizeBytes: number;
}

/** A semantic code entity */
export interface Symbol {
  id: string;
  fileId: string;
  name: string;
  kind: SymbolKind;
  qualifiedName: string;
  exportStatus: ExportStatus;
  range: Range;
}

/** A usage site for a symbol */
export interface Reference {
  id: string;
  symbolId: string;
  fileId: string;
  range: Range;
  referenceKind: ReferenceKind;
}

/** An import statement extracted from a file */
export interface ImportRecord {
  source: string;
  specifiers: Array<{
    name: string;
    alias?: string;
    isDefault: boolean;
    isNamespace: boolean;
  }>;
  isTypeOnly: boolean;
  isDynamic: boolean;
  range: Range;
}

/** An export statement extracted from a file */
export interface ExportRecord {
  name: string;
  isDefault: boolean;
  isReExport: boolean;
  source?: string;
  range: Range;
}

/** A node in the symbol graph */
export interface GraphNode {
  id: string;
  kind: 'file' | 'symbol' | 'route';
  label: string;
  fileId?: string;
  symbolId?: string;
  metadata: Record<string, unknown>;
}

/** An edge in the symbol graph */
export interface GraphEdge {
  id: string;
  fromId: string;
  toId: string;
  kind: EdgeKind;
  fileId?: string;
  range?: Range;
}

/** A Next.js route detected in the codebase */
export interface Route {
  path: string;
  filePath: string;
  type: 'page' | 'api' | 'layout' | 'middleware';
  httpMethods?: string[];
}

/** Generic wrapper for query results */
export interface QueryResult<T> {
  items: T[];
  totalCount: number;
}
