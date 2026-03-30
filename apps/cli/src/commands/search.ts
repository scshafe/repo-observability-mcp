import type { Command } from 'commander';
import { CodeInsightEngine } from '@code-insight/core';
import { resolve } from 'node:path';

export function registerSearchCommand(program: Command) {
  program
    .command('search')
    .description('Search the codebase')
    .argument('<query>', 'search query')
    .option('--limit <n>', 'max results', '20')
    .option('--path <path>', 'workspace path', '.')
    .option('--json', 'output as JSON')
    .action(async (query: string, opts: { limit: string; path: string; json?: boolean }) => {
      const engine = new CodeInsightEngine({ workspacePath: resolve(opts.path) });
      const results = await engine.search(query, { limit: parseInt(opts.limit, 10) });

      if (opts.json) {
        console.log(JSON.stringify(results, null, 2));
      } else {
        if (results.length === 0) {
          console.log(`No results for "${query}"`);
        } else {
          for (const result of results) {
            console.log(`[${result.type}] ${result.name} — ${result.filePath} (score: ${result.score})`);
          }
        }
      }
    });
}
