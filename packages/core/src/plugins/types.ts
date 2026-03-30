import type { SourceFile, GraphNode, GraphEdge, Range } from '@code-insight/shared';
import type { TSTree } from '../parser/ts-node.js';
import type { ExtractedSymbol, ExtractedImport, ExtractedExport } from '../parser/types.js';
import type { ExtractedCall } from '../parser/call-extractor.js';
import type { SymbolGraph } from '../graph/types.js';

/**
 * A parsed file with all extraction results, passed to plugins for enrichment.
 */
export interface PluginFileContext {
  sourceFile: SourceFile;
  tree: TSTree;
  symbols: ExtractedSymbol[];
  imports: ExtractedImport[];
  exports: ExtractedExport[];
  calls: ExtractedCall[];
}

/**
 * Additional nodes a plugin wants to add to the graph.
 */
export interface PluginNode {
  id: string;
  kind: GraphNode['kind'];
  label: string;
  fileId?: string;
  metadata: Record<string, unknown>;
}

/**
 * Additional edges a plugin wants to add to the graph.
 */
export interface PluginEdge {
  id: string;
  fromId: string;
  toId: string;
  kind: GraphEdge['kind'];
  fileId?: string;
  range?: Range;
}

/**
 * Result returned by a plugin's enrichFile method.
 */
export interface PluginEnrichResult {
  additionalSymbols?: ExtractedSymbol[];
  additionalNodes?: PluginNode[];
  additionalEdges?: PluginEdge[];
}

/**
 * The plugin interface. Plugins are loaded by the engine and called
 * during the indexing pipeline.
 */
export interface CodeInsightPlugin {
  /** Unique name for this plugin. */
  name: string;

  /** Human-readable description. */
  description: string;

  /**
   * Called once when the plugin is loaded.
   * Return false to indicate the plugin should be skipped
   * (e.g., if required dependencies are not installed).
   */
  setup?(workspacePath: string): Promise<boolean> | boolean;

  /**
   * Return true if this plugin wants to process the given file.
   */
  supportsFile(file: SourceFile): boolean;

  /**
   * Enrich a single file's data. Called after tree-sitter parsing.
   * Can return additional symbols, nodes, and edges.
   */
  enrichFile?(context: PluginFileContext): PluginEnrichResult | null;

  /**
   * Called after all files have been parsed and the initial graph is built.
   * Can add cross-file edges or global enrichment.
   */
  enrichGraph?(graph: SymbolGraph, files: PluginFileContext[]): void;
}
