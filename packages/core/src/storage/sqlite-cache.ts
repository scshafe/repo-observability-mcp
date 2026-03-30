import Database from 'better-sqlite3';
import { join } from 'node:path';
import { existsSync, mkdirSync } from 'node:fs';
import type { SourceFile, GraphNode, GraphEdge } from '@code-insight/shared';
import type { SymbolGraph } from '../graph/types.js';
import type { CacheMetadata, SerializedIndex } from './types.js';

const CACHE_VERSION = 2;
const DB_FILENAME = 'search.db';

/**
 * SQLite-backed persistence with FTS5 full-text search.
 */
export class SqliteCache {
  private db: Database.Database;

  constructor(cacheDir: string) {
    if (!existsSync(cacheDir)) {
      mkdirSync(cacheDir, { recursive: true });
    }

    this.db = new Database(join(cacheDir, DB_FILENAME));
    this.db.pragma('journal_mode = WAL');
    this.db.pragma('synchronous = NORMAL');
    this.initSchema();
  }

  private initSchema(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS meta (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS files (
        id TEXT PRIMARY KEY,
        path TEXT NOT NULL,
        relative_path TEXT NOT NULL,
        language TEXT NOT NULL,
        hash TEXT NOT NULL,
        size_bytes INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS nodes (
        id TEXT PRIMARY KEY,
        kind TEXT NOT NULL,
        label TEXT NOT NULL,
        file_id TEXT,
        symbol_id TEXT,
        metadata TEXT NOT NULL DEFAULT '{}'
      );

      CREATE TABLE IF NOT EXISTS edges (
        id TEXT PRIMARY KEY,
        from_id TEXT NOT NULL,
        to_id TEXT NOT NULL,
        kind TEXT NOT NULL,
        file_id TEXT,
        range TEXT
      );

      CREATE INDEX IF NOT EXISTS idx_nodes_kind ON nodes(kind);
      CREATE INDEX IF NOT EXISTS idx_nodes_label ON nodes(label);
      CREATE INDEX IF NOT EXISTS idx_nodes_file_id ON nodes(file_id);
      CREATE INDEX IF NOT EXISTS idx_edges_from ON edges(from_id);
      CREATE INDEX IF NOT EXISTS idx_edges_to ON edges(to_id);
      CREATE INDEX IF NOT EXISTS idx_edges_kind ON edges(kind);
    `);

    // FTS5 virtual table for search
    this.db.exec(`
      CREATE VIRTUAL TABLE IF NOT EXISTS search_index USING fts5(
        name,
        file_path,
        kind,
        content_type,
        tokenize='porter unicode61'
      );
    `);
  }

  /**
   * Save graph state, files, and build FTS5 search index.
   */
  save(files: SourceFile[], graph: SymbolGraph, configHash: string): void {
    const saveTransaction = this.db.transaction(() => {
      // Clear existing data
      this.db.exec('DELETE FROM files');
      this.db.exec('DELETE FROM nodes');
      this.db.exec('DELETE FROM edges');
      this.db.exec('DELETE FROM search_index');

      // Save metadata
      const upsertMeta = this.db.prepare(
        'INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)',
      );
      upsertMeta.run('version', String(CACHE_VERSION));
      upsertMeta.run('timestamp', new Date().toISOString());
      upsertMeta.run('config_hash', configHash);
      upsertMeta.run('file_count', String(files.length));
      upsertMeta.run('symbol_count', String(graph.getNodesByKind('symbol').length));
      upsertMeta.run('edge_count', String(graph.edgeCount));

      // Save files
      const insertFile = this.db.prepare(
        'INSERT INTO files (id, path, relative_path, language, hash, size_bytes) VALUES (?, ?, ?, ?, ?, ?)',
      );
      for (const f of files) {
        insertFile.run(f.id, f.path, f.relativePath, f.language, f.hash, f.sizeBytes);
      }

      // Save nodes
      const insertNode = this.db.prepare(
        'INSERT INTO nodes (id, kind, label, file_id, symbol_id, metadata) VALUES (?, ?, ?, ?, ?, ?)',
      );
      for (const node of graph.getAllNodes()) {
        insertNode.run(
          node.id,
          node.kind,
          node.label,
          node.fileId ?? null,
          node.symbolId ?? null,
          JSON.stringify(node.metadata),
        );
      }

      // Save edges
      const insertEdge = this.db.prepare(
        'INSERT INTO edges (id, from_id, to_id, kind, file_id, range) VALUES (?, ?, ?, ?, ?, ?)',
      );
      for (const edge of graph.getAllEdges()) {
        insertEdge.run(
          edge.id,
          edge.fromId,
          edge.toId,
          edge.kind,
          edge.fileId ?? null,
          edge.range ? JSON.stringify(edge.range) : null,
        );
      }

      // Build FTS5 search index
      const insertSearch = this.db.prepare(
        'INSERT INTO search_index (name, file_path, kind, content_type) VALUES (?, ?, ?, ?)',
      );

      // Index symbols
      for (const node of graph.getNodesByKind('symbol')) {
        const fileNode = node.fileId ? graph.getNode(node.fileId) : undefined;
        insertSearch.run(
          node.label,
          fileNode?.label ?? '',
          (node.metadata.symbolKind as string) ?? '',
          'symbol',
        );
      }

      // Index files
      for (const node of graph.getNodesByKind('file')) {
        insertSearch.run(node.label, node.label, node.metadata.language as string ?? '', 'file');
      }

      // Index routes
      for (const node of graph.getNodesByKind('route')) {
        const routeEdges = graph.getEdgesTo(node.id).filter((e) => e.kind === 'exposes_route');
        const fileNode = routeEdges.length > 0 ? graph.getNode(routeEdges[0].fromId) : undefined;
        insertSearch.run(
          node.metadata.routePath as string ?? node.label,
          fileNode?.label ?? '',
          node.metadata.routeType as string ?? '',
          'route',
        );
      }
    });

    saveTransaction();
  }

  /**
   * Load metadata to check cache freshness.
   */
  getMeta(): CacheMetadata | null {
    const rows = this.db.prepare('SELECT key, value FROM meta').all() as Array<{
      key: string;
      value: string;
    }>;
    if (rows.length === 0) return null;

    const meta = Object.fromEntries(rows.map((r) => [r.key, r.value]));
    if (Number(meta.version) !== CACHE_VERSION) return null;

    return {
      version: Number(meta.version),
      timestamp: meta.timestamp,
      configHash: meta.config_hash,
      fileCount: Number(meta.file_count),
      symbolCount: Number(meta.symbol_count),
      edgeCount: Number(meta.edge_count),
    };
  }

  /**
   * Load full index from SQLite.
   */
  load(): SerializedIndex | null {
    const meta = this.getMeta();
    if (!meta) return null;

    const files: SourceFile[] = (
      this.db.prepare('SELECT * FROM files').all() as Array<{
        id: string;
        path: string;
        relative_path: string;
        language: string;
        hash: string;
        size_bytes: number;
      }>
    ).map((r) => ({
      id: r.id,
      path: r.path,
      relativePath: r.relative_path,
      language: r.language,
      hash: r.hash,
      sizeBytes: r.size_bytes,
    }));

    const nodes: GraphNode[] = (
      this.db.prepare('SELECT * FROM nodes').all() as Array<{
        id: string;
        kind: string;
        label: string;
        file_id: string | null;
        symbol_id: string | null;
        metadata: string;
      }>
    ).map((r) => ({
      id: r.id,
      kind: r.kind as GraphNode['kind'],
      label: r.label,
      fileId: r.file_id ?? undefined,
      symbolId: r.symbol_id ?? undefined,
      metadata: JSON.parse(r.metadata),
    }));

    const edges: GraphEdge[] = (
      this.db.prepare('SELECT * FROM edges').all() as Array<{
        id: string;
        from_id: string;
        to_id: string;
        kind: string;
        file_id: string | null;
        range: string | null;
      }>
    ).map((r) => ({
      id: r.id,
      fromId: r.from_id,
      toId: r.to_id,
      kind: r.kind as GraphEdge['kind'],
      fileId: r.file_id ?? undefined,
      range: r.range ? JSON.parse(r.range) : undefined,
    }));

    return { meta, files, nodes, edges };
  }

  /**
   * FTS5 search across symbols, files, and routes.
   */
  ftsSearch(query: string, limit = 20): Array<{
    name: string;
    filePath: string;
    kind: string;
    contentType: string;
    rank: number;
  }> {
    // Sanitize query for FTS5
    const sanitized = query.replace(/[^\w\s]/g, ' ').trim();
    if (!sanitized) return [];

    const ftsQuery = sanitized
      .split(/\s+/)
      .map((w) => `"${w}"*`)
      .join(' OR ');

    try {
      const results = this.db
        .prepare(
          `SELECT name, file_path, kind, content_type, rank
           FROM search_index
           WHERE search_index MATCH ?
           ORDER BY rank
           LIMIT ?`,
        )
        .all(ftsQuery, limit) as Array<{
        name: string;
        file_path: string;
        kind: string;
        content_type: string;
        rank: number;
      }>;

      return results.map((r) => ({
        name: r.name,
        filePath: r.file_path,
        kind: r.kind,
        contentType: r.content_type,
        rank: r.rank,
      }));
    } catch {
      return [];
    }
  }

  close(): void {
    this.db.close();
  }
}
