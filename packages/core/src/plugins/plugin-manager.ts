import type { CodeInsightPlugin, PluginFileContext, PluginEnrichResult } from './types.js';
import type { SymbolGraph } from '../graph/types.js';

/**
 * Manages plugin lifecycle and orchestration.
 * Provides error isolation — one plugin failing doesn't crash the system.
 */
export class PluginManager {
  private plugins: CodeInsightPlugin[] = [];

  register(plugin: CodeInsightPlugin): void {
    this.plugins.push(plugin);
  }

  async setupAll(workspacePath: string): Promise<void> {
    const active: CodeInsightPlugin[] = [];

    for (const plugin of this.plugins) {
      try {
        if (plugin.setup) {
          const ok = await plugin.setup(workspacePath);
          if (!ok) {
            console.error(`Plugin "${plugin.name}" setup returned false, skipping`);
            continue;
          }
        }
        active.push(plugin);
      } catch (error) {
        console.error(`Plugin "${plugin.name}" setup failed:`, error);
      }
    }

    this.plugins = active;
  }

  /**
   * Run all plugins' enrichFile for a given file context.
   * Returns merged results from all plugins.
   */
  enrichFile(context: PluginFileContext): PluginEnrichResult {
    const merged: PluginEnrichResult = {
      additionalSymbols: [],
      additionalNodes: [],
      additionalEdges: [],
    };

    for (const plugin of this.plugins) {
      if (!plugin.supportsFile(context.sourceFile)) continue;
      if (!plugin.enrichFile) continue;

      try {
        const result = plugin.enrichFile(context);
        if (!result) continue;

        if (result.additionalSymbols) {
          merged.additionalSymbols!.push(...result.additionalSymbols);
        }
        if (result.additionalNodes) {
          merged.additionalNodes!.push(...result.additionalNodes);
        }
        if (result.additionalEdges) {
          merged.additionalEdges!.push(...result.additionalEdges);
        }
      } catch (error) {
        console.error(`Plugin "${plugin.name}" enrichFile failed for ${context.sourceFile.relativePath}:`, error);
      }
    }

    return merged;
  }

  /**
   * Run all plugins' enrichGraph after the full graph is built.
   */
  enrichGraph(graph: SymbolGraph, files: PluginFileContext[]): void {
    for (const plugin of this.plugins) {
      if (!plugin.enrichGraph) continue;

      try {
        plugin.enrichGraph(graph, files);
      } catch (error) {
        console.error(`Plugin "${plugin.name}" enrichGraph failed:`, error);
      }
    }
  }

  getPluginNames(): string[] {
    return this.plugins.map((p) => p.name);
  }
}
