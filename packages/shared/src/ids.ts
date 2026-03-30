import { createHash } from 'node:crypto';

/**
 * Generate a deterministic ID from input strings.
 * Same inputs always produce the same ID.
 */
export function generateId(...parts: string[]): string {
  const hash = createHash('sha256');
  for (const part of parts) {
    hash.update(part);
    hash.update('\0');
  }
  return hash.digest('hex').slice(0, 16);
}

/**
 * Generate a file ID from its workspace-relative path.
 */
export function fileId(relativePath: string): string {
  return generateId('file', relativePath);
}

/**
 * Generate a symbol ID from its file and name.
 */
export function symbolId(fileRelativePath: string, symbolName: string, kind: string): string {
  return generateId('symbol', fileRelativePath, symbolName, kind);
}

/**
 * Generate an edge ID from its endpoints and kind.
 */
export function edgeId(fromId: string, toId: string, kind: string): string {
  return generateId('edge', fromId, toId, kind);
}
