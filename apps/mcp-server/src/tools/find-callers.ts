import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { CodeInsightEngine } from '@code-insight/core';

export function registerFindCallersTool(server: McpServer, engine: CodeInsightEngine) {
  server.registerTool(
    'find_callers',
    {
      description:
        'Find all functions/symbols that call a given function. Returns caller names, files, and kinds.',
      inputSchema: {
        symbolName: z.string().describe('Name of the function to find callers for'),
        filePath: z.string().optional().describe('Narrow to symbol in a specific file'),
      },
    },
    async ({ symbolName, filePath }) => {
      const result = await engine.findCallers({ symbolName, filePath });

      if (result.items.length === 0) {
        return {
          content: [{ type: 'text' as const, text: `No callers found for "${symbolName}"` }],
        };
      }

      const text = result.items
        .map((r) => `${r.callerName} (${r.callerKind}) — ${r.callerFile}`)
        .join('\n');

      return {
        content: [
          {
            type: 'text' as const,
            text: `Found ${result.totalCount} caller(s) of "${symbolName}":\n\n${text}`,
          },
        ],
      };
    },
  );
}
