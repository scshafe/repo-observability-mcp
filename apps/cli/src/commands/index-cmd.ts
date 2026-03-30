import type { Command } from 'commander';
import { CodeInsightEngine } from '@code-insight/core';
import { resolve } from 'node:path';

export function registerIndexCommand(program: Command) {
  program
    .command('index')
    .description('Index a workspace')
    .argument('[path]', 'path to workspace root', '.')
    .option('--json', 'output as JSON')
    .action(async (path: string, opts: { json?: boolean }) => {
      const workspacePath = resolve(path);
      const engine = new CodeInsightEngine({ workspacePath });

      try {
        const result = await engine.index();

        if (opts.json) {
          console.log(JSON.stringify(result, null, 2));
        } else {
          console.log(`Indexed ${workspacePath}`);
          console.log(`  Files:   ${result.fileCount}`);
          console.log(`  Symbols: ${result.symbolCount}`);
          console.log(`  Edges:   ${result.edgeCount}`);
          console.log(`  Routes:  ${result.routeCount}`);
          console.log(`  Time:    ${result.durationMs}ms`);
          if (result.fromCache) {
            console.log(`  (loaded from cache)`);
          }
        }
      } catch (error) {
        console.error('Index failed:', error);
        process.exit(1);
      }
    });
}
