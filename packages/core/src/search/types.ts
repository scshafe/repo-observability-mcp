export interface SearchOptions {
  limit?: number;
}

export interface SearchResult {
  type: 'symbol' | 'file' | 'route';
  name: string;
  filePath: string;
  score: number;
  metadata: Record<string, unknown>;
}
