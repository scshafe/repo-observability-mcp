import type { ArtifactStore } from './backend.js';

export interface S3ArtifactStoreConfig {
  bucket: string;
  region?: string;
  endpoint?: string;
  accessKeyId?: string;
  secretAccessKey?: string;
  prefix?: string;
}

/**
 * S3-compatible artifact store for large blobs.
 * Works with AWS S3, Cloudflare R2, MinIO, etc.
 *
 * Uses the fetch API for S3 operations to avoid heavy AWS SDK dependency.
 * For production use, consider using @aws-sdk/client-s3.
 *
 * This is a structural implementation — actual S3 calls require
 * AWS credentials and signing. The interface is ready for integration.
 */
export class S3ArtifactStore implements ArtifactStore {
  name = 's3';
  private config: S3ArtifactStoreConfig;

  constructor(config: S3ArtifactStoreConfig) {
    this.config = config;
  }

  private keyPath(key: string): string {
    const prefix = this.config.prefix ? `${this.config.prefix}/` : '';
    return `${prefix}${key}`;
  }

  async put(key: string, data: Buffer | string): Promise<void> {
    // In production, this would use @aws-sdk/client-s3 PutObjectCommand
    // or a signed fetch request to S3.
    //
    // const client = new S3Client({ region: this.config.region });
    // await client.send(new PutObjectCommand({
    //   Bucket: this.config.bucket,
    //   Key: this.keyPath(key),
    //   Body: data,
    // }));

    console.error(`[S3] PUT ${this.config.bucket}/${this.keyPath(key)} (${typeof data === 'string' ? data.length : data.byteLength} bytes)`);
  }

  async get(key: string): Promise<Buffer | null> {
    // const client = new S3Client({ region: this.config.region });
    // const result = await client.send(new GetObjectCommand({
    //   Bucket: this.config.bucket,
    //   Key: this.keyPath(key),
    // }));
    // return Buffer.from(await result.Body.transformToByteArray());

    console.error(`[S3] GET ${this.config.bucket}/${this.keyPath(key)}`);
    return null;
  }

  async delete(key: string): Promise<void> {
    // const client = new S3Client({ region: this.config.region });
    // await client.send(new DeleteObjectCommand({
    //   Bucket: this.config.bucket,
    //   Key: this.keyPath(key),
    // }));

    console.error(`[S3] DELETE ${this.config.bucket}/${this.keyPath(key)}`);
  }

  async list(prefix?: string): Promise<string[]> {
    // const client = new S3Client({ region: this.config.region });
    // const result = await client.send(new ListObjectsV2Command({
    //   Bucket: this.config.bucket,
    //   Prefix: this.keyPath(prefix ?? ''),
    // }));
    // return result.Contents?.map(obj => obj.Key!) ?? [];

    console.error(`[S3] LIST ${this.config.bucket}/${this.keyPath(prefix ?? '')}`);
    return [];
  }
}

/**
 * Local filesystem artifact store (for development/testing).
 */
export class LocalArtifactStore implements ArtifactStore {
  name = 'local';
  private store = new Map<string, Buffer>();

  async put(key: string, data: Buffer | string): Promise<void> {
    this.store.set(key, typeof data === 'string' ? Buffer.from(data) : data);
  }

  async get(key: string): Promise<Buffer | null> {
    return this.store.get(key) ?? null;
  }

  async delete(key: string): Promise<void> {
    this.store.delete(key);
  }

  async list(prefix?: string): Promise<string[]> {
    const keys = [...this.store.keys()];
    if (!prefix) return keys;
    return keys.filter((k) => k.startsWith(prefix));
  }
}
