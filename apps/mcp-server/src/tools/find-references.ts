import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { CodeInsightEngine } from '@code-insight/core';

export function registerFindReferencesTool(server: McpServer, engine: CodeInsightEngine) {
  server.registerTool(
    'find_references',
    {
      description:
        'Find all files that import the file containing a given symbol. Operates at file-level granularity. For call-level tracking, use find_callers.',
      inputSchema: {
        symbolName: z.string().describe('Name of the symbol to find references for'),
        filePath: z.string().optional().describe('Narrow to symbol in a specific file'),
      },
    },
    async ({ symbolName, filePath }) => {
      const result = await engine.findReferences({ symbolName, filePath });

      if (result.items.length === 0) {
        return {
          content: [
            { type: 'text' as const, text: `No references found for "${symbolName}"` },
          ],
        };
      }

      const text = result.items
        .map((r) => `${r.fromFile} imports ${r.toFile}`)
        .join('\n');

      return {
        content: [
          {
            type: 'text' as const,
            text: `Found ${result.totalCount} reference(s) to "${symbolName}":\n\n${text}`,
          },
        ],
      };
    },
  );
}
