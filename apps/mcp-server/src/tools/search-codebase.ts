import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { CodeInsightEngine } from '@code-insight/core';

export function registerSearchCodebaseTool(server: McpServer, engine: CodeInsightEngine) {
  server.registerTool(
    'search_codebase',
    {
      description:
        'Search the codebase for symbols, files, and routes matching a query. Returns ranked results with relevance scores.',
      inputSchema: {
        query: z.string().describe('Search query (matches symbol names, file paths, route paths)'),
        limit: z.number().optional().default(20).describe('Maximum number of results (default 20)'),
      },
    },
    async ({ query, limit }) => {
      const results = await engine.search(query, { limit });

      if (results.length === 0) {
        return {
          content: [{ type: 'text' as const, text: `No results for "${query}"` }],
        };
      }

      const text = results
        .map((r) => `[${r.type}] ${r.name} — ${r.filePath} (score: ${r.score})`)
        .join('\n');

      return {
        content: [
          {
            type: 'text' as const,
            text: `Found ${results.length} result(s) for "${query}":\n\n${text}`,
          },
        ],
      };
    },
  );
}
