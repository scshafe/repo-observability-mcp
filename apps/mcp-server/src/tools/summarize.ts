import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { CodeInsightEngine } from '@code-insight/core';

export function registerSummarizeFileTool(server: McpServer, engine: CodeInsightEngine) {
  server.registerTool(
    'summarize_file',
    {
      description:
        'Generate a summary of a file including its symbols, imports, exports, routes, and relationships.',
      inputSchema: {
        filePath: z.string().describe('File path to summarize (relative to workspace root)'),
      },
    },
    async ({ filePath }) => {
      const result = await engine.summarizeFile(filePath);

      if (!result) {
        return {
          content: [{ type: 'text' as const, text: `File not found: "${filePath}"` }],
        };
      }

      const text = [
        result.description,
        '',
        `Language: ${result.language}`,
        `Symbols (${result.symbols.length}): ${result.symbols.join(', ') || 'none'}`,
        `Exports (${result.exports.length}): ${result.exports.join(', ') || 'none'}`,
        `Imports (${result.imports.length}): ${result.imports.join(', ') || 'none'}`,
        `Routes: ${result.routes.join(', ') || 'none'}`,
        `Dependents: ${result.dependents}`,
        `Dependencies: ${result.dependencies}`,
      ].join('\n');

      return {
        content: [{ type: 'text' as const, text }],
      };
    },
  );
}

export function registerSummarizeSymbolTool(server: McpServer, engine: CodeInsightEngine) {
  server.registerTool(
    'summarize_symbol',
    {
      description:
        'Generate a summary of a symbol including its type, location, callers, callees, and export status.',
      inputSchema: {
        symbolName: z.string().describe('Symbol name to summarize'),
      },
    },
    async ({ symbolName }) => {
      const result = await engine.summarizeSymbol(symbolName);

      if (!result) {
        return {
          content: [{ type: 'text' as const, text: `Symbol not found: "${symbolName}"` }],
        };
      }

      const text = [
        result.description,
        '',
        `Kind: ${result.kind}`,
        `File: ${result.filePath}`,
        `Export: ${result.exportStatus}`,
        `Callers (${result.callers.length}): ${result.callers.join(', ') || 'none'}`,
        `Callees (${result.callees.length}): ${result.callees.join(', ') || 'none'}`,
      ].join('\n');

      return {
        content: [{ type: 'text' as const, text }],
      };
    },
  );
}
