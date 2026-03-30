import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { CodeInsightEngine } from '@code-insight/core';

export function registerFindSymbolTool(server: McpServer, engine: CodeInsightEngine) {
  server.registerTool(
    'find_symbol',
    {
      description:
        'Find a symbol (function, class, interface, type, variable, component, hook) by name. Returns file path, kind, export status, and source location.',
      inputSchema: {
        name: z.string().describe('Symbol name to search for (case insensitive, prefix match supported)'),
        kind: z
          .enum(['function', 'class', 'interface', 'type_alias', 'variable', 'component', 'hook', 'enum', 'namespace'])
          .optional()
          .describe('Filter by symbol kind'),
        filePath: z.string().optional().describe('Filter by file path (substring match)'),
      },
    },
    async ({ name, kind, filePath }) => {
      const result = await engine.findSymbol({ name, kind, filePath });

      if (result.items.length === 0) {
        return {
          content: [{ type: 'text' as const, text: `No symbols found matching "${name}"` }],
        };
      }

      const text = result.items
        .map(
          (s) =>
            `${s.name} (${s.kind}) — ${s.filePath}:${s.range.startLine} [${s.exportStatus}]`,
        )
        .join('\n');

      return {
        content: [
          {
            type: 'text' as const,
            text: `Found ${result.totalCount} symbol(s):\n\n${text}`,
          },
        ],
      };
    },
  );
}
