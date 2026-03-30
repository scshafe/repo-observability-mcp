import type { Command } from 'commander';
import { CodeInsightEngine } from '@code-insight/core';
import { resolve } from 'node:path';

export function registerQueryCommand(program: Command) {
  const query = program
    .command('query')
    .description('Run structured queries against the index');

  query
    .command('symbol')
    .description('Find a symbol by name')
    .requiredOption('--name <name>', 'symbol name to search for')
    .option('--kind <kind>', 'filter by symbol kind')
    .option('--path <path>', 'workspace path', '.')
    .option('--json', 'output as JSON')
    .action(async (opts: { name: string; kind?: string; path: string; json?: boolean }) => {
      const engine = new CodeInsightEngine({ workspacePath: resolve(opts.path) });
      const result = await engine.findSymbol({
        name: opts.name,
        kind: opts.kind as any,
      });

      if (opts.json) {
        console.log(JSON.stringify(result, null, 2));
      } else {
        if (result.items.length === 0) {
          console.log(`No symbols found matching "${opts.name}"`);
        } else {
          for (const item of result.items) {
            console.log(`${item.name} (${item.kind}) — ${item.filePath}:${item.range.startLine}`);
          }
        }
      }
    });

  query
    .command('references')
    .description('Find files that reference a symbol')
    .requiredOption('--symbol <name>', 'symbol name')
    .option('--path <path>', 'workspace path', '.')
    .option('--json', 'output as JSON')
    .action(async (opts: { symbol: string; path: string; json?: boolean }) => {
      const engine = new CodeInsightEngine({ workspacePath: resolve(opts.path) });
      const result = await engine.findReferences({ symbolName: opts.symbol });

      if (opts.json) {
        console.log(JSON.stringify(result, null, 2));
      } else {
        if (result.items.length === 0) {
          console.log(`No references found for "${opts.symbol}"`);
        } else {
          console.log(`Files referencing "${opts.symbol}":`);
          for (const item of result.items) {
            console.log(`  ${item.fromFile} -> ${item.toFile}`);
          }
        }
      }
    });

  query
    .command('routes')
    .description('Find Next.js routes')
    .option('--pattern <pattern>', 'filter routes by pattern')
    .option('--path <path>', 'workspace path', '.')
    .option('--json', 'output as JSON')
    .action(async (opts: { pattern?: string; path: string; json?: boolean }) => {
      const engine = new CodeInsightEngine({ workspacePath: resolve(opts.path) });
      const result = await engine.findRoutes(opts.pattern);

      if (opts.json) {
        console.log(JSON.stringify(result, null, 2));
      } else {
        if (result.items.length === 0) {
          console.log('No routes found');
        } else {
          for (const route of result.items) {
            const methods = route.httpMethods ? ` [${route.httpMethods.join(', ')}]` : '';
            console.log(`${route.path} (${route.type})${methods} — ${route.filePath}`);
          }
        }
      }
    });
}
