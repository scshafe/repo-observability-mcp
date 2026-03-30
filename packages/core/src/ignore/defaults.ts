/** Built-in patterns that are always ignored regardless of config. */
export const BUILTIN_IGNORE_PATTERNS: string[] = [
  '.git',
  'node_modules',
  '.codeinsight',
  'dist',
  'build',
  '.next',
  '.turbo',
  'coverage',
  '.env',
  '.env.*',
  '*.lock',
  'pnpm-lock.yaml',
  'package-lock.json',
  'yarn.lock',
];
