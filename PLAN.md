# Implementation Plan

## Planned directory and file structure

This is the complete file tree for Phase 1 (working local tool). Files are created incrementally across steps — not all at once.

```text
.
├── apps/
│   ├── cli/
│   │   ├── src/
│   │   │   ├── index.ts                    # entry point (#!/usr/bin/env node)
│   │   │   └── commands/
│   │   │       ├── index-cmd.ts            # insight index <path>
│   │   │       ├── query.ts                # insight query <type> [options]
│   │   │       ├── search.ts               # insight search <query>
│   │   │       └── serve.ts                # insight serve [options]
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   └── tsup.config.ts
│   └── mcp-server/
│       ├── src/
│       │   ├── index.ts                    # entry point (stdio transport)
│       │   └── tools/
│       │       ├── find-symbol.ts
│       │       ├── find-references.ts
│       │       ├── find-routes.ts
│       │       ├── search-codebase.ts
│       │       └── workspace-status.ts
│       ├── package.json
│       ├── tsconfig.json
│       └── tsup.config.ts
├── packages/
│   ├── core/
│   │   ├── src/
│   │   │   ├── index.ts                    # public API barrel
│   │   │   ├── workspace/
│   │   │   │   ├── discovery.ts            # repo root + monorepo detection
│   │   │   │   ├── file-collector.ts       # file walking + filtering
│   │   │   │   └── types.ts
│   │   │   ├── ignore/
│   │   │   │   ├── defaults.ts             # built-in ignore patterns
│   │   │   │   ├── gitignore-reader.ts     # parse .gitignore files
│   │   │   │   └── layered-ignore.ts       # compose ignore sources
│   │   │   ├── parser/
│   │   │   │   ├── tree-sitter-parser.ts   # tree-sitter wrapper
│   │   │   │   ├── symbol-extractor.ts     # extract declarations from AST
│   │   │   │   ├── import-extractor.ts     # extract import/export statements
│   │   │   │   └── types.ts               # ParsedFile, ExtractedSymbol, etc.
│   │   │   ├── graph/
│   │   │   │   ├── symbol-graph.ts         # in-memory graph data structure
│   │   │   │   ├── graph-builder.ts        # build graph from extracted data
│   │   │   │   └── types.ts               # GraphNode, GraphEdge, etc.
│   │   │   ├── query/
│   │   │   │   ├── find-symbol.ts          # symbol lookup by name/path
│   │   │   │   ├── find-references.ts      # who imports/uses this symbol
│   │   │   │   ├── find-routes.ts          # Next.js route detection
│   │   │   │   └── types.ts               # query result shapes
│   │   │   ├── search/
│   │   │   │   ├── searcher.ts             # name/path/content search
│   │   │   │   └── types.ts
│   │   │   ├── storage/
│   │   │   │   ├── json-cache.ts           # read/write .codeinsight/
│   │   │   │   └── types.ts
│   │   │   ├── config/
│   │   │   │   ├── loader.ts              # find + load config file
│   │   │   │   ├── defaults.ts            # zero-config defaults
│   │   │   │   └── schema.ts              # zod schema for config
│   │   │   └── engine.ts                   # top-level orchestrator
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   ├── tsup.config.ts
│   │   └── vitest.config.ts
│   └── shared/
│       ├── src/
│       │   ├── index.ts
│       │   ├── types.ts                    # core DTOs (Symbol, Reference, etc.)
│       │   ├── ids.ts                      # deterministic id generation
│       │   ├── result.ts                   # Result<T, E> type
│       │   ├── paths.ts                    # path normalization utilities
│       │   └── errors.ts                   # error classes
│       ├── package.json
│       ├── tsconfig.json
│       └── tsup.config.ts
├── examples/
│   └── sample-next-app/                    # fixture repo for integration tests
│       ├── app/
│       │   ├── page.tsx
│       │   ├── layout.tsx
│       │   ├── api/
│       │   │   └── users/
│       │   │       └── route.ts
│       │   └── dashboard/
│       │       └── page.tsx
│       ├── lib/
│       │   ├── auth.ts
│       │   ├── db.ts
│       │   └── utils.ts
│       ├── components/
│       │   ├── header.tsx
│       │   └── user-card.tsx
│       ├── package.json
│       └── tsconfig.json
├── turbo.json
├── pnpm-workspace.yaml
├── tsconfig.base.json
├── package.json
├── vitest.config.ts
├── eslint.config.mjs
├── .prettierrc
├── .gitignore
├── README.md
├── ARCHITECTURE.md
└── PLAN.md
```

---

## Technology choices

| Concern | Choice | Version | Rationale |
|---------|--------|---------|-----------|
| Monorepo | pnpm workspaces + Turborepo | pnpm 9, turbo 2.8 | Industry standard, fast, good caching |
| Language | TypeScript (strict, ESM) | 5.7+ | Target ES2022, Node16 module resolution |
| Package build | tsup | 8.5 | Fast, handles ESM/CJS dual output, dts |
| Test | Vitest | 4.1 | Fast, native ESM, monorepo `projects` support |
| Lint | ESLint flat config + typescript-eslint | ESLint 10, ts-eslint 8.57 | Modern flat config, type-aware rules |
| Parser | tree-sitter (native) + tree-sitter-typescript | 0.25 | Fast, works on broken code, no tsconfig needed |
| CLI | Commander.js | 14.x | Mature, TypeScript-native, modular subcommands |
| MCP SDK | @modelcontextprotocol/sdk | 1.28 | Official SDK, stdio transport, zod schemas |
| Validation | zod | 3.25+ | Required by MCP SDK, used throughout |
| Formatting | Prettier | 3.x | Standard formatting |

---

## Phase 1: working local tool

This is the only phase that matters until it ships. Everything below results in a working `insight serve` command that agents can use.

### Step 1.0 — monorepo scaffold

Set up the build infrastructure. No business logic yet, but `pnpm build` and `pnpm test` must work.

- [ ] Initialize root `package.json` (private, `packageManager` field, scripts for build/test/lint)
- [ ] Create `pnpm-workspace.yaml` with `apps/*` and `packages/*`
- [ ] Create `turbo.json` with `build`, `test`, `lint`, `check-types`, `dev` tasks
- [ ] Create `tsconfig.base.json` (strict, ES2022, Node16 module resolution)
- [ ] Create `eslint.config.mjs` (flat config, typescript-eslint recommended)
- [ ] Create `.prettierrc`
- [ ] Create `.gitignore` (node_modules, dist, .turbo, coverage, .codeinsight)
- [ ] Create `vitest.config.ts` with `projects: ['packages/*']`
- [ ] Scaffold `packages/shared` — package.json, tsconfig.json, tsup.config.ts, empty src/index.ts
- [ ] Scaffold `packages/core` — package.json, tsconfig.json, tsup.config.ts, vitest.config.ts, empty src/index.ts
- [ ] Scaffold `apps/cli` — package.json, tsconfig.json, tsup.config.ts, empty src/index.ts with shebang
- [ ] Scaffold `apps/mcp-server` — package.json, tsconfig.json, tsup.config.ts, empty src/index.ts with shebang
- [ ] Run `pnpm install` and verify `pnpm build` succeeds across all packages
- [ ] Verify `pnpm test` runs (even if no tests exist yet)
- [ ] Verify `pnpm lint` runs cleanly

**Testing checkpoint:**
- [ ] `pnpm build` completes without errors
- [ ] `pnpm test` runs without errors
- [ ] `pnpm lint` passes
- [ ] Each package produces output in its `dist/` directory
- [ ] Cross-package imports resolve correctly (cli imports core, core imports shared)

---

### Step 1.1 — shared types and utilities

Define the core domain types that everything else depends on.

- [ ] `packages/shared/src/types.ts` — define core DTOs:
  - `SourceFile` (id, path, relativePath, language, hash, sizeBytes)
  - `Symbol` (id, fileId, name, kind, qualifiedName, exportStatus, range)
  - `SymbolKind` enum (function, class, interface, typeAlias, variable, component, hook, enum, namespace)
  - `Reference` (id, symbolId, fileId, range, referenceKind)
  - `ImportRecord` (source, specifiers, isTypeOnly, range)
  - `ExportRecord` (name, isDefault, isReExport, source, range)
  - `GraphNode` (id, kind, label, fileId, symbolId, metadata)
  - `GraphEdge` (id, fromId, toId, kind, fileId, range)
  - `EdgeKind` enum (imports, exports, contains, references, calls, depends_on, exposes_route)
  - `Range` (startLine, startColumn, endLine, endColumn)
  - `QueryResult<T>` wrapper (items, totalCount, query metadata)
- [ ] `packages/shared/src/ids.ts` — deterministic id generation (hash-based, stable across runs)
- [ ] `packages/shared/src/result.ts` — `Result<T, E>` type for error handling without exceptions
- [ ] `packages/shared/src/paths.ts` — path normalization (relative paths, consistent separators, workspace-relative)
- [ ] `packages/shared/src/errors.ts` — error classes (ParseError, ConfigError, IndexError)
- [ ] `packages/shared/src/index.ts` — barrel export
- [ ] Build and verify exports resolve

**Testing checkpoint:**
- [ ] Unit tests for id generation (determinism, stability)
- [ ] Unit tests for path normalization (cross-platform, edge cases)
- [ ] Unit tests for Result type helpers
- [ ] `pnpm build` succeeds, types are importable from other packages

---

### Step 1.2 — config and ignore system

Zero-config defaults with optional override. This must work before anything else can discover files.

- [ ] `packages/core/src/config/schema.ts` — zod schema for config file:
  - workspace (root, include, ignore, maxFileSizeKb)
  - parsers (languages)
  - indexing (cacheDir)
  - search (enabled)
  - mcp (enabledTools)
- [ ] `packages/core/src/config/defaults.ts` — sensible defaults (all languages enabled, standard ignores, `.codeinsight` cache dir, 500KB file size limit)
- [ ] `packages/core/src/config/loader.ts` — look for `codeinsight.config.ts` or `.codeinsightrc.json` at workspace root, fall back to defaults, merge with overrides
- [ ] `packages/core/src/ignore/defaults.ts` — built-in ignore patterns (.git, node_modules, .codeinsight, dist, build, .next, .turbo, coverage, .env*)
- [ ] `packages/core/src/ignore/gitignore-reader.ts` — parse .gitignore files into pattern lists
- [ ] `packages/core/src/ignore/layered-ignore.ts` — compose built-in + gitignore + config patterns into a single `shouldIgnore(filePath): boolean`

**Testing checkpoint:**
- [ ] Unit tests: config loads defaults when no file exists
- [ ] Unit tests: config merges file overrides with defaults correctly
- [ ] Unit tests: gitignore parser handles standard patterns (globs, negation, comments, blank lines)
- [ ] Unit tests: layered ignore correctly composes all sources
- [ ] Unit tests: `.codeinsight` is always ignored regardless of config

---

### Step 1.3 — workspace discovery and file collection

Find all source files in a repo, respecting ignore rules and size limits.

- [ ] `packages/core/src/workspace/discovery.ts` — detect workspace root (walk up looking for .git, package.json, or pnpm-workspace.yaml), detect monorepo structure (pnpm-workspace.yaml, lerna.json, package.json workspaces), return `Workspace` with detected projects
- [ ] `packages/core/src/workspace/file-collector.ts` — recursively walk filesystem, apply ignore rules, classify files by language (ts/tsx/js/jsx by extension), enforce size limits, compute file hashes (for change detection), return `SourceFile[]`
- [ ] `packages/core/src/workspace/types.ts` — `Workspace`, `Project`, `FileCollectorOptions`

**Testing checkpoint:**
- [ ] Integration test: discovery finds workspace root from nested directory
- [ ] Integration test: file collector against `examples/sample-next-app` returns expected files
- [ ] Integration test: files in node_modules, .git, dist are excluded
- [ ] Integration test: files exceeding size limit are skipped
- [ ] Unit test: language classification by extension

---

### Step 1.4 — tree-sitter parsing

Parse TypeScript/TSX/JS/JSX files into ASTs and extract symbols + imports.

- [ ] `packages/core/src/parser/tree-sitter-parser.ts` — initialize tree-sitter, load TS and TSX grammars, parse a file into a tree-sitter AST, handle parse errors gracefully
- [ ] `packages/core/src/parser/symbol-extractor.ts` — walk AST and extract:
  - function declarations and expressions
  - arrow function assignments (`const foo = () => {}`)
  - class declarations
  - interface declarations
  - type alias declarations
  - enum declarations
  - variable declarations (const/let/var at module scope)
  - React components (functions returning JSX, or arrow functions assigned to PascalCase names)
  - hooks (functions starting with `use`)
  - export status for each symbol (named export, default export, not exported)
  - source ranges for each symbol
- [ ] `packages/core/src/parser/import-extractor.ts` — walk AST and extract:
  - import declarations (source path, named specifiers, default specifier, namespace import, type-only)
  - dynamic imports (`import()`)
  - require calls
  - export declarations (named, default, re-exports from other modules)
  - source ranges for each
- [ ] `packages/core/src/parser/types.ts` — `ParsedFile`, `ExtractedSymbol`, `ExtractedImport`, `ExtractedExport`

**Testing checkpoint:**
- [ ] Unit test: parser handles .ts, .tsx, .js, .jsx files
- [ ] Unit test: symbol extractor finds all declaration types in a fixture file
- [ ] Unit test: import extractor handles named imports, default imports, namespace imports, type-only imports, re-exports
- [ ] Unit test: parser handles files with syntax errors gracefully (partial results, not crash)
- [ ] Unit test: arrow function component detection (PascalCase + JSX return)
- [ ] Unit test: export status correctly identified for all symbol types
- [ ] Integration test: parse all files in `examples/sample-next-app` successfully

---

### Step 1.5 — symbol graph construction

Build the in-memory graph from parsed data.

- [ ] `packages/core/src/graph/types.ts` — `SymbolGraph` interface, graph query methods
- [ ] `packages/core/src/graph/symbol-graph.ts` — in-memory graph implementation:
  - store nodes (files, symbols) and edges (imports, exports, contains, references)
  - index by: symbol name, file path, symbol id, edge kind
  - support queries: nodes by name, edges from/to a node, all nodes of a kind
  - support updates: add/remove nodes and edges (for incremental updates later)
- [ ] `packages/core/src/graph/graph-builder.ts` — orchestrate graph construction:
  - take parsed files as input
  - create file nodes
  - create symbol nodes for each extracted symbol
  - create `contains` edges (file -> symbol)
  - resolve import paths to target files
  - create `imports` edges (file -> file) and `references` edges (file -> symbol where resolvable)
  - create `exports` edges for exported symbols
  - detect Next.js route files by path convention and add `exposes_route` metadata

**Testing checkpoint:**
- [ ] Unit test: graph stores and retrieves nodes correctly
- [ ] Unit test: graph stores and retrieves edges correctly
- [ ] Unit test: graph builder creates correct edges for simple import chains
- [ ] Unit test: import path resolution handles relative paths, index files, package imports
- [ ] Integration test: build graph from `examples/sample-next-app`, verify expected node/edge counts
- [ ] Integration test: verify route nodes are detected for `app/**/page.tsx` and `app/**/route.ts`

---

### Step 1.6 — query system

Provide typed query functions over the graph.

- [ ] `packages/core/src/query/find-symbol.ts` — find symbols by name (exact + prefix match), by file path, by kind, or by qualified name. Return `QueryResult<Symbol>` with file location and export status.
- [ ] `packages/core/src/query/find-references.ts` — given a symbol, find all files that import or reference it. Walk `imports`/`references` edges. Return `QueryResult<Reference>` with file paths and ranges.
- [ ] `packages/core/src/query/find-routes.ts` — find all Next.js routes. Return route path, handler file, HTTP methods (from route.ts exports), and direct dependencies.
- [ ] `packages/core/src/query/types.ts` — query input types, result shapes

**Testing checkpoint:**
- [ ] Unit test: find symbol by exact name returns correct results
- [ ] Unit test: find symbol with no matches returns empty result
- [ ] Unit test: find references returns all importing files
- [ ] Unit test: find routes detects page.tsx and route.ts patterns
- [ ] Integration test: query against fully indexed `examples/sample-next-app`

---

### Step 1.7 — search

Name, path, and content search for fuzzy lookups.

- [ ] `packages/core/src/search/searcher.ts` — in-memory search:
  - symbol name search (fuzzy substring + case-insensitive matching)
  - file path search (substring + glob-like matching)
  - basic content grep (search symbol names and file contents)
  - rank results: exact match > prefix > substring > fuzzy
  - limit result count (default 20)
- [ ] `packages/core/src/search/types.ts` — `SearchResult`, `SearchOptions`

**Testing checkpoint:**
- [ ] Unit test: exact name match ranks highest
- [ ] Unit test: case-insensitive matching works
- [ ] Unit test: path search finds files by partial path
- [ ] Unit test: result limit is enforced
- [ ] Integration test: search "auth" in sample-next-app returns auth-related files/symbols

---

### Step 1.8 — persistence (JSON cache)

Store and load the index from `.codeinsight/` so re-indexing is fast.

- [ ] `packages/core/src/storage/json-cache.ts`:
  - write graph state to `.codeinsight/index.json` (nodes, edges, file metadata)
  - write per-file parse caches to `.codeinsight/cache/` keyed by content hash
  - write `.codeinsight/meta.json` (index version, timestamp, config hash)
  - load existing cache and detect staleness (compare file hashes)
  - skip re-parsing files whose content hash matches cache
- [ ] `packages/core/src/storage/types.ts` — `CacheMetadata`, `SerializedGraph`
- [ ] Check for `.codeinsight` in `.gitignore` and log a warning if missing

**Testing checkpoint:**
- [ ] Unit test: write + read round-trips graph state correctly
- [ ] Unit test: stale detection works (modified file triggers re-parse)
- [ ] Unit test: cache hit skips parsing for unchanged files
- [ ] Unit test: missing `.gitignore` entry produces warning
- [ ] Integration test: index, persist, reload, verify identical query results

---

### Step 1.9 — engine orchestrator

Wire everything together into a single API that the CLI and MCP server both call.

- [ ] `packages/core/src/engine.ts` — `CodeInsightEngine` class:
  - `constructor(options?: { workspacePath?: string; config?: Partial<Config> })`
  - `async index(): Promise<IndexResult>` — run the full pipeline: discover workspace, collect files, parse, build graph, persist. Return stats (file count, symbol count, edge count, duration).
  - `async findSymbol(query: FindSymbolInput): Promise<QueryResult<Symbol>>`
  - `async findReferences(query: FindReferencesInput): Promise<QueryResult<Reference>>`
  - `async findRoutes(): Promise<QueryResult<Route>>`
  - `async search(query: string, options?: SearchOptions): Promise<SearchResult[]>`
  - `async getStatus(): Promise<WorkspaceStatus>` — indexed file count, last indexed time, cache status, detected framework
  - Load from cache on construction if available, skip full re-index if cache is fresh
- [ ] `packages/core/src/index.ts` — export `CodeInsightEngine` and all query/result types

**Testing checkpoint:**
- [ ] Integration test: `new CodeInsightEngine({ workspacePath: 'examples/sample-next-app' })`, call `index()`, then run all query types
- [ ] Integration test: index twice — second run uses cache and is significantly faster
- [ ] Integration test: modify a file, re-index, verify only that file is re-parsed
- [ ] Verify engine API is clean enough for CLI and MCP to use directly without adapters

---

### Step 1.10 — CLI

Thin adapter over the engine. Admin/debug surface, not the primary product.

- [ ] `apps/cli/src/index.ts` — Commander program setup, register all subcommands
- [ ] `apps/cli/src/commands/index-cmd.ts` — `insight index [path]`:
  - default path to cwd
  - call `engine.index()`
  - print stats (files indexed, symbols found, edges created, duration)
  - `--json` flag for machine-readable output
- [ ] `apps/cli/src/commands/query.ts` — `insight query <type> [options]`:
  - `insight query symbol --name <name>` → `engine.findSymbol()`
  - `insight query references --symbol <name>` → `engine.findReferences()`
  - `insight query routes` → `engine.findRoutes()`
  - `--json` flag
- [ ] `apps/cli/src/commands/search.ts` — `insight search <query>`:
  - call `engine.search()`
  - print ranked results with file paths and match context
  - `--json` flag
  - `--limit <n>` option
- [ ] `apps/cli/src/commands/serve.ts` — `insight serve [path]`:
  - index the workspace (or load cache)
  - launch MCP server on stdio
  - print instructions for configuring Claude Code / Claude Desktop
- [ ] Wire `bin` field in `apps/cli/package.json` to built output
- [ ] Verify `npx` execution works from outside the monorepo

**Testing checkpoint:**
- [ ] `insight index examples/sample-next-app` prints correct stats
- [ ] `insight query symbol --name auth` returns results
- [ ] `insight query routes` lists detected routes
- [ ] `insight search "auth"` returns ranked results
- [ ] `--json` flag produces valid JSON for all commands
- [ ] `insight serve` starts and responds to MCP handshake

---

### Step 1.11 — MCP server

The primary delivery surface. Thin adapter using `@modelcontextprotocol/sdk`.

- [ ] `apps/mcp-server/src/index.ts` — create `McpServer`, connect stdio transport, register tools, accept `--repo` arg for workspace path
- [ ] `apps/mcp-server/src/tools/find-symbol.ts`:
  - input: `{ name: string, kind?: string, filePath?: string }`
  - calls `engine.findSymbol()`
  - returns structured JSON with symbol details, file path, range, export status
- [ ] `apps/mcp-server/src/tools/find-references.ts`:
  - input: `{ symbolName: string, filePath?: string }`
  - calls `engine.findReferences()`
  - returns list of files + ranges that reference the symbol
- [ ] `apps/mcp-server/src/tools/find-routes.ts`:
  - input: `{ pattern?: string }`
  - calls `engine.findRoutes()`
  - returns route path, handler file, HTTP methods, dependencies
- [ ] `apps/mcp-server/src/tools/search-codebase.ts`:
  - input: `{ query: string, limit?: number }`
  - calls `engine.search()`
  - returns ranked results with file paths and match context
- [ ] `apps/mcp-server/src/tools/workspace-status.ts`:
  - input: `{}`
  - calls `engine.getStatus()`
  - returns file count, symbol count, last indexed, detected frameworks
- [ ] Ensure all logging goes to stderr (never stdout — stdio transport requirement)
- [ ] Wire `bin` field in `apps/mcp-server/package.json`
- [ ] Auto-index on first tool call if no cache exists

**Testing checkpoint:**
- [ ] MCP server starts and completes handshake via stdio
- [ ] Each tool returns valid MCP response format (`{ content: [{ type: "text", text: ... }] }`)
- [ ] Tool input validation rejects invalid parameters with clear errors
- [ ] `find_symbol` returns correct results for known symbols in sample-next-app
- [ ] `find_references` returns all files importing a given symbol
- [ ] `find_routes` lists all Next.js routes
- [ ] `search_codebase` returns ranked results
- [ ] `workspace_status` returns accurate counts
- [ ] End-to-end: configure MCP server in Claude Code, verify tools appear and return correct results

---

### Step 1.12 — sample fixture and integration tests

Ensure the full pipeline works against a realistic project.

- [ ] Create `examples/sample-next-app/` with:
  - `app/page.tsx` — home page component
  - `app/layout.tsx` — root layout
  - `app/api/users/route.ts` — API route handler (GET, POST)
  - `app/dashboard/page.tsx` — dashboard page importing auth + components
  - `lib/auth.ts` — auth utility exporting `getCurrentUser`, `requireAuth`
  - `lib/db.ts` — database utility exporting `getDb`, `query`
  - `lib/utils.ts` — shared utilities
  - `components/header.tsx` — header component importing auth
  - `components/user-card.tsx` — user card component
  - `package.json` and `tsconfig.json`
- [ ] Write end-to-end integration tests that:
  - index the sample app
  - verify symbol count is within expected range
  - verify `findSymbol("getCurrentUser")` returns `lib/auth.ts`
  - verify `findReferences("getCurrentUser")` returns dashboard page + header
  - verify `findRoutes()` returns `/`, `/dashboard`, `/api/users`
  - verify `search("auth")` returns auth-related files ranked first
  - verify cache persistence + reload produces identical results

**Testing checkpoint:**
- [ ] All integration tests pass
- [ ] `pnpm test` passes across entire monorepo
- [ ] `pnpm build` succeeds
- [ ] `pnpm lint` passes
- [ ] Manual test: `insight serve examples/sample-next-app` works with Claude Code

---

## Phase 1 complete definition of done

All of the following must be true before Phase 1 is considered complete:

- [ ] `pnpm build && pnpm test && pnpm lint` all pass
- [ ] `insight index <path>` indexes a real TypeScript/Next.js repo and prints stats
- [ ] `insight serve <path>` launches an MCP server that Claude Code can connect to
- [ ] All 5 MCP tools return correct results against the sample fixture
- [ ] Re-indexing unchanged files uses cache (measurably faster than first run)
- [ ] `.codeinsight/` directory is the only artifact written to consumer repos
- [ ] Tool warns if `.codeinsight` is not in `.gitignore`
- [ ] No runtime dependencies on native compilation except tree-sitter (which has prebuilds)

---

## Phase 2: deeper intelligence

Prerequisites: Phase 1 complete.

### Step 2.0 — callers and dependents graph

- [ ] Extend graph builder to track which symbols are called/used within function bodies (not just import-level)
- [ ] Add `calls` edges to the graph (function A calls function B)
- [ ] `engine.findCallers(symbolName)` — who calls this function
- [ ] `engine.findDependents(filePath)` — what files transitively depend on this file
- [ ] MCP tool: `find_callers`
- [ ] CLI: `insight query callers --symbol <name>`

**Testing checkpoint:**
- [ ] Unit test: callers detected for function calls within bodies
- [ ] Integration test: findCallers returns correct results in sample-next-app
- [ ] MCP tool returns valid results

### Step 2.1 — impact analysis

- [ ] `engine.analyzeImpact(target)` — given a file or symbol, compute the transitive set of files/symbols affected by a change
- [ ] Walk dependency graph outward from target, collect all reachable nodes
- [ ] Rank by distance from target (closer = more likely impacted)
- [ ] MCP tool: `impact_analysis`
- [ ] CLI: `insight query impact --file <path>` or `--symbol <name>`

**Testing checkpoint:**
- [ ] Integration test: impact analysis on `lib/auth.ts` returns dashboard, header, api routes
- [ ] Verify ranking — direct importers ranked higher than transitive
- [ ] MCP tool returns valid results

### Step 2.2 — SQLite persistence (FTS5)

- [ ] Replace JSON cache with SQLite for graph + search index
- [ ] Use FTS5 virtual table for full-text search over symbol names, file paths, and content snippets
- [ ] Maintain JSON export for debugging/portability
- [ ] Benchmark: search should be noticeably faster on large repos

**Testing checkpoint:**
- [ ] All existing tests pass with SQLite backend
- [ ] FTS5 search returns same results as in-memory searcher
- [ ] Performance benchmark on a 5k+ file repo

### Step 2.3 — incremental re-indexing

- [ ] On `index()`, compare file hashes with stored state
- [ ] Only re-parse changed files
- [ ] Remove stale nodes/edges for deleted files
- [ ] Update graph and search index incrementally
- [ ] `insight watch` command for file-change-driven updates

**Testing checkpoint:**
- [ ] Modify one file, re-index, verify only that file is re-parsed
- [ ] Delete a file, re-index, verify its nodes/edges are removed
- [ ] `insight watch` detects file changes and updates index

---

## Phase 3: type-aware resolution

Prerequisites: Phase 2 complete.

- [ ] Optional TypeScript type checker integration via `ts.createProgram`
- [ ] Resolve symbols through re-exports and barrel files
- [ ] Add type hierarchy edges (extends, implements)
- [ ] Richer call graph from type information (method calls on typed variables)
- [ ] Config flag to enable/disable type-aware mode (disabled by default due to speed)
- [ ] Fallback gracefully when tsconfig is missing or invalid

**Testing checkpoint:**
- [ ] Re-export resolution works through barrel files
- [ ] Type hierarchy edges detected for class extends/implements
- [ ] Performance regression test: type-aware mode on a 10k-file repo completes in < 60s
- [ ] Fallback to tree-sitter-only mode when tsconfig is invalid

---

## Phase 4: plugin system

Prerequisites: Phase 3 complete.

- [ ] Extract plugin-sdk package from hardcoded TS/Next.js support
- [ ] Define plugin interface: `setup`, `supportsFile`, `extractSymbols`, `extractEdges`, `registerQueries`
- [ ] Migrate TypeScript language support to a plugin
- [ ] Migrate Next.js framework support to a plugin
- [ ] Add React plugin (component trees, hook dependencies, prop types)
- [ ] Plugin discovery and loading from config
- [ ] Plugin error isolation (one plugin failing doesn't crash the system)

**Testing checkpoint:**
- [ ] All existing tests pass after plugin extraction
- [ ] A third-party plugin can be loaded from config
- [ ] Plugin failure is isolated and logged

---

## Phase 5: summarization

Prerequisites: Phase 2 complete (can be done in parallel with Phase 3/4).

- [ ] Deterministic summaries (template-based, no LLM): file summary, symbol summary, route summary
- [ ] Summary context packing from graph neighborhoods
- [ ] Optional LLM-backed summary provider abstraction
- [ ] Summary cache in storage layer
- [ ] MCP tools: `summarize_file`, `summarize_symbol`
- [ ] CLI: `insight summarize <target>`

**Testing checkpoint:**
- [ ] Deterministic summaries produce stable output for fixture files
- [ ] Summary cache hit avoids recomputation
- [ ] MCP tools return valid summaries

---

## Phase 6: hosted support

Prerequisites: Phase 4 complete.

- [ ] Neon/Postgres storage backend (graph tables, search index, summaries)
- [ ] S3 artifact storage (large serialized graphs, snapshots)
- [ ] Storage backend switching via config
- [ ] Next.js admin/debug web UI (graph explorer, route inspector, index status)
- [ ] Vercel deployment for web surfaces
- [ ] Multi-workspace support for team use

**Testing checkpoint:**
- [ ] All existing tests pass against Postgres backend
- [ ] Web UI displays graph and route information correctly
- [ ] Deployment to Vercel succeeds
