import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { CodeInsightEngine } from '@code-insight/core';

export function registerImpactAnalysisTool(server: McpServer, engine: CodeInsightEngine) {
  server.registerTool(
    'impact_analysis',
    {
      description:
        'Analyze the impact of changing a file or symbol. Returns all files that would be affected, ranked by distance. Includes route impact detection.',
      inputSchema: {
        filePath: z.string().optional().describe('File path to analyze impact for'),
        symbolName: z.string().optional().describe('Symbol name to analyze impact for'),
      },
    },
    async ({ filePath, symbolName }) => {
      if (!filePath && !symbolName) {
        return {
          content: [{ type: 'text' as const, text: 'Provide either filePath or symbolName' }],
        };
      }

      const result = await engine.analyzeImpact({ filePath, symbolName });

      if (result.items.length === 0) {
        const target = filePath ?? symbolName;
        return {
          content: [{ type: 'text' as const, text: `No impact detected for "${target}"` }],
        };
      }

      const text = result.items
        .map((r) => {
          const route = r.routePath ? ` [route: ${r.routePath}]` : '';
          return `${r.filePath} (${r.relationship}, distance: ${r.distance})${route}`;
        })
        .join('\n');

      const target = filePath ?? symbolName;
      return {
        content: [
          {
            type: 'text' as const,
            text: `Impact analysis for "${target}" — ${result.totalCount} file(s) affected:\n\n${text}`,
          },
        ],
      };
    },
  );
}
