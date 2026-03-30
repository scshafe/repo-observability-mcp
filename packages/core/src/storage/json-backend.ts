import type { SourceFile } from '@code-insight/shared';
import type { SymbolGraph } from '../graph/types.js';
import type { StorageBackend } from './backend.js';
import type { CacheMetadata, SerializedIndex } from './types.js';
import { saveIndex, loadIndex } from './json-cache.js';

/**
 * JSON file-based storage backend.
 * Writes to .codeinsight/index.json + meta.json.
 */
export class JsonStorageBackend implements StorageBackend {
  name = 'json';

  constructor(private cacheDir: string) {}

  async save(files: SourceFile[], graph: SymbolGraph, configHash: string): Promise<void> {
    await saveIndex(this.cacheDir, files, graph, configHash);
  }

  async load(): Promise<SerializedIndex | null> {
    return loadIndex(this.cacheDir);
  }

  async getMeta(): Promise<CacheMetadata | null> {
    const index = await loadIndex(this.cacheDir);
    return index?.meta ?? null;
  }

  async close(): Promise<void> {
    // No-op for file-based storage
  }
}
