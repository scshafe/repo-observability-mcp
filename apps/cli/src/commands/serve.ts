import type { Command } from 'commander';
import { resolve } from 'node:path';

export function registerServeCommand(program: Command) {
  program
    .command('serve')
    .description('Launch the MCP server')
    .argument('[path]', 'workspace path', '.')
    .action(async (path: string) => {
      const workspacePath = resolve(path);
      console.log(`Starting MCP server for ${workspacePath}...`);
      console.log('Use this configuration in your MCP client:');
      console.log();
      console.log(JSON.stringify({
        mcpServers: {
          'code-insight': {
            command: 'node',
            args: [resolve('node_modules/@code-insight/mcp-server/dist/index.js'), '--repo', workspacePath],
          },
        },
      }, null, 2));
      console.log();
      console.log('Or run the MCP server directly:');
      console.log(`  npx code-insight-mcp --repo ${workspacePath}`);
    });
}
