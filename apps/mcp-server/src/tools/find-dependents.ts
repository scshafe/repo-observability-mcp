import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { CodeInsightEngine } from '@code-insight/core';

export function registerFindDependentsTool(server: McpServer, engine: CodeInsightEngine) {
  server.registerTool(
    'find_dependents',
    {
      description:
        'Find all files that transitively depend on a given file. Returns files ranked by distance (closest first).',
      inputSchema: {
        filePath: z.string().describe('File path to find dependents for (substring match)'),
      },
    },
    async ({ filePath }) => {
      const result = await engine.findDependents(filePath);

      if (result.items.length === 0) {
        return {
          content: [{ type: 'text' as const, text: `No dependents found for "${filePath}"` }],
        };
      }

      const text = result.items
        .map((r) => `${r.filePath} (distance: ${r.distance})`)
        .join('\n');

      return {
        content: [
          {
            type: 'text' as const,
            text: `Found ${result.totalCount} file(s) depending on "${filePath}":\n\n${text}`,
          },
        ],
      };
    },
  );
}
