import type { SymbolKind, QueryResult, Route } from '@code-insight/shared';

export interface FindSymbolInput {
  name: string;
  kind?: SymbolKind;
  filePath?: string;
}

export interface SymbolResult {
  name: string;
  kind: SymbolKind;
  filePath: string;
  exportStatus: string;
  range: { startLine: number; startColumn: number; endLine: number; endColumn: number };
}

export interface FindReferencesInput {
  symbolName: string;
  filePath?: string;
}

export interface ReferenceResult {
  fromFile: string;
  toFile: string;
  importSource: string;
}
