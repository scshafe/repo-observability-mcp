import { edgeId } from '@code-insight/shared';
import type { SourceFile } from '@code-insight/shared';
import type { CodeInsightPlugin, PluginFileContext, PluginEnrichResult, PluginEdge } from './types.js';
import type { SymbolGraph } from '../graph/types.js';
import type { TSNode } from '../parser/ts-node.js';

/**
 * React framework plugin.
 * Analyzes component trees, hook dependencies, and prop types.
 */
export function createReactPlugin(): CodeInsightPlugin {
  return {
    name: 'framework-react',
    description: 'React support — component trees, hook dependencies, JSX usage analysis',

    supportsFile(file: SourceFile): boolean {
      return file.language === 'tsx' || file.language === 'jsx';
    },

    enrichFile(context: PluginFileContext): PluginEnrichResult | null {
      const edges: PluginEdge[] = [];

      // Find JSX component references in this file
      const jsxComponents = findJsxComponentUsage(context.tree.rootNode);

      // For each JSX component used, find if it matches an imported symbol
      for (const compName of jsxComponents) {
        const importSpec = context.imports.find(
          (imp) => imp.specifiers.some((s) => s.name === compName || s.alias === compName),
        );
        if (!importSpec) continue;

        // This file renders the component — create a "references" edge
        // from this file to the component's file (already handled by
        // import edges, but we annotate with JSX usage metadata)
      }

      // Detect hook usage within components
      const hookCalls = context.calls.filter(
        (c) => c.calledName.startsWith('use') &&
          c.calledName.length > 3 &&
          c.calledName[3] === c.calledName[3].toUpperCase(),
      );

      // Create edges from component symbols to hook symbols they use
      for (const hookCall of hookCalls) {
        if (!hookCall.callerName) continue;

        // The caller is a component, the calledName is a hook
        const callerSymbol = context.symbols.find((s) => s.name === hookCall.callerName);
        if (!callerSymbol || (callerSymbol.kind !== 'component' && callerSymbol.kind !== 'function')) continue;

        // Look for the hook in imports
        const hookImport = context.imports.find(
          (imp) => imp.specifiers.some((s) => s.name === hookCall.calledName),
        );

        if (hookImport) {
          // The hook is imported — the call edge will be created by the
          // standard call extractor. We just annotate for metadata.
        }
      }

      if (edges.length === 0) return null;
      return { additionalEdges: edges };
    },

    enrichGraph(graph: SymbolGraph, files: PluginFileContext[]): void {
      // Build component render tree: component A renders component B
      for (const ctx of files) {
        if (ctx.sourceFile.language !== 'tsx' && ctx.sourceFile.language !== 'jsx') continue;

        const components = ctx.symbols.filter((s) => s.kind === 'component');
        if (components.length === 0) continue;

        // Find JSX tags that reference imported components
        const jsxComponents = findJsxComponentUsage(ctx.tree.rootNode);
        const importedComponents = new Set<string>();

        for (const imp of ctx.imports) {
          for (const spec of imp.specifiers) {
            if (jsxComponents.has(spec.name) || jsxComponents.has(spec.alias ?? '')) {
              importedComponents.add(spec.name);
            }
          }
        }

        // For each component in this file, create "renders" relationship
        // to imported components it uses in JSX
        for (const component of components) {
          const componentSymbols = graph.getNodesByKind('symbol').filter(
            (n) => n.label === component.name && n.fileId === ctx.sourceFile.id,
          );
          if (componentSymbols.length === 0) continue;

          for (const importedComp of importedComponents) {
            const targetSymbols = graph.getNodesByKind('symbol').filter(
              (n) => n.label === importedComp && n.kind === 'symbol',
            );
            if (targetSymbols.length === 0) continue;

            // Add a depends_on edge for component -> rendered component
            graph.addEdge({
              id: edgeId(componentSymbols[0].id, targetSymbols[0].id, 'depends_on'),
              fromId: componentSymbols[0].id,
              toId: targetSymbols[0].id,
              kind: 'depends_on',
              fileId: ctx.sourceFile.id,
            });
          }
        }
      }

      // Annotate hook symbols with their consumers
      const hookSymbols = graph.getNodesByKind('symbol').filter(
        (n) => (n.metadata.symbolKind as string) === 'hook',
      );
      for (const hook of hookSymbols) {
        const callerEdges = graph.getEdgesTo(hook.id).filter((e) => e.kind === 'calls');
        (hook.metadata as Record<string, unknown>).consumerCount = callerEdges.length;
      }
    },
  };
}

/**
 * Find all PascalCase JSX tag names used in a tree.
 */
function findJsxComponentUsage(rootNode: TSNode): Set<string> {
  const components = new Set<string>();

  walkNode(rootNode, (node) => {
    if (node.type === 'jsx_opening_element' || node.type === 'jsx_self_closing_element') {
      const nameNode = node.childForFieldName('name') ?? node.namedChildren[0];
      if (nameNode) {
        const name = nameNode.text;
        // PascalCase = React component (not HTML element)
        if (name && name[0] === name[0].toUpperCase() && name[0] !== name[0].toLowerCase()) {
          components.add(name);
        }
      }
    }
  });

  return components;
}

function walkNode(node: TSNode, callback: (node: TSNode) => void): void {
  callback(node);
  for (let i = 0; i < node.childCount; i++) {
    const child = node.child(i);
    if (child) walkNode(child, callback);
  }
}
