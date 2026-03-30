import type { Command } from 'commander';
import { CodeInsightEngine } from '@code-insight/core';
import { resolve } from 'node:path';

export function registerSummarizeCommand(program: Command) {
  const summarize = program
    .command('summarize')
    .description('Generate summaries of files, symbols, or routes');

  summarize
    .command('file')
    .description('Summarize a file')
    .argument('<filePath>', 'file path to summarize')
    .option('--path <path>', 'workspace path', '.')
    .option('--json', 'output as JSON')
    .action(async (filePath: string, opts: { path: string; json?: boolean }) => {
      const engine = new CodeInsightEngine({ workspacePath: resolve(opts.path) });
      const result = await engine.summarizeFile(filePath);

      if (!result) {
        console.log(`File not found: "${filePath}"`);
        return;
      }

      if (opts.json) {
        console.log(JSON.stringify(result, null, 2));
      } else {
        console.log(result.description);
      }
    });

  summarize
    .command('symbol')
    .description('Summarize a symbol')
    .argument('<symbolName>', 'symbol name to summarize')
    .option('--path <path>', 'workspace path', '.')
    .option('--json', 'output as JSON')
    .action(async (symbolName: string, opts: { path: string; json?: boolean }) => {
      const engine = new CodeInsightEngine({ workspacePath: resolve(opts.path) });
      const result = await engine.summarizeSymbol(symbolName);

      if (!result) {
        console.log(`Symbol not found: "${symbolName}"`);
        return;
      }

      if (opts.json) {
        console.log(JSON.stringify(result, null, 2));
      } else {
        console.log(result.description);
      }
    });

  summarize
    .command('route')
    .description('Summarize a route')
    .argument('<routePath>', 'route path to summarize')
    .option('--path <path>', 'workspace path', '.')
    .option('--json', 'output as JSON')
    .action(async (routePath: string, opts: { path: string; json?: boolean }) => {
      const engine = new CodeInsightEngine({ workspacePath: resolve(opts.path) });
      const result = await engine.summarizeRoute(routePath);

      if (!result) {
        console.log(`Route not found: "${routePath}"`);
        return;
      }

      if (opts.json) {
        console.log(JSON.stringify(result, null, 2));
      } else {
        console.log(result.description);
      }
    });
}
