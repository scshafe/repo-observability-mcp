import type { Pool, PoolConfig } from 'pg';
import type { SourceFile, GraphNode, GraphEdge } from '@code-insight/shared';
import type { SymbolGraph } from '../graph/types.js';
import type { StorageBackend } from './backend.js';
import type { CacheMetadata, SerializedIndex } from './types.js';

const CACHE_VERSION = 2;

/**
 * Postgres-backed storage backend.
 * Compatible with Neon serverless Postgres.
 *
 * Requires the `pg` package and a DATABASE_URL or connection config.
 * Tables are auto-created on first use.
 */
export class PostgresStorageBackend implements StorageBackend {
  name = 'postgres';
  private pool: Pool | null = null;
  private initialized = false;
  private workspaceId: string;

  constructor(
    private connectionConfig: PoolConfig | string,
    workspaceId: string,
  ) {
    this.workspaceId = workspaceId;
  }

  private async getPool(): Promise<Pool> {
    if (this.pool) return this.pool;

    // Dynamic import to avoid requiring pg when not using postgres
    const { Pool: PgPool } = await import('pg');
    this.pool =
      typeof this.connectionConfig === 'string'
        ? new PgPool({ connectionString: this.connectionConfig })
        : new PgPool(this.connectionConfig);

    if (!this.initialized) {
      await this.initSchema();
      this.initialized = true;
    }

    return this.pool;
  }

  private async initSchema(): Promise<void> {
    const pool = this.pool!;

    await pool.query(`
      CREATE TABLE IF NOT EXISTS ci_meta (
        workspace_id TEXT NOT NULL,
        key TEXT NOT NULL,
        value TEXT NOT NULL,
        PRIMARY KEY (workspace_id, key)
      );

      CREATE TABLE IF NOT EXISTS ci_files (
        workspace_id TEXT NOT NULL,
        id TEXT NOT NULL,
        path TEXT NOT NULL,
        relative_path TEXT NOT NULL,
        language TEXT NOT NULL,
        hash TEXT NOT NULL,
        size_bytes INTEGER NOT NULL,
        PRIMARY KEY (workspace_id, id)
      );

      CREATE TABLE IF NOT EXISTS ci_nodes (
        workspace_id TEXT NOT NULL,
        id TEXT NOT NULL,
        kind TEXT NOT NULL,
        label TEXT NOT NULL,
        file_id TEXT,
        symbol_id TEXT,
        metadata JSONB NOT NULL DEFAULT '{}',
        PRIMARY KEY (workspace_id, id)
      );

      CREATE TABLE IF NOT EXISTS ci_edges (
        workspace_id TEXT NOT NULL,
        id TEXT NOT NULL,
        from_id TEXT NOT NULL,
        to_id TEXT NOT NULL,
        kind TEXT NOT NULL,
        file_id TEXT,
        range JSONB,
        PRIMARY KEY (workspace_id, id)
      );

      CREATE INDEX IF NOT EXISTS idx_ci_nodes_kind ON ci_nodes(workspace_id, kind);
      CREATE INDEX IF NOT EXISTS idx_ci_nodes_label ON ci_nodes(workspace_id, label);
      CREATE INDEX IF NOT EXISTS idx_ci_edges_from ON ci_edges(workspace_id, from_id);
      CREATE INDEX IF NOT EXISTS idx_ci_edges_to ON ci_edges(workspace_id, to_id);
    `);
  }

  async save(files: SourceFile[], graph: SymbolGraph, configHash: string): Promise<void> {
    const pool = await this.getPool();
    const client = await pool.connect();

    try {
      await client.query('BEGIN');

      // Clear existing data for this workspace
      await client.query('DELETE FROM ci_files WHERE workspace_id = $1', [this.workspaceId]);
      await client.query('DELETE FROM ci_nodes WHERE workspace_id = $1', [this.workspaceId]);
      await client.query('DELETE FROM ci_edges WHERE workspace_id = $1', [this.workspaceId]);
      await client.query('DELETE FROM ci_meta WHERE workspace_id = $1', [this.workspaceId]);

      // Save metadata
      const metaEntries = [
        ['version', String(CACHE_VERSION)],
        ['timestamp', new Date().toISOString()],
        ['config_hash', configHash],
        ['file_count', String(files.length)],
        ['symbol_count', String(graph.getNodesByKind('symbol').length)],
        ['edge_count', String(graph.edgeCount)],
      ];
      for (const [key, value] of metaEntries) {
        await client.query(
          'INSERT INTO ci_meta (workspace_id, key, value) VALUES ($1, $2, $3)',
          [this.workspaceId, key, value],
        );
      }

      // Save files
      for (const f of files) {
        await client.query(
          'INSERT INTO ci_files (workspace_id, id, path, relative_path, language, hash, size_bytes) VALUES ($1, $2, $3, $4, $5, $6, $7)',
          [this.workspaceId, f.id, f.path, f.relativePath, f.language, f.hash, f.sizeBytes],
        );
      }

      // Save nodes
      for (const node of graph.getAllNodes()) {
        await client.query(
          'INSERT INTO ci_nodes (workspace_id, id, kind, label, file_id, symbol_id, metadata) VALUES ($1, $2, $3, $4, $5, $6, $7)',
          [this.workspaceId, node.id, node.kind, node.label, node.fileId ?? null, node.symbolId ?? null, JSON.stringify(node.metadata)],
        );
      }

      // Save edges
      for (const edge of graph.getAllEdges()) {
        await client.query(
          'INSERT INTO ci_edges (workspace_id, id, from_id, to_id, kind, file_id, range) VALUES ($1, $2, $3, $4, $5, $6, $7)',
          [this.workspaceId, edge.id, edge.fromId, edge.toId, edge.kind, edge.fileId ?? null, edge.range ? JSON.stringify(edge.range) : null],
        );
      }

      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async load(): Promise<SerializedIndex | null> {
    const meta = await this.getMeta();
    if (!meta) return null;

    const pool = await this.getPool();

    const filesResult = await pool.query(
      'SELECT id, path, relative_path, language, hash, size_bytes FROM ci_files WHERE workspace_id = $1',
      [this.workspaceId],
    );
    const files: SourceFile[] = filesResult.rows.map((r: Record<string, unknown>) => ({
      id: r.id as string,
      path: r.path as string,
      relativePath: r.relative_path as string,
      language: r.language as string,
      hash: r.hash as string,
      sizeBytes: r.size_bytes as number,
    }));

    const nodesResult = await pool.query(
      'SELECT id, kind, label, file_id, symbol_id, metadata FROM ci_nodes WHERE workspace_id = $1',
      [this.workspaceId],
    );
    const nodes: GraphNode[] = nodesResult.rows.map((r: Record<string, unknown>) => ({
      id: r.id as string,
      kind: r.kind as GraphNode['kind'],
      label: r.label as string,
      fileId: (r.file_id as string) ?? undefined,
      symbolId: (r.symbol_id as string) ?? undefined,
      metadata: (r.metadata as Record<string, unknown>) ?? {},
    }));

    const edgesResult = await pool.query(
      'SELECT id, from_id, to_id, kind, file_id, range FROM ci_edges WHERE workspace_id = $1',
      [this.workspaceId],
    );
    const edges: GraphEdge[] = edgesResult.rows.map((r: Record<string, unknown>) => ({
      id: r.id as string,
      fromId: r.from_id as string,
      toId: r.to_id as string,
      kind: r.kind as GraphEdge['kind'],
      fileId: (r.file_id as string) ?? undefined,
      range: (r.range as GraphEdge['range']) ?? undefined,
    }));

    return { meta, files, nodes, edges };
  }

  async getMeta(): Promise<CacheMetadata | null> {
    const pool = await this.getPool();
    const result = await pool.query(
      'SELECT key, value FROM ci_meta WHERE workspace_id = $1',
      [this.workspaceId],
    );

    if (result.rows.length === 0) return null;

    const meta = Object.fromEntries(result.rows.map((r: Record<string, unknown>) => [r.key, r.value]));
    if (Number(meta.version) !== CACHE_VERSION) return null;

    return {
      version: Number(meta.version),
      timestamp: meta.timestamp as string,
      configHash: meta.config_hash as string,
      fileCount: Number(meta.file_count),
      symbolCount: Number(meta.symbol_count),
      edgeCount: Number(meta.edge_count),
    };
  }

  async close(): Promise<void> {
    if (this.pool) {
      await this.pool.end();
      this.pool = null;
    }
  }
}
