import { resolve, relative, sep } from 'node:path';

/**
 * Normalize a path to use forward slashes (consistent across platforms).
 */
export function normalizePath(filePath: string): string {
  return filePath.split(sep).join('/');
}

/**
 * Get a workspace-relative path with forward slashes.
 */
export function relativeTo(workspaceRoot: string, filePath: string): string {
  return normalizePath(relative(workspaceRoot, resolve(filePath)));
}

/**
 * Get file extension without the dot, lowercased.
 */
export function getExtension(filePath: string): string {
  const lastDot = filePath.lastIndexOf('.');
  if (lastDot === -1) return '';
  return filePath.slice(lastDot + 1).toLowerCase();
}

/**
 * Classify a file's language from its extension.
 * Returns null for unsupported file types.
 */
export function classifyLanguage(filePath: string): string | null {
  const ext = getExtension(filePath);
  switch (ext) {
    case 'ts':
      return 'typescript';
    case 'tsx':
      return 'tsx';
    case 'js':
    case 'mjs':
    case 'cjs':
      return 'javascript';
    case 'jsx':
      return 'jsx';
    case 'json':
      return 'json';
    case 'cpp':
    case 'cc':
    case 'cxx':
    case 'hpp':
    case 'hxx':
      return 'cpp';
    case 'c':
    case 'h':
      return 'c';
    case 'mk':
      return 'make';
    default:
      return null;
  }
}
