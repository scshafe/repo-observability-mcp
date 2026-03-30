import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { CodeInsightEngine } from '@code-insight/core';

export function registerFindRoutesTool(server: McpServer, engine: CodeInsightEngine) {
  server.registerTool(
    'find_routes',
    {
      description:
        'Find Next.js routes detected in the codebase. Returns route paths, handler files, types (page/api/layout), and HTTP methods.',
      inputSchema: {
        pattern: z.string().optional().describe('Filter routes by path pattern (substring match)'),
      },
    },
    async ({ pattern }) => {
      const result = await engine.findRoutes(pattern);

      if (result.items.length === 0) {
        return {
          content: [{ type: 'text' as const, text: 'No routes found' }],
        };
      }

      const text = result.items
        .map((r) => {
          const methods = r.httpMethods ? ` [${r.httpMethods.join(', ')}]` : '';
          return `${r.path} (${r.type})${methods} — ${r.filePath}`;
        })
        .join('\n');

      return {
        content: [
          {
            type: 'text' as const,
            text: `Found ${result.totalCount} route(s):\n\n${text}`,
          },
        ],
      };
    },
  );
}
