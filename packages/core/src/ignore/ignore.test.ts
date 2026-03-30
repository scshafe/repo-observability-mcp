import { describe, it, expect } from 'vitest';
import { parseGitignoreContent } from './gitignore-reader.js';
import { createIgnoreFilter } from './layered-ignore.js';
import { join } from 'node:path';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';

describe('parseGitignoreContent', () => {
  it('parses simple patterns', () => {
    const patterns = parseGitignoreContent('node_modules\ndist\n');
    expect(patterns).toEqual(['node_modules', 'dist']);
  });

  it('ignores comments', () => {
    const patterns = parseGitignoreContent('# comment\nnode_modules\n');
    expect(patterns).toEqual(['node_modules']);
  });

  it('ignores blank lines', () => {
    const patterns = parseGitignoreContent('node_modules\n\n\ndist\n');
    expect(patterns).toEqual(['node_modules', 'dist']);
  });

  it('strips trailing slashes', () => {
    const patterns = parseGitignoreContent('node_modules/\n');
    expect(patterns).toEqual(['node_modules']);
  });

  it('strips negation patterns', () => {
    const patterns = parseGitignoreContent('dist\n!dist/keep\n');
    expect(patterns).toEqual(['dist']);
  });

  it('trims whitespace', () => {
    const patterns = parseGitignoreContent('  node_modules  \n  dist  \n');
    expect(patterns).toEqual(['node_modules', 'dist']);
  });
});

describe('createIgnoreFilter', () => {
  let tmpDir: string;

  async function setup(gitignoreContent?: string) {
    tmpDir = await mkdtemp(join(tmpdir(), 'codeinsight-test-'));
    if (gitignoreContent !== undefined) {
      await writeFile(join(tmpDir, '.gitignore'), gitignoreContent);
    }
  }

  async function cleanup() {
    if (tmpDir) {
      await rm(tmpDir, { recursive: true, force: true });
    }
  }

  it('always ignores .codeinsight', async () => {
    await setup();
    try {
      const filter = await createIgnoreFilter(tmpDir);
      expect(filter.shouldIgnore('.codeinsight')).toBe(true);
      expect(filter.shouldIgnore('.codeinsight/index.json')).toBe(true);
    } finally {
      await cleanup();
    }
  });

  it('always ignores node_modules', async () => {
    await setup();
    try {
      const filter = await createIgnoreFilter(tmpDir);
      expect(filter.shouldIgnore('node_modules')).toBe(true);
      expect(filter.shouldIgnore('node_modules/foo/index.js')).toBe(true);
    } finally {
      await cleanup();
    }
  });

  it('always ignores .git', async () => {
    await setup();
    try {
      const filter = await createIgnoreFilter(tmpDir);
      expect(filter.shouldIgnore('.git')).toBe(true);
      expect(filter.shouldIgnore('.git/objects/abc')).toBe(true);
    } finally {
      await cleanup();
    }
  });

  it('respects .gitignore patterns', async () => {
    await setup('custom-vendor\n');
    try {
      const filter = await createIgnoreFilter(tmpDir);
      expect(filter.shouldIgnore('custom-vendor')).toBe(true);
      expect(filter.shouldIgnore('custom-vendor/lib.js')).toBe(true);
    } finally {
      await cleanup();
    }
  });

  it('respects config ignore patterns', async () => {
    await setup();
    try {
      const filter = await createIgnoreFilter(tmpDir, ['my-ignore']);
      expect(filter.shouldIgnore('my-ignore')).toBe(true);
    } finally {
      await cleanup();
    }
  });

  it('does not ignore regular source files', async () => {
    await setup();
    try {
      const filter = await createIgnoreFilter(tmpDir);
      expect(filter.shouldIgnore('src/index.ts')).toBe(false);
      expect(filter.shouldIgnore('lib/auth.ts')).toBe(false);
      expect(filter.shouldIgnore('app/page.tsx')).toBe(false);
    } finally {
      await cleanup();
    }
  });

  it('handles glob patterns like *.lock', async () => {
    await setup();
    try {
      const filter = await createIgnoreFilter(tmpDir);
      expect(filter.shouldIgnore('pnpm-lock.yaml')).toBe(true);
      expect(filter.shouldIgnore('package-lock.json')).toBe(true);
    } finally {
      await cleanup();
    }
  });

  it('can skip gitignore when configured', async () => {
    await setup('should-ignore\n');
    try {
      const filter = await createIgnoreFilter(tmpDir, [], false);
      // Only built-in patterns, not gitignore
      expect(filter.shouldIgnore('node_modules')).toBe(true);
      expect(filter.shouldIgnore('should-ignore')).toBe(false);
    } finally {
      await cleanup();
    }
  });
});
