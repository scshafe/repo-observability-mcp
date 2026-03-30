import type { StorageBackend, ArtifactStore } from './backend.js';
import type { CodeInsightConfig } from '../config/schema.js';
import { JsonStorageBackend } from './json-backend.js';
import { SqliteStorageBackend } from './sqlite-backend.js';
import { LocalArtifactStore } from './s3-artifact-store.js';

/**
 * Create a storage backend based on config.
 */
export function createStorageBackend(
  config: CodeInsightConfig,
  cacheDir: string,
): StorageBackend {
  switch (config.storage.backend) {
    case 'sqlite':
      return new SqliteStorageBackend(cacheDir);

    case 'postgres': {
      const connStr = config.storage.postgres.connectionString ?? process.env.DATABASE_URL;
      if (!connStr) {
        console.error('Postgres backend requires connectionString or DATABASE_URL. Falling back to JSON.');
        return new JsonStorageBackend(cacheDir);
      }
      // Dynamic require to avoid loading pg when not needed
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { PostgresStorageBackend } = require('./postgres-backend.js');
      const workspaceId = config.storage.postgres.workspaceId ?? 'default';
      return new PostgresStorageBackend(connStr, workspaceId);
    }

    case 'json':
    default:
      return new JsonStorageBackend(cacheDir);
  }
}

/**
 * Create an artifact store based on config.
 */
export function createArtifactStore(config: CodeInsightConfig): ArtifactStore {
  switch (config.storage.artifacts.backend) {
    case 's3': {
      const s3Config = config.storage.artifacts.s3;
      if (!s3Config.bucket) {
        console.error('S3 artifact store requires a bucket. Falling back to local.');
        return new LocalArtifactStore();
      }
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { S3ArtifactStore } = require('./s3-artifact-store.js');
      return new S3ArtifactStore(s3Config);
    }

    case 'local':
    default:
      return new LocalArtifactStore();
  }
}
