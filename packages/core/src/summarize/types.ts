export interface FileSummary {
  filePath: string;
  language: string;
  description: string;
  symbols: string[];
  imports: string[];
  exports: string[];
  routes: string[];
  dependents: number;
  dependencies: number;
}

export interface SymbolSummary {
  name: string;
  kind: string;
  filePath: string;
  exportStatus: string;
  callers: string[];
  callees: string[];
  description: string;
}

export interface RouteSummary {
  path: string;
  type: string;
  filePath: string;
  httpMethods: string[];
  dependencies: string[];
  description: string;
}

export interface SummaryContext {
  /** The target being summarized */
  target: string;
  /** Symbols defined in or related to the target */
  symbols: Array<{ name: string; kind: string; file: string }>;
  /** Import/dependency relationships */
  dependencies: Array<{ from: string; to: string; kind: string }>;
  /** Routes exposed */
  routes: Array<{ path: string; type: string; file: string }>;
}

export interface SummaryProvider {
  name: string;
  summarize(context: SummaryContext, prompt: string): Promise<string>;
}
