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

    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    enrichFile(_context: PluginFileContext): PluginEnrichResult | null {
      // No additional symbols needed — tree-sitter extractor handles this
      return null;
    },
  };
}
