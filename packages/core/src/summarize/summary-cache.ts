import { createHash } from 'node:crypto';

/**
 * In-memory summary cache keyed by content hash.
 * Prevents re-computing summaries for unchanged targets.
 */
export class SummaryCache {
  private cache = new Map<string, { summary: string; timestamp: string }>();

  /**
   * Get a cached summary, or null if not cached.
   */
  get(key: string): string | null {
    const entry = this.cache.get(key);
    return entry?.summary ?? null;
  }

  /**
   * Store a summary in the cache.
   */
  set(key: string, summary: string): void {
    this.cache.set(key, { summary, timestamp: new Date().toISOString() });
  }

  /**
   * Generate a cache key from target identifier and graph state.
   */
  static cacheKey(target: string, graphEdgeCount: number): string {
    return createHash('sha256')
      .update(`${target}:${graphEdgeCount}`)
      .digest('hex')
      .slice(0, 16);
  }

  /**
   * Clear all cached summaries.
   */
  clear(): void {
    this.cache.clear();
  }

  get size(): number {
    return this.cache.size;
  }
}
