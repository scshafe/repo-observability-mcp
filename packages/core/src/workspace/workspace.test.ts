import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { mkdtemp, writeFile, mkdir, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { findWorkspaceRoot, discoverWorkspace } from './discovery.js';
import { collectFiles } from './file-collector.js';
import { createIgnoreFilter } from '../ignore/layered-ignore.js';

describe('findWorkspaceRoot', () => {
  let tmpDir: string;

  beforeAll(async () => {
    tmpDir = await mkdtemp(join(tmpdir(), 'codeinsight-ws-'));
    await mkdir(join(tmpDir, '.git'), { recursive: true });
    await mkdir(join(tmpDir, 'src', 'lib'), { recursive: true });
    await writeFile(join(tmpDir, 'package.json'), '{}');
  });

  afterAll(async () => {
    await rm(tmpDir, { recursive: true, force: true });
  });

  it('finds root from nested directory', () => {
    const root = findWorkspaceRoot(join(tmpDir, 'src', 'lib'));
    expect(root).toBe(tmpDir);
  });

  it('finds root from root itself', () => {
    const root = findWorkspaceRoot(tmpDir);
    expect(root).toBe(tmpDir);
  });
});

describe('discoverWorkspace', () => {
  let tmpDir: string;

  beforeAll(async () => {
    tmpDir = await mkdtemp(join(tmpdir(), 'codeinsight-mono-'));
    await mkdir(join(tmpDir, '.git'), { recursive: true });
    await writeFile(join(tmpDir, 'package.json'), '{"private":true}');
    await writeFile(
      join(tmpDir, 'pnpm-workspace.yaml'),
      'packages:\n  - "apps/*"\n  - "packages/*"\n',
    );
    await mkdir(join(tmpDir, 'apps', 'web'), { recursive: true });
    await writeFile(join(tmpDir, 'apps', 'web', 'package.json'), '{"name":"web"}');
    await mkdir(join(tmpDir, 'packages', 'core'), { recursive: true });
    await writeFile(join(tmpDir, 'packages', 'core', 'package.json'), '{"name":"core"}');
  });

  afterAll(async () => {
    await rm(tmpDir, { recursive: true, force: true });
  });

  it('detects monorepo', async () => {
    const ws = await discoverWorkspace(tmpDir);
    expect(ws.isMonorepo).toBe(true);
  });

  it('detects projects', async () => {
    const ws = await discoverWorkspace(tmpDir);
    const names = ws.projects.map((p) => p.name).sort();
    expect(names).toContain('web');
    expect(names).toContain('core');
  });
});

describe('collectFiles', () => {
  let tmpDir: string;

  beforeAll(async () => {
    tmpDir = await mkdtemp(join(tmpdir(), 'codeinsight-files-'));
    await mkdir(join(tmpDir, 'src'), { recursive: true });
    await mkdir(join(tmpDir, 'node_modules', 'foo'), { recursive: true });
    await mkdir(join(tmpDir, 'dist'), { recursive: true });

    await writeFile(join(tmpDir, 'src', 'index.ts'), 'export const x = 1;');
    await writeFile(join(tmpDir, 'src', 'utils.tsx'), 'export function Foo() { return <div/>; }');
    await writeFile(join(tmpDir, 'src', 'helper.js'), 'module.exports = {};');
    await writeFile(join(tmpDir, 'src', 'readme.md'), '# Readme');
    await writeFile(join(tmpDir, 'node_modules', 'foo', 'index.js'), 'module.exports = {};');
    await writeFile(join(tmpDir, 'dist', 'bundle.js'), 'var x = 1;');

    // Create a large file
    await writeFile(join(tmpDir, 'src', 'big.ts'), 'x'.repeat(600 * 1024));
  });

  afterAll(async () => {
    await rm(tmpDir, { recursive: true, force: true });
  });

  it('collects supported source files', async () => {
    const filter = await createIgnoreFilter(tmpDir);
    const result = await collectFiles(tmpDir, filter, {
      maxFileSizeKb: 500,
      languages: ['typescript', 'tsx', 'javascript', 'jsx'],
    });

    const relPaths = result.files.map((f) => f.relativePath).sort();
    expect(relPaths).toContain('src/index.ts');
    expect(relPaths).toContain('src/utils.tsx');
    expect(relPaths).toContain('src/helper.js');
  });

  it('excludes node_modules', async () => {
    const filter = await createIgnoreFilter(tmpDir);
    const result = await collectFiles(tmpDir, filter, {
      maxFileSizeKb: 500,
      languages: ['typescript', 'tsx', 'javascript', 'jsx'],
    });

    const relPaths = result.files.map((f) => f.relativePath);
    expect(relPaths.some((p) => p.includes('node_modules'))).toBe(false);
  });

  it('excludes dist', async () => {
    const filter = await createIgnoreFilter(tmpDir);
    const result = await collectFiles(tmpDir, filter, {
      maxFileSizeKb: 500,
      languages: ['typescript', 'tsx', 'javascript', 'jsx'],
    });

    const relPaths = result.files.map((f) => f.relativePath);
    expect(relPaths.some((p) => p.includes('dist'))).toBe(false);
  });

  it('excludes non-source files like .md', async () => {
    const filter = await createIgnoreFilter(tmpDir);
    const result = await collectFiles(tmpDir, filter, {
      maxFileSizeKb: 500,
      languages: ['typescript', 'tsx', 'javascript', 'jsx'],
    });

    const relPaths = result.files.map((f) => f.relativePath);
    expect(relPaths.some((p) => p.endsWith('.md'))).toBe(false);
  });

  it('skips files exceeding size limit', async () => {
    const filter = await createIgnoreFilter(tmpDir);
    const result = await collectFiles(tmpDir, filter, {
      maxFileSizeKb: 500,
      languages: ['typescript', 'tsx', 'javascript', 'jsx'],
    });

    const relPaths = result.files.map((f) => f.relativePath);
    expect(relPaths).not.toContain('src/big.ts');
    expect(result.skippedCount).toBeGreaterThan(0);
  });

  it('classifies languages correctly', async () => {
    const filter = await createIgnoreFilter(tmpDir);
    const result = await collectFiles(tmpDir, filter, {
      maxFileSizeKb: 500,
      languages: ['typescript', 'tsx', 'javascript', 'jsx'],
    });

    const tsFile = result.files.find((f) => f.relativePath === 'src/index.ts');
    expect(tsFile?.language).toBe('typescript');

    const tsxFile = result.files.find((f) => f.relativePath === 'src/utils.tsx');
    expect(tsxFile?.language).toBe('tsx');

    const jsFile = result.files.find((f) => f.relativePath === 'src/helper.js');
    expect(jsFile?.language).toBe('javascript');
  });

  it('computes file hashes', async () => {
    const filter = await createIgnoreFilter(tmpDir);
    const result = await collectFiles(tmpDir, filter, {
      maxFileSizeKb: 500,
      languages: ['typescript', 'tsx', 'javascript', 'jsx'],
    });

    for (const file of result.files) {
      expect(file.hash).toMatch(/^[0-9a-f]{16}$/);
    }
  });
});
