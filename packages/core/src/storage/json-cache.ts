import { existsSync, mkdirSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { SourceFile, GraphNode, GraphEdge } from '@code-insight/shared';
import type { SymbolGraph } from '../graph/types.js';
import type { CacheMetadata, SerializedIndex } from './types.js';

const CACHE_VERSION = 1;
const INDEX_FILENAME = 'index.json';
const META_FILENAME = 'meta.json';

/**
 * Save the graph state and file metadata to the .codeinsight/ directory.
 */
export async function saveIndex(
  cacheDir: string,
  files: SourceFile[],
  graph: SymbolGraph,
  configHash: string,
): Promise<void> {
  if (!existsSync(cacheDir)) {
    mkdirSync(cacheDir, { recursive: true });
  }

  const meta: CacheMetadata = {
    version: CACHE_VERSION,
    timestamp: new Date().toISOString(),
    configHash,
    fileCount: files.length,
    symbolCount: graph.getNodesByKind('symbol').length,
    edgeCount: graph.edgeCount,
  };

  const index: SerializedIndex = {
    meta,
    files,
    nodes: graph.getAllNodes(),
    edges: graph.getAllEdges(),
  };

  await writeFile(join(cacheDir, INDEX_FILENAME), JSON.stringify(index), 'utf-8');
  await writeFile(join(cacheDir, META_FILENAME), JSON.stringify(meta, null, 2), 'utf-8');
}

/**
 * Load the cached index from the .codeinsight/ directory.
 * Returns null if the cache doesn't exist or is invalid.
 */
export async function loadIndex(cacheDir: string): Promise<SerializedIndex | null> {
  const indexPath = join(cacheDir, INDEX_FILENAME);
  if (!existsSync(indexPath)) return null;

  try {
    const raw = await readFile(indexPath, 'utf-8');
    const index = JSON.parse(raw) as SerializedIndex;

    // Version check
    if (index.meta.version !== CACHE_VERSION) return null;

    return index;
  } catch {
    return null;
  }
}

/**
 * Restore graph state from a serialized index.
 */
export function restoreGraph(graph: SymbolGraph, index: SerializedIndex): void {
  graph.clear();
  for (const node of index.nodes) {
    graph.addNode(node);
  }
  for (const edge of index.edges) {
    graph.addEdge(edge);
  }
}

/**
 * Check which files have changed since the last index.
 * Returns file IDs that need re-parsing.
 */
export function findStaleFiles(
  currentFiles: SourceFile[],
  cachedFiles: SourceFile[],
): { added: SourceFile[]; modified: SourceFile[]; removed: SourceFile[] } {
  const cachedMap = new Map(cachedFiles.map((f) => [f.relativePath, f]));
  const currentMap = new Map(currentFiles.map((f) => [f.relativePath, f]));

  const added: SourceFile[] = [];
  const modified: SourceFile[] = [];
  const removed: SourceFile[] = [];

  for (const file of currentFiles) {
    const cached = cachedMap.get(file.relativePath);
    if (!cached) {
      added.push(file);
    } else if (cached.hash !== file.hash) {
      modified.push(file);
    }
  }

  for (const file of cachedFiles) {
    if (!currentMap.has(file.relativePath)) {
      removed.push(file);
    }
  }

  return { added, modified, removed };
}

/**
 * Check if .codeinsight is in the .gitignore of the workspace.
 * Returns a warning message if not, or null if it is.
 */
export function checkGitignoreWarning(workspacePath: string, cacheDir: string): string | null {
  const gitignorePath = join(workspacePath, '.gitignore');
  if (!existsSync(gitignorePath)) {
    return `Warning: No .gitignore found. Add "${cacheDir}" to .gitignore to avoid committing index files.`;
  }

  try {
    const { readFileSync } = require('node:fs') as typeof import('node:fs');
    const content = readFileSync(gitignorePath, 'utf-8');
    const lines = content.split('\n').map((l) => l.trim());
    const cacheDirName = cacheDir.split('/').pop() ?? cacheDir;

    if (
      lines.some(
        (l) =>
          l === cacheDirName ||
          l === cacheDirName + '/' ||
          l === '.' + cacheDirName ||
          l === '.' + cacheDirName + '/',
      )
    ) {
      return null; // It's in .gitignore
    }

    return `Warning: "${cacheDirName}" is not in .gitignore. Add it to avoid committing index files.`;
  } catch {
    return null;
  }
}
