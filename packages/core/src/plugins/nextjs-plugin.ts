import { edgeId } from '@code-insight/shared';
import type { SourceFile } from '@code-insight/shared';
import type { CodeInsightPlugin, PluginFileContext, PluginEnrichResult, PluginNode, PluginEdge } from './types.js';
import type { SymbolGraph } from '../graph/types.js';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Next.js framework plugin.
 * Detects App Router and Pages Router conventions:
 * - page.tsx -> page routes
 * - route.ts -> API routes (with HTTP method detection)
 * - layout.tsx -> layout routes
 * - middleware.ts -> middleware
 * - server actions
 */
export function createNextjsPlugin(): CodeInsightPlugin {
  let isNextProject = false;

  return {
    name: 'framework-nextjs',
    description: 'Next.js framework support — route detection, layouts, middleware, server actions',

    setup(workspacePath: string): boolean {
      // Detect if this is a Next.js project
      isNextProject =
        existsSync(join(workspacePath, 'next.config.js')) ||
        existsSync(join(workspacePath, 'next.config.mjs')) ||
        existsSync(join(workspacePath, 'next.config.ts')) ||
        existsSync(join(workspacePath, 'app')) ||
        existsSync(join(workspacePath, 'pages'));
      return isNextProject;
    },

    supportsFile(file: SourceFile): boolean {
      if (!isNextProject) return false;
      const p = file.relativePath;
      return (
        p.startsWith('app/') ||
        p.startsWith('pages/') ||
        p.startsWith('src/app/') ||
        p.startsWith('src/pages/') ||
        p === 'middleware.ts' ||
        p === 'middleware.js' ||
        p === 'src/middleware.ts' ||
        p === 'src/middleware.js'
      );
    },

    enrichFile(context: PluginFileContext): PluginEnrichResult | null {
      const nodes: PluginNode[] = [];
      const edges: PluginEdge[] = [];

      // Detect server actions ("use server" directive)
      const hasUseServer = context.symbols.some(() => {
        // Check if file starts with "use server" directive
        const firstChild = context.tree.rootNode.child(0);
        if (firstChild?.type === 'expression_statement') {
          const str = firstChild.child(0);
          return str?.type === 'string' && (str.text === "'use server'" || str.text === '"use server"');
        }
        return false;
      });

      if (hasUseServer) {
        // Mark all exported functions as server actions
        for (const sym of context.symbols) {
          if (sym.exportStatus !== 'none' && (sym.kind === 'function' || sym.kind === 'variable')) {
            nodes.push({
              id: `server-action:${context.sourceFile.relativePath}:${sym.name}`,
              kind: 'symbol',
              label: sym.name,
              fileId: context.sourceFile.id,
              metadata: {
                symbolKind: 'function',
                isServerAction: true,
                exportStatus: sym.exportStatus,
                range: sym.range,
              },
            });
          }
        }
      }

      // Detect HTTP method exports in route handlers
      const relPath = context.sourceFile.relativePath;
      if (relPath.match(/\/route\.[jt]sx?$/)) {
        const httpMethods = context.symbols
          .filter(
            (s) =>
              s.exportStatus !== 'none' &&
              ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'].includes(s.name),
          )
          .map((s) => s.name);

        if (httpMethods.length > 0) {
          // Find the route node for this file and update its metadata
          // This will be handled in enrichGraph since we need graph access
        }
      }

      if (nodes.length === 0 && edges.length === 0) return null;
      return { additionalNodes: nodes, additionalEdges: edges };
    },

    enrichGraph(graph: SymbolGraph, files: PluginFileContext[]): void {
      // Update route nodes with detected HTTP methods from actual exports
      for (const ctx of files) {
        const relPath = ctx.sourceFile.relativePath;
        if (!relPath.match(/\/route\.[jt]sx?$/)) continue;

        const httpMethods = ctx.symbols
          .filter(
            (s) =>
              s.exportStatus !== 'none' &&
              ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'].includes(s.name),
          )
          .map((s) => s.name);

        if (httpMethods.length === 0) continue;

        // Find the route node connected to this file
        const routeEdges = graph.getEdgesFrom(ctx.sourceFile.id).filter(
          (e) => e.kind === 'exposes_route',
        );
        for (const edge of routeEdges) {
          const routeNode = graph.getNode(edge.toId);
          if (routeNode) {
            // Update with actual detected methods
            (routeNode.metadata as Record<string, unknown>).httpMethods = httpMethods;
            (routeNode.metadata as Record<string, unknown>).detectedMethods = true;
          }
        }
      }

      // Detect layout hierarchy (which pages are under which layouts)
      const layouts = files.filter((f) => f.sourceFile.relativePath.match(/\/layout\.[jt]sx?$/));
      for (const layout of layouts) {
        const layoutDir = layout.sourceFile.relativePath.replace(/\/layout\.[jt]sx?$/, '');
        const pagesUnder = files.filter((f) => {
          const p = f.sourceFile.relativePath;
          return (
            p.startsWith(layoutDir + '/') &&
            p.match(/\/page\.[jt]sx?$/) &&
            p !== layout.sourceFile.relativePath
          );
        });

        for (const page of pagesUnder) {
          graph.addEdge({
            id: edgeId(page.sourceFile.id, layout.sourceFile.id, 'depends_on'),
            fromId: page.sourceFile.id,
            toId: layout.sourceFile.id,
            kind: 'depends_on',
          });
        }
      }
    },
  };
}
