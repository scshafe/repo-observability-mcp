import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';

const server = new McpServer({
  name: 'code-insight',
  version: '0.0.1',
});

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error('Code Insight MCP server running on stdio');
}

main().catch((error) => {
  console.error('Fatal error:', error);
  process.exit(1);
});
