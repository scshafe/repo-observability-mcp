import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { fileId, relativeTo, classifyLanguage } from '@code-insight/shared';
import type { SourceFile } from '@code-insight/shared';
import type { IgnoreFilter } from '../ignore/layered-ignore.js';
import type { FileCollectorOptions, FileCollectorResult } from './types.js';

const SUPPORTED_EXTENSIONS = new Set([
  'ts', 'tsx', 'js', 'jsx', 'mjs', 'cjs',
  'cpp', 'c', 'h', 'hpp', 'cc', 'cxx', 'hxx',
  'mk',
]);

/** Files matched by basename (no extension needed). */
const SUPPORTED_BASENAMES = new Set([
  'Makefile', 'makefile', 'GNUmakefile',
]);

/**
 * Recursively collect all source files in the workspace,
 * applying ignore rules and size limits.
 */
export async function collectFiles(
  rootPath: string,
  ignoreFilter: IgnoreFilter,
  options: FileCollectorOptions,
): Promise<FileCollectorResult> {
  const files: SourceFile[] = [];
  const skippedReasons: Array<{ path: string; reason: string }> = [];
  const maxSizeBytes = options.maxFileSizeKb * 1024;

  function walk(dir: string): void {
    let entries;
    try {
      entries = readdirSync(dir, { withFileTypes: true });
    } catch {
      return; // Permission denied or similar
    }

    for (const entry of entries) {
      const fullPath = join(dir, entry.name);
      const relPath = relativeTo(rootPath, fullPath);

      // Check ignore rules
      if (ignoreFilter.shouldIgnore(relPath)) {
        continue; // silently skip ignored paths
      }

      if (entry.isDirectory()) {
        walk(fullPath);
        continue;
      }

      if (!entry.isFile()) continue;

      // Check extension or basename
      const ext = entry.name.split('.').pop()?.toLowerCase() ?? '';
      const isSupported = SUPPORTED_EXTENSIONS.has(ext) || SUPPORTED_BASENAMES.has(entry.name);
      if (!isSupported) {
        continue;
      }

      // Check size
      let stat;
      try {
        stat = statSync(fullPath);
      } catch {
        skippedReasons.push({ path: relPath, reason: 'stat failed' });
        continue;
      }

      if (stat.size > maxSizeBytes) {
        skippedReasons.push({
          path: relPath,
          reason: `exceeds ${options.maxFileSizeKb}KB limit (${Math.round(stat.size / 1024)}KB)`,
        });
        continue;
      }

      // Classify language: try extension first, then basename
      let language = classifyLanguage(entry.name);
      if (!language && SUPPORTED_BASENAMES.has(entry.name)) {
        language = 'make';
      }
      if (!language) continue;

      files.push({
        id: fileId(relPath),
        path: fullPath,
        relativePath: relPath,
        language,
        hash: '', // computed later during parse
        sizeBytes: stat.size,
      });
    }
  }

  walk(rootPath);

  // Compute file hashes
  await Promise.all(
    files.map(async (file) => {
      const content = await readFile(file.path, 'utf-8');
      file.hash = createHash('sha256').update(content).digest('hex').slice(0, 16);
    }),
  );

  return {
    files,
    skippedCount: skippedReasons.length,
    skippedReasons,
  };
}
