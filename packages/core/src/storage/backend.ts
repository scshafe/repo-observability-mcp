import type { SourceFile, GraphNode, GraphEdge } from '@code-insight/shared';
import type { SymbolGraph } from '../graph/types.js';
import type { CacheMetadata, SerializedIndex } from './types.js';

/**
 * Abstract storage backend interface.
 * Implementations: JSON file cache, SQLite, Postgres.
 */
export interface StorageBackend {
  name: string;

  /** Save the full index state. */
  save(files: SourceFile[], graph: SymbolGraph, configHash: string): Promise<void>;

  /** Load the full index state. Returns null if no valid cache exists. */
  load(): Promise<SerializedIndex | null>;

  /** Get metadata without loading full index. */
  getMeta(): Promise<CacheMetadata | null>;

  /** Close any open connections. */
  close(): Promise<void>;
}

/**
 * Abstract artifact storage interface.
 * For large blobs like serialized graphs, snapshots, etc.
 */
export interface ArtifactStore {
  name: string;

  /** Store an artifact. */
  put(key: string, data: Buffer | string): Promise<void>;

  /** Retrieve an artifact. Returns null if not found. */
  get(key: string): Promise<Buffer | null>;

  /** Delete an artifact. */
  delete(key: string): Promise<void>;

  /** List artifact keys with optional prefix filter. */
  list(prefix?: string): Promise<string[]>;
}
