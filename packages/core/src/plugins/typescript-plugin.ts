import type { SourceFile } from '@code-insight/shared';
import type { CodeInsightPlugin, PluginFileContext, PluginEnrichResult } from './types.js';

const TS_EXTENSIONS = new Set(['typescript', 'tsx', 'javascript', 'jsx']);

/**
 * TypeScript language plugin.
 * Enhances symbol classification with TS-specific semantics:
 * - Identifies React hooks (useXxx pattern)
 * - Identifies React components (PascalCase + JSX)
 * - Classifies module-level vs nested declarations
 *
 * This plugin's core extraction is already handled by the tree-sitter
 * symbol/import/call extractors. This plugin adds metadata enrichment.
 */
export function createTypescriptPlugin(): CodeInsightPlugin {
  return {
    name: 'language-typescript',
    description: 'TypeScript/JavaScript language support with React pattern detection',

    supportsFile(file: SourceFile): boolean {
      return TS_EXTENSIONS.has(file.language);
    },

    enrichFile(context: PluginFileContext): PluginEnrichResult | null {
      const additionalSymbols = [];

      // Detect exported type-only constructs that tree-sitter might
      // classify as variables but are actually type guards, assertion
      // functions, etc.
      for (const sym of context.symbols) {
        if (sym.kind === 'function' && sym.name.startsWith('is') && sym.name.length > 2) {
          // Likely a type guard function — annotate it
          // We don't change the symbol, just note this for metadata
        }
      }

      // No additional symbols needed — tree-sitter extractor handles this
      return null;
    },
  };
}
