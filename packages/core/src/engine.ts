import { resolve, join } from 'node:path';
import { createHash } from 'node:crypto';
import type { SourceFile, QueryResult, Route } from '@code-insight/shared';
import { edgeId } from '@code-insight/shared';
import { loadConfig, mergeConfig } from './config/loader.js';
import type { CodeInsightConfig } from './config/schema.js';
import { createIgnoreFilter } from './ignore/layered-ignore.js';
import { findWorkspaceRoot, discoverWorkspace } from './workspace/discovery.js';
import { collectFiles } from './workspace/file-collector.js';
import { initParser, parseSource } from './parser/tree-sitter-parser.js';
import { LanguageRegistry, getBuiltinProviders } from './languages/index.js';
import { createTypeChecker, resolveReExports, extractTypeHierarchy } from './parser/ts-checker.js';
import { createSymbolGraph } from './graph/symbol-graph.js';
import { buildGraph, type ParsedFileData } from './graph/graph-builder.js';
import type { SymbolGraph } from './graph/types.js';
import { findSymbol } from './query/find-symbol.js';
import { findReferences } from './query/find-references.js';
import { findRoutes } from './query/find-routes.js';
import { findCallers } from './query/find-callers.js';
import type { FindCallersInput, CallerResult } from './query/find-callers.js';
import { findDependents } from './query/find-dependents.js';
import type { DependentResult } from './query/find-dependents.js';
import { analyzeImpact } from './query/impact-analysis.js';
import type { ImpactAnalysisInput, ImpactResult } from './query/impact-analysis.js';
import type { FindSymbolInput, SymbolResult, FindReferencesInput, ReferenceResult } from './query/types.js';
import { search } from './search/searcher.js';
import type { SearchOptions, SearchResult } from './search/types.js';
import { restoreGraph, findStaleFiles } from './storage/json-cache.js';
import { createStorageBackend } from './storage/backend-factory.js';
import type { StorageBackend } from './storage/backend.js';
import { PluginManager, getBuiltinPlugins } from './plugins/index.js';
import type { PluginFileContext } from './plugins/types.js';
import { readFile } from 'node:fs/promises';
import { summarizeFile, summarizeSymbol, summarizeRoute } from './summarize/deterministic-summarizer.js';
import { SummaryCache } from './summarize/summary-cache.js';
import type { FileSummary, SymbolSummary, RouteSummary } from './summarize/types.js';

export interface EngineOptions {
  workspacePath?: string;
  config?: Record<string, unknown>;
}

export interface IndexResult {
  fileCount: number;
  symbolCount: number;
  edgeCount: number;
  routeCount: number;
  durationMs: number;
  fromCache: boolean;
}

export interface WorkspaceStatus {
  rootPath: string;
  indexed: boolean;
  isMonorepo: boolean;
  projectCount: number;
  fileCount: number;
  symbolCount: number;
  edgeCount: number;
  routeCount: number;
  lastIndexedAt: string | null;
  cacheDir: string;
}

export class CodeInsightEngine {
  private workspacePath: string;
  private configOverrides?: Record<string, unknown>;
  private config: CodeInsightConfig | null = null;
  private graph: SymbolGraph = createSymbolGraph();
  private files: SourceFile[] = [];
  private lastIndexedAt: string | null = null;
  private indexed = false;
  private storageBackend: StorageBackend | null = null;
  private languageRegistry = new LanguageRegistry();
  private pluginManager = new PluginManager();
  private pluginContexts: PluginFileContext[] = [];
  private summaryCache = new SummaryCache();

  constructor(options: EngineOptions = {}) {
    // Auto-discover workspace root from the given path
    this.workspacePath = findWorkspaceRoot(resolve(options.workspacePath ?? '.'));
    this.configOverrides = options.config;
  }

  /**
   * Index the workspace: discover files, parse, build graph, persist.
   * Supports incremental re-indexing when a cache exists with matching config.
   */
  async index(): Promise<IndexResult> {
    const start = Date.now();

    // Load config
    this.config = this.configOverrides
      ? mergeConfig(this.configOverrides)
      : await loadConfig(this.workspacePath);

    const cacheDir = join(this.workspacePath, this.config.indexing.cacheDir);
    const configHash = createHash('sha256')
      .update(JSON.stringify(this.config))
      .digest('hex')
      .slice(0, 16);

    // Initialize storage backend
    if (!this.storageBackend) {
      this.storageBackend = createStorageBackend(this.config, cacheDir);
    }

    // Setup language providers (needed for both incremental and full paths)
    if (this.languageRegistry.getAll().length === 0) {
      for (const provider of getBuiltinProviders()) {
        this.languageRegistry.register(provider);
      }
    }

    // Initialize parser
    await initParser();

    // Discover workspace and collect current files
    const ignoreFilter = await createIgnoreFilter(
      this.workspacePath,
      this.config.workspace.ignore,
    );
    const { files } = await collectFiles(this.workspacePath, ignoreFilter, {
      maxFileSizeKb: this.config.workspace.maxFileSizeKb,
      languages: this.config.parsers.languages,
    });

    // Try incremental re-indexing from cache
    const cached = await this.storageBackend!.load();
    if (cached && cached.meta.configHash === configHash) {
      const { added, modified, removed } = findStaleFiles(files, cached.files);
      const changedCount = added.length + modified.length + removed.length;

      if (changedCount === 0) {
        // No changes — load entirely from cache
        restoreGraph(this.graph, cached);
        this.files = cached.files;
        this.lastIndexedAt = cached.meta.timestamp;
        this.indexed = true;

        return {
          fileCount: cached.meta.fileCount,
          symbolCount: cached.meta.symbolCount,
          edgeCount: cached.meta.edgeCount,
          routeCount: this.graph.getNodesByKind('route').length,
          durationMs: Date.now() - start,
          fromCache: true,
        };
      }

      // Incremental: restore cached graph, then update only changed files
      restoreGraph(this.graph, cached);

      // Remove stale nodes/edges for deleted and modified files
      const staleFiles = [...removed, ...modified];
      for (const file of staleFiles) {
        // First remove all symbol/route nodes contained by this file
        const containsEdges = this.graph.getEdgesFrom(file.id).filter(
          (e) => e.kind === 'contains' || e.kind === 'exposes_route',
        );
        for (const edge of containsEdges) {
          this.graph.removeNode(edge.toId);
        }
        // Then remove the file node itself
        this.graph.removeNode(file.id);
      }

      // Parse only new and modified files
      const filesToParse = [...added, ...modified];
      const parsedFiles: ParsedFileData[] = [];
      for (const file of filesToParse) {
        try {
          const provider = this.languageRegistry.getProviderForFile(file.relativePath);
          const source = await readFile(file.path, 'utf-8');
          const tree = await parseSource(source, file.language);
          parsedFiles.push({
            sourceFile: file,
            symbols: provider ? provider.extractSymbols(tree, file.language) : [],
            imports: provider ? provider.extractImports(tree, file.language) : [],
            exports: provider ? provider.extractExports(tree, file.language) : [],
            calls: provider ? provider.extractCalls(tree, file.language) : [],
          });
        } catch (error) {
          console.error(`Failed to parse ${file.relativePath}:`, error);
        }
      }

      // Rebuild graph for changed files (adding to existing graph)
      if (parsedFiles.length > 0) {
        buildGraph(this.graph, parsedFiles);
      }

      // Type-aware enrichment (optional)
      if (this.config.parsers.typeAware) {
        this.enrichWithTypeInfo();
      }

      this.files = files;
      this.lastIndexedAt = new Date().toISOString();
      this.indexed = true;

      await this.storageBackend!.save(files, this.graph, configHash);

      return {
        fileCount: files.length,
        symbolCount: this.graph.getNodesByKind('symbol').length,
        edgeCount: this.graph.edgeCount,
        routeCount: this.graph.getNodesByKind('route').length,
        durationMs: Date.now() - start,
        fromCache: false,
      };
    }

    // Full re-index (no cache or config changed)
    this.files = files;

    // Setup plugins
    for (const plugin of getBuiltinPlugins()) {
      this.pluginManager.register(plugin);
    }
    await this.pluginManager.setupAll(this.workspacePath);

    const parsedFiles: ParsedFileData[] = [];
    const pluginEnrichments: import('./plugins/types.js').PluginEnrichResult[] = [];
    this.pluginContexts = [];
    for (const file of files) {
      try {
        const provider = this.languageRegistry.getProviderForFile(file.relativePath);
        const source = await readFile(file.path, 'utf-8');
        const tree = await parseSource(source, file.language);
        const symbols = provider ? provider.extractSymbols(tree, file.language) : [];
        const imports = provider ? provider.extractImports(tree, file.language) : [];
        const exports = provider ? provider.extractExports(tree, file.language) : [];
        const calls = provider ? provider.extractCalls(tree, file.language) : [];

        const pluginCtx: PluginFileContext = {
          sourceFile: file, tree, symbols, imports, exports, calls,
        };

        // Run plugin file enrichment once, store results
        const enrichment = this.pluginManager.enrichFile(pluginCtx);
        if (enrichment.additionalSymbols?.length) {
          symbols.push(...enrichment.additionalSymbols);
        }

        parsedFiles.push({ sourceFile: file, symbols, imports, exports, calls });
        this.pluginContexts.push(pluginCtx);
        pluginEnrichments.push(enrichment);
      } catch (error) {
        console.error(`Failed to parse ${file.relativePath}:`, error);
      }
    }

    this.graph.clear();
    buildGraph(this.graph, parsedFiles);

    // Apply plugin-generated nodes and edges (from the single enrichFile call)
    for (const enrichment of pluginEnrichments) {
      if (enrichment.additionalNodes) {
        for (const node of enrichment.additionalNodes) {
          this.graph.addNode(node);
        }
      }
      if (enrichment.additionalEdges) {
        for (const edge of enrichment.additionalEdges) {
          this.graph.addEdge(edge);
        }
      }
    }

    // Run plugin graph enrichment (cross-file)
    this.pluginManager.enrichGraph(this.graph, this.pluginContexts);

    // Type-aware enrichment (optional)
    if (this.config.parsers.typeAware) {
      this.enrichWithTypeInfo();
    }

    this.lastIndexedAt = new Date().toISOString();
    this.indexed = true;

    await this.storageBackend!.save(files, this.graph, configHash);

    return {
      fileCount: files.length,
      symbolCount: this.graph.getNodesByKind('symbol').length,
      edgeCount: this.graph.edgeCount,
      routeCount: this.graph.getNodesByKind('route').length,
      durationMs: Date.now() - start,
      fromCache: false,
    };
  }

  /**
   * Enrich the graph with type-checker information:
   * - Re-export resolution through barrel files
   * - Type hierarchy edges (extends, implements)
   */
  private enrichWithTypeInfo(): void {
    const tcResult = createTypeChecker(this.workspacePath);
    if (!tcResult) {
      console.error('Type-aware mode enabled but tsconfig not found or invalid. Falling back to tree-sitter only.');
      return;
    }

    try {
      // Re-export resolution
      const reExports = resolveReExports(tcResult, this.workspacePath);
      for (const re of reExports) {
        // Find the re-exporting file's symbol node and the original symbol node
        const originalSymbols = this.graph.getNodesByKind('symbol').filter(
          (n) => n.label === re.originalName,
        );
        if (originalSymbols.length === 0) continue;

        // Add a "references" edge from any file that imports the re-export
        // to the original definition
        const originalNode = originalSymbols[0];
        if (originalNode.metadata) {
          (originalNode.metadata as Record<string, unknown>).reExportedAs = re.exportName;
          (originalNode.metadata as Record<string, unknown>).reExportedFrom = re.originalFile;
        }
      }

      // Type hierarchy
      const hierarchyEdges = extractTypeHierarchy(tcResult, this.workspacePath);
      for (const he of hierarchyEdges) {
        // Find child and parent symbol nodes
        const childNodes = this.graph.getNodesByKind('symbol').filter(
          (n) => n.label === he.childName,
        );
        const parentNodes = this.graph.getNodesByKind('symbol').filter(
          (n) => n.label === he.parentName,
        );

        if (childNodes.length === 0 || parentNodes.length === 0) continue;

        const childNode = childNodes[0];
        const parentNode = parentNodes[0];

        const edgeKind = he.relationship === 'extends' ? 'depends_on' : 'depends_on';
        const eid = edgeId(childNode.id, parentNode.id, edgeKind);

        this.graph.addEdge({
          id: eid,
          fromId: childNode.id,
          toId: parentNode.id,
          kind: edgeKind,
          fileId: childNode.fileId,
          range: he.range,
        });

        // Relationship type (extends/implements) is available via the
        // type hierarchy extraction, but the edge kind 'depends_on'
        // captures the structural dependency for graph traversal.
      }
    } catch (error) {
      console.error('Type-aware enrichment failed:', error);
      // Non-fatal — graph still has tree-sitter data
    }
  }

  /**
   * Ensure the engine is indexed before running queries.
   */
  private async ensureIndexed(): Promise<void> {
    if (!this.indexed) {
      await this.index();
    }
  }

  async findSymbol(input: FindSymbolInput): Promise<QueryResult<SymbolResult>> {
    await this.ensureIndexed();
    return findSymbol(this.graph, input);
  }

  async findReferences(input: FindReferencesInput): Promise<QueryResult<ReferenceResult>> {
    await this.ensureIndexed();
    return findReferences(this.graph, input);
  }

  async findCallers(input: FindCallersInput): Promise<QueryResult<CallerResult>> {
    await this.ensureIndexed();
    return findCallers(this.graph, input);
  }

  async findDependents(filePath: string): Promise<QueryResult<DependentResult>> {
    await this.ensureIndexed();
    return findDependents(this.graph, filePath);
  }

  async analyzeImpact(input: ImpactAnalysisInput): Promise<QueryResult<ImpactResult>> {
    await this.ensureIndexed();
    return analyzeImpact(this.graph, input);
  }

  async findRoutes(pattern?: string): Promise<QueryResult<Route>> {
    await this.ensureIndexed();
    return findRoutes(this.graph, pattern);
  }

  async search(query: string, options?: SearchOptions): Promise<SearchResult[]> {
    await this.ensureIndexed();
    return search(this.graph, query, options);
  }

  async summarizeFile(filePath: string): Promise<FileSummary | null> {
    await this.ensureIndexed();
    const cacheKey = SummaryCache.cacheKey(`file:${filePath}`, this.graph.edgeCount);
    const cached = this.summaryCache.get(cacheKey);
    if (cached) {
      return JSON.parse(cached);
    }
    const result = summarizeFile(this.graph, filePath);
    if (result) {
      this.summaryCache.set(cacheKey, JSON.stringify(result));
    }
    return result;
  }

  async summarizeSymbol(symbolName: string): Promise<SymbolSummary | null> {
    await this.ensureIndexed();
    const cacheKey = SummaryCache.cacheKey(`symbol:${symbolName}`, this.graph.edgeCount);
    const cached = this.summaryCache.get(cacheKey);
    if (cached) {
      return JSON.parse(cached);
    }
    const result = summarizeSymbol(this.graph, symbolName);
    if (result) {
      this.summaryCache.set(cacheKey, JSON.stringify(result));
    }
    return result;
  }

  async summarizeRoute(routePath: string): Promise<RouteSummary | null> {
    await this.ensureIndexed();
    const cacheKey = SummaryCache.cacheKey(`route:${routePath}`, this.graph.edgeCount);
    const cached = this.summaryCache.get(cacheKey);
    if (cached) {
      return JSON.parse(cached);
    }
    const result = summarizeRoute(this.graph, routePath);
    if (result) {
      this.summaryCache.set(cacheKey, JSON.stringify(result));
    }
    return result;
  }

  async getStatus(): Promise<WorkspaceStatus> {
    await this.ensureIndexed();
    const config = this.config ?? await loadConfig(this.workspacePath);
    const ws = await discoverWorkspace(this.workspacePath);

    return {
      rootPath: this.workspacePath,
      indexed: this.indexed,
      isMonorepo: ws.isMonorepo,
      projectCount: ws.projects.length,
      fileCount: this.files.length,
      symbolCount: this.graph.getNodesByKind('symbol').length,
      edgeCount: this.graph.edgeCount,
      routeCount: this.graph.getNodesByKind('route').length,
      lastIndexedAt: this.lastIndexedAt,
      cacheDir: config.indexing.cacheDir,
    };
  }
}
