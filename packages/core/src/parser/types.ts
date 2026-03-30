import type { Range, SymbolKind, ExportStatus, ImportRecord, ExportRecord } from '@code-insight/shared';

export interface ParsedFile {
  filePath: string;
  relativePath: string;
  language: string;
  symbols: ExtractedSymbol[];
  imports: ExtractedImport[];
  exports: ExtractedExport[];
  hasErrors: boolean;
}

export interface ExtractedSymbol {
  name: string;
  kind: SymbolKind;
  exportStatus: ExportStatus;
  range: Range;
}

export interface ExtractedImport {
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

export interface ExtractedExport {
  name: string;
  isDefault: boolean;
  isReExport: boolean;
  source?: string;
  range: Range;
}
