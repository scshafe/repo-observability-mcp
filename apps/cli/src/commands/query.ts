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
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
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
    .description('Find files that import the file containing a symbol')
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

  query
    .command('callers')
    .description('Find functions that call a given symbol')
    .requiredOption('--symbol <name>', 'symbol name')
    .option('--path <path>', 'workspace path', '.')
    .option('--json', 'output as JSON')
    .action(async (opts: { symbol: string; path: string; json?: boolean }) => {
      const engine = new CodeInsightEngine({ workspacePath: resolve(opts.path) });
      const result = await engine.findCallers({ symbolName: opts.symbol });

      if (opts.json) {
        console.log(JSON.stringify(result, null, 2));
      } else {
        if (result.items.length === 0) {
          console.log(`No callers found for "${opts.symbol}"`);
        } else {
          console.log(`Callers of "${opts.symbol}":`);
          for (const item of result.items) {
            console.log(`  ${item.callerName} (${item.callerKind}) — ${item.callerFile}`);
          }
        }
      }
    });

  query
    .command('dependents')
    .description('Find files that transitively depend on a file')
    .requiredOption('--file <path>', 'file path')
    .option('--path <path>', 'workspace path', '.')
    .option('--json', 'output as JSON')
    .action(async (opts: { file: string; path: string; json?: boolean }) => {
      const engine = new CodeInsightEngine({ workspacePath: resolve(opts.path) });
      const result = await engine.findDependents(opts.file);

      if (opts.json) {
        console.log(JSON.stringify(result, null, 2));
      } else {
        if (result.items.length === 0) {
          console.log(`No dependents found for "${opts.file}"`);
        } else {
          console.log(`Files depending on "${opts.file}":`);
          for (const item of result.items) {
            console.log(`  ${item.filePath} (distance: ${item.distance})`);
          }
        }
      }
    });

  query
    .command('impact')
    .description('Analyze impact of changing a file or symbol')
    .option('--file <path>', 'file path to analyze')
    .option('--symbol <name>', 'symbol name to analyze')
    .option('--path <path>', 'workspace path', '.')
    .option('--json', 'output as JSON')
    .action(async (opts: { file?: string; symbol?: string; path: string; json?: boolean }) => {
      if (!opts.file && !opts.symbol) {
        console.error('Provide --file or --symbol');
        process.exit(1);
      }
      const engine = new CodeInsightEngine({ workspacePath: resolve(opts.path) });
      const result = await engine.analyzeImpact({
        filePath: opts.file,
        symbolName: opts.symbol,
      });

      if (opts.json) {
        console.log(JSON.stringify(result, null, 2));
      } else {
        const target = opts.file ?? opts.symbol;
        if (result.items.length === 0) {
          console.log(`No impact detected for "${target}"`);
        } else {
          console.log(`Impact of changing "${target}":`);
          for (const item of result.items) {
            const route = item.routePath ? ` [route: ${item.routePath}]` : '';
            console.log(`  ${item.filePath} (${item.relationship}, distance: ${item.distance})${route}`);
          }
        }
      }
    });
}
