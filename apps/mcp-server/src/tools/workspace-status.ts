import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { CodeInsightEngine } from '@code-insight/core';

export function registerWorkspaceStatusTool(server: McpServer, engine: CodeInsightEngine) {
  server.registerTool(
    'workspace_status',
    {
      description:
        'Get the current workspace indexing status, including file count, symbol count, route count, and last indexed time.',
      inputSchema: {},
    },
    async () => {
      const status = await engine.getStatus();

      const lines = [
        `Workspace: ${status.rootPath}`,
        `Monorepo: ${status.isMonorepo ? 'yes' : 'no'}`,
        `Projects: ${status.projectCount}`,
        `Files: ${status.fileCount}`,
        `Symbols: ${status.symbolCount}`,
        `Edges: ${status.edgeCount}`,
        `Routes: ${status.routeCount}`,
        `Last indexed: ${status.lastIndexedAt ?? 'never'}`,
        `Cache dir: ${status.cacheDir}`,
      ];

      return {
        content: [{ type: 'text' as const, text: lines.join('\n') }],
      };
    },
  );
}
