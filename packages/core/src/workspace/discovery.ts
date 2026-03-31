import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { resolve, join, dirname } from 'node:path';
import { normalizePath, relativeTo } from '@code-insight/shared';
import type { Workspace, DetectedProject } from './types.js';

/**
 * Discover workspace root by walking up from the given path,
 * looking for .git, package.json, or pnpm-workspace.yaml.
 */
export function findWorkspaceRoot(startPath: string): string {
  let current = resolve(startPath);

  // Walk up until we find a workspace marker
  for (let i = 0; i < 50; i++) {
    if (
      existsSync(join(current, '.git')) ||
      existsSync(join(current, 'pnpm-workspace.yaml')) ||
      existsSync(join(current, 'package.json')) ||
      existsSync(join(current, 'CMakeLists.txt')) ||
      existsSync(join(current, 'Makefile'))
    ) {
      return current;
    }

    const parent = dirname(current);
    if (parent === current) break; // reached filesystem root
    current = parent;
  }

  // Fall back to the original path
  return resolve(startPath);
}

/**
 * Analyze a workspace root and detect its structure.
 */
export async function discoverWorkspace(rootPath: string): Promise<Workspace> {
  const absRoot = resolve(rootPath);
  const isMonorepo = await detectMonorepo(absRoot);
  const projects = isMonorepo ? await detectProjects(absRoot) : [];

  return {
    rootPath: absRoot,
    isMonorepo,
    projects,
  };
}

async function detectMonorepo(rootPath: string): Promise<boolean> {
  // Check for pnpm-workspace.yaml
  if (existsSync(join(rootPath, 'pnpm-workspace.yaml'))) {
    return true;
  }

  // Check for workspaces field in package.json
  const pkgPath = join(rootPath, 'package.json');
  if (existsSync(pkgPath)) {
    try {
      const content = await readFile(pkgPath, 'utf-8');
      const pkg = JSON.parse(content);
      if (pkg.workspaces) return true;
    } catch {
      // Invalid package.json, not a monorepo
    }
  }

  // Check for lerna.json
  if (existsSync(join(rootPath, 'lerna.json'))) {
    return true;
  }

  return false;
}

async function detectProjects(rootPath: string): Promise<DetectedProject[]> {
  const projects: DetectedProject[] = [];

  // Try to read workspace globs from pnpm-workspace.yaml or package.json
  const globs = await getWorkspaceGlobs(rootPath);

  // For simplicity, check common patterns: apps/*, packages/*
  const dirs = globs.length > 0 ? globs : ['apps/*', 'packages/*'];

  for (const glob of dirs) {
    // Simple glob resolution: just handle "dir/*" patterns
    const base = glob.replace(/\/\*$/, '');
    const basePath = join(rootPath, base);

    if (!existsSync(basePath)) continue;

    const { readdirSync } = await import('node:fs');
    const entries = readdirSync(basePath, { withFileTypes: true });

    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      const projectPath = join(basePath, entry.name);
      const hasPackageJson = existsSync(join(projectPath, 'package.json'));

      projects.push({
        name: entry.name,
        rootPath: projectPath,
        relativePath: normalizePath(relativeTo(rootPath, projectPath)),
        hasPackageJson,
      });
    }
  }

  return projects;
}

async function getWorkspaceGlobs(rootPath: string): Promise<string[]> {
  // Try pnpm-workspace.yaml
  const pnpmPath = join(rootPath, 'pnpm-workspace.yaml');
  if (existsSync(pnpmPath)) {
    const content = await readFile(pnpmPath, 'utf-8');
    // Simple YAML parsing for "packages:" list
    const match = content.match(/packages:\s*\n((?:\s+-\s+.+\n?)*)/);
    if (match) {
      return match[1]
        .split('\n')
        .map((line) => line.replace(/^\s+-\s+/, '').replace(/['"`]/g, '').trim())
        .filter((line) => line.length > 0);
    }
  }

  // Try package.json workspaces
  const pkgPath = join(rootPath, 'package.json');
  if (existsSync(pkgPath)) {
    try {
      const content = await readFile(pkgPath, 'utf-8');
      const pkg = JSON.parse(content);
      if (Array.isArray(pkg.workspaces)) {
        return pkg.workspaces;
      }
      if (pkg.workspaces?.packages) {
        return pkg.workspaces.packages;
      }
    } catch {
      // Ignore
    }
  }

  return [];
}
