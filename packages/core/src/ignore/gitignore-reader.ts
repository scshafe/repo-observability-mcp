import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Read and parse a .gitignore file into a list of patterns.
 * Returns empty array if the file doesn't exist.
 */
export async function readGitignorePatterns(workspacePath: string): Promise<string[]> {
  const gitignorePath = join(workspacePath, '.gitignore');

  if (!existsSync(gitignorePath)) {
    return [];
  }

  const content = await readFile(gitignorePath, 'utf-8');
  return parseGitignoreContent(content);
}

/**
 * Parse .gitignore content into pattern strings.
 * Handles comments, blank lines, and negation (strips negated patterns).
 */
export function parseGitignoreContent(content: string): string[] {
  return content
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith('#'))
    .filter((line) => !line.startsWith('!')) // ignore negation patterns for now
    .map((line) => line.replace(/\/$/, '')); // strip trailing slashes
}
