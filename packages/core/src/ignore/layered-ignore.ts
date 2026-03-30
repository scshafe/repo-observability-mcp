import { basename } from 'node:path';
import { BUILTIN_IGNORE_PATTERNS } from './defaults.js';
import { readGitignorePatterns } from './gitignore-reader.js';
import { normalizePath } from '@code-insight/shared';

export interface IgnoreFilter {
  shouldIgnore(relativePath: string): boolean;
}

/**
 * Build a layered ignore filter from built-in defaults, .gitignore, and config patterns.
 */
export async function createIgnoreFilter(
  workspacePath: string,
  configIgnorePatterns: string[] = [],
  respectGitignore = true,
): Promise<IgnoreFilter> {
  const allPatterns = [...BUILTIN_IGNORE_PATTERNS, ...configIgnorePatterns];

  if (respectGitignore) {
    const gitignorePatterns = await readGitignorePatterns(workspacePath);
    allPatterns.push(...gitignorePatterns);
  }

  // Deduplicate
  const patterns = [...new Set(allPatterns)];

  return {
    shouldIgnore(relativePath: string): boolean {
      const normalized = normalizePath(relativePath);
      const segments = normalized.split('/');

      for (const pattern of patterns) {
        // Check each path segment against the pattern
        for (const segment of segments) {
          if (matchesPattern(segment, pattern)) {
            return true;
          }
        }
        // Also check the full relative path
        if (matchesPattern(normalized, pattern)) {
          return true;
        }
      }

      return false;
    },
  };
}

/**
 * Simple glob-like pattern matching.
 * Supports: * (any chars except /), exact match, and prefix.* patterns.
 */
function matchesPattern(name: string, pattern: string): boolean {
  // Exact match
  if (name === pattern) return true;

  // Simple glob: *.ext
  if (pattern.startsWith('*.')) {
    const ext = pattern.slice(1); // e.g. ".lock"
    return name.endsWith(ext);
  }

  // Simple glob: prefix.*
  if (pattern.endsWith('.*')) {
    const prefix = pattern.slice(0, -2);
    return name.startsWith(prefix + '.');
  }

  // Pattern with * wildcard
  if (pattern.includes('*')) {
    const regex = new RegExp(
      '^' + pattern.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[^/]*') + '$',
    );
    return regex.test(name);
  }

  return false;
}

/**
 * Check if .codeinsight appears in the workspace .gitignore.
 * Returns false if it's missing (caller should warn the user).
 */
export async function isCodeinsightInGitignore(workspacePath: string): Promise<boolean> {
  const patterns = await readGitignorePatterns(workspacePath);
  return patterns.some(
    (p) => p === '.codeinsight' || p === '.codeinsight/' || p === '.codeinsight/**',
  );
}
