import type { SourceFile } from '@code-insight/shared';
import type { SymbolGraph } from '../graph/types.js';
import type { StorageBackend } from './backend.js';
import type { CacheMetadata, SerializedIndex } from './types.js';
import { SqliteCache } from './sqlite-cache.js';

/**
 * SQLite-based storage backend with FTS5 search.
 */
export class SqliteStorageBackend implements StorageBackend {
  name = 'sqlite';
  private cache: SqliteCache;

  constructor(cacheDir: string) {
    this.cache = new SqliteCache(cacheDir);
  }

  async save(files: SourceFile[], graph: SymbolGraph, configHash: string): Promise<void> {
    this.cache.save(files, graph, configHash);
  }

  async load(): Promise<SerializedIndex | null> {
    return this.cache.load();
  }

  async getMeta(): Promise<CacheMetadata | null> {
    return this.cache.getMeta();
  }

  async close(): Promise<void> {
    this.cache.close();
  }
}
