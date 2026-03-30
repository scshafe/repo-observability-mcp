import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { CodeInsightEngine } from '@code-insight/core';
import { registerFindSymbolTool } from './tools/find-symbol.js';
import { registerFindReferencesTool } from './tools/find-references.js';
import { registerFindRoutesTool } from './tools/find-routes.js';
import { registerSearchCodebaseTool } from './tools/search-codebase.js';
import { registerWorkspaceStatusTool } from './tools/workspace-status.js';
import { registerFindCallersTool } from './tools/find-callers.js';
import { registerFindDependentsTool } from './tools/find-dependents.js';
import { registerImpactAnalysisTool } from './tools/impact-analysis.js';
import { registerSummarizeFileTool, registerSummarizeSymbolTool } from './tools/summarize.js';

// Parse --repo argument
const repoArg = process.argv.find((_, i) => process.argv[i - 1] === '--repo');
const workspacePath = repoArg ?? process.cwd();

const engine = new CodeInsightEngine({ workspacePath });

const server = new McpServer({
  name: 'code-insight',
  version: '0.0.1',
});

// Register all tools
registerFindSymbolTool(server, engine);
registerFindReferencesTool(server, engine);
registerFindRoutesTool(server, engine);
registerSearchCodebaseTool(server, engine);
registerWorkspaceStatusTool(server, engine);
registerFindCallersTool(server, engine);
registerFindDependentsTool(server, engine);
registerImpactAnalysisTool(server, engine);
registerSummarizeFileTool(server, engine);
registerSummarizeSymbolTool(server, engine);

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error(`Code Insight MCP server running on stdio (workspace: ${workspacePath})`);
}

main().catch((error) => {
  console.error('Fatal error:', error);
  process.exit(1);
});
