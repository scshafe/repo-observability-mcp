import { CodeInsightEngine, type WorkspaceStatus, type SearchResult } from '@code-insight/core';
import type { Route } from '@code-insight/shared';

// Workspace path from environment variable or default
const WORKSPACE_PATH = process.env.CODE_INSIGHT_WORKSPACE ?? process.cwd();

let engineInstance: CodeInsightEngine | null = null;

function getEngine(): CodeInsightEngine {
  if (!engineInstance) {
    engineInstance = new CodeInsightEngine({
      workspacePath: WORKSPACE_PATH,
      config: process.env.CODE_INSIGHT_CONFIG
        ? JSON.parse(process.env.CODE_INSIGHT_CONFIG)
        : undefined,
    });
  }
  return engineInstance;
}

export async function getWorkspaceStatus(): Promise<WorkspaceStatus> {
  const engine = getEngine();
  return engine.getStatus();
}

export async function getRoutes(): Promise<Route[]> {
  const engine = getEngine();
  const result = await engine.findRoutes();
  return result.items;
}

export async function searchSymbols(query: string): Promise<SearchResult[]> {
  const engine = getEngine();
  return engine.search(query, { limit: 50 });
}

export async function getGraphStats(): Promise<{
  nodesByKind: Array<{ kind: string; count: number }>;
  edgesByKind: Array<{ kind: string; count: number }>;
  topFiles: Array<{ file: string; count: number }>;
}> {
  const engine = getEngine();
  await engine.getStatus(); // ensure indexed

  // Access the engine's internal state through public queries
  const status = await engine.getStatus();

  // Build stats from search results
  const allSymbols = await engine.search('', { limit: 1000 });

  // Count by type
  const kindCounts = new Map<string, number>();
  for (const s of allSymbols) {
    const kind = s.type;
    kindCounts.set(kind, (kindCounts.get(kind) ?? 0) + 1);
  }

  const nodesByKind = [...kindCounts.entries()]
    .map(([kind, count]) => ({ kind, count }))
    .sort((a, b) => b.count - a.count);

  // File symbol counts
  const fileCounts = new Map<string, number>();
  for (const s of allSymbols) {
    if (s.type === 'symbol') {
      fileCounts.set(s.filePath, (fileCounts.get(s.filePath) ?? 0) + 1);
    }
  }

  const topFiles = [...fileCounts.entries()]
    .map(([file, count]) => ({ file, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);

  return {
    nodesByKind,
    edgesByKind: [
      { kind: 'imports', count: status.edgeCount },
    ],
    topFiles,
  };
}
