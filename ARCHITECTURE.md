# ARCHITECTURE.md

## Overview

This repository is a **local-first code insight platform** designed to help AI agents and developers understand a codebase deeply and safely. It consists of:

- a **core analysis engine**
- a **CLI** for local indexing, querying, and inspection
- an **MCP server** that exposes repository intelligence to AI agents
- an optional **web surface** for debugging, visualization, administration, and hosted workflows

The system is intended to analyze real-world codebases, build a structured internal representation of them, and answer high-value questions such as:

- Where is this symbol defined?
- What code depends on this module?
- Which routes touch billing or auth?
- What is the blast radius of changing this function?
- Summarize how this feature works.
- What architectural boundaries are being violated?

The repository is designed as a **local-first, multi-language code intelligence platform**. It started as TypeScript-first and is expanding to support C++, Makefiles, and additional languages through a pluggable LanguageProvider architecture. It remains compatible with hosted conventions using **Next.js, Neon, S3, and Vercel**.

---

## Goals

### Primary goals

1. **Provide high-signal codebase insights to AI agents**
   - Give agents structured access to files, symbols, dependencies, routes, modules, and summaries.
   - Reduce the amount of blind raw file searching needed in large repositories.
   - Make common code-understanding tasks deterministic and toolable.

2. **Be local-first**
   - Work well on a developer machine without requiring cloud infrastructure.
   - Support local indexing, local cache, and local query execution.
   - Preserve usefulness even when no LLM-backed summarizer is configured.

3. **Preserve strong architectural boundaries**
   - Keep the core engine independent from MCP, CLI, web, and any specific storage backend.
   - Avoid coupling the analysis model to any one framework or parser implementation.

4. **Support multiple languages and frameworks**
   - Provide a LanguageProvider abstraction that encapsulates all language-specific concerns: grammar loading, symbol extraction, import/include parsing, call detection, import resolution.
   - Support TypeScript/JavaScript, C/C++, Makefiles, and future languages through the same interface.
   - Enable framework plugins (Next.js, React, CMake) to add semantic enrichment on top of language providers.

5. **Scale over time**
   - Start with a practical MVP for TypeScript/Next.js repositories.
   - Expand to C++, Make, and other languages through the LanguageProvider system.
   - Evolve into richer graph analysis, remote storage, team-shared indexes, and hosted visualization.

### Non-goals

- Perfect interprocedural data-flow analysis
- Precise whole-program type reasoning across every framework
- Cloud infrastructure as a requirement for local usage
- A giant autonomous agent that “understands everything” without deterministic structure
- Full semantic parity across all languages from day one (each language provider can have different depth)

---

## Design principles

### 1. Core intelligence first, delivery surfaces second

The parser, graph, query system, search layer, and summarization pipeline are the center of the project. The CLI, MCP server, and web app are delivery adapters around that core.

The rule is simple:

- the **core** should know nothing about the CLI UX
- the **core** should know nothing about MCP transport
- the **core** should know nothing about React or Next.js UI concerns
- the **core** should be testable independently

### 2. Structured results first

Natural language interfaces are useful, but the source of truth should be structured entities and structured query results.

This project should optimize for:

- stable ids
- typed entities
- typed edges
- deterministic query results
- explicit provenance
- machine-readable output

Summaries and prose come after the structure exists.

### 3. Normalize early

The system must not leak raw parser-specific AST node types all over the codebase. Every parser output should be normalized into an internal model that downstream systems can rely on.

This keeps the rest of the system insulated from:

- TypeScript compiler API quirks
- Babel-specific node layouts
- tree-sitter-specific traversal patterns
- future parser swaps

### 4. Plugins enrich, not control the universe

Framework and language plugins should add knowledge and semantic edges, but should not be able to casually violate core invariants.

The core engine defines the contracts. Plugins contribute facts through those contracts.

### 5. Incremental from the beginning

Even if the first implementation is simple, the architecture should assume incremental re-indexing of changed files. Full rebuilds can exist, but should not be the only path.

### 6. Local-first, cloud-compatible

The project should be immediately useful using local storage such as filesystem + SQLite. Hosted options such as Neon + S3 + Vercel should be supported later through clean abstractions, not by hardwiring cloud assumptions into the MVP.

### 7. Thin transports

The CLI and MCP server should be thin adapters over the same core services. If business logic appears in those apps, it is a code smell.

---

## System context

At a high level, the system works like this:

1. A workspace is discovered and configured.
2. Files are filtered through include and ignore rules.
3. Files are parsed by language-specific parsers.
4. Symbols and semantic relationships are extracted.
5. A symbol graph and search index are updated.
6. Query and search systems retrieve relevant entities or neighborhoods.
7. Summarization optionally compresses those results into agent-friendly explanations.
8. The CLI or MCP server returns the results to a human or AI agent.

---

## Repository structure

### Initial package structure (Phase 1)

Start with the minimum viable set of packages. Extract more packages only when concrete evidence shows a boundary is needed.

```text
.
├─ apps/
│  ├─ cli/                # thin CLI adapter
│  └─ mcp-server/         # thin MCP adapter
├─ packages/
│  ├─ core/               # parsing, graph, query, search — all in one initially
│  └─ shared/             # ids, DTOs, result types, path utils
├─ docs/
├─ examples/
│  ├─ sample-next-app/    # fixture repo for integration tests
│  └─ sample-monorepo/    # fixture repo for monorepo testing
├─ turbo.json
├─ pnpm-workspace.yaml
├─ tsconfig.base.json
└─ package.json
```

The core package starts as a single module containing parsing, graph construction, querying, and search. Internal module boundaries within `packages/core/src/` can separate these concerns without the overhead of cross-package builds and types.

### Eventual package structure

As the system grows, extract packages when there is concrete pressure to do so (e.g., a second parser backend, a plugin system, hosted storage):

```text
.
├─ apps/
│  ├─ cli/
│  ├─ mcp-server/
│  └─ web/
├─ packages/
│  ├─ core/
│  ├─ parser/
│  ├─ symbol-graph/
│  ├─ query/
│  ├─ search/
│  ├─ summarization/
│  ├─ config/
│  ├─ plugin-sdk/
│  ├─ storage/
│  ├─ shared/
│  ├─ ui-types/
│  └─ plugins/
│     ├─ language-typescript/
│     ├─ framework-nextjs/
│     ├─ framework-react/
│     ├─ framework-node/
│     └─ framework-tailwind/
├─ infra/
│  ├─ db/
│  ├─ s3/
│  └─ scripts/
├─ docs/
│  ├─ architecture/
│  ├─ adr/
│  ├─ protocols/
│  └─ examples/
├─ examples/
│  ├─ sample-next-app/
│  └─ sample-monorepo/
├─ .github/
├─ turbo.json
├─ pnpm-workspace.yaml
├─ tsconfig.base.json
└─ package.json
```

---

## Top-level applications

## `apps/cli`

The CLI is the human-facing operational surface.

### Responsibilities

- initialize config
- trigger indexing
- inspect workspace status
- perform structured queries
- perform search
- request summaries
- print debug output
- export JSON for scripting
- launch the local MCP server
- run diagnostics

### Example responsibilities that belong here

- argument parsing
- output formatting
- stdout/stderr behavior
- shell-oriented exit codes
- JSON flag support
- table rendering and progress spinners

### Example responsibilities that do **not** belong here

- symbol extraction logic
- graph traversal logic
- search ranking logic
- framework semantics
- summarization orchestration internals

---

## `apps/mcp-server`

The MCP server is the AI-agent-facing surface.

### Responsibilities

- expose core capabilities as MCP tools/resources
- validate incoming tool parameters
- translate user-friendly tool requests into core service calls
- shape results for agent consumption
- provide tool schemas, status surfaces, and server lifecycle

### Characteristics

- must be transport-thin
- must reuse core services
- should not duplicate CLI logic
- should not own business rules beyond request/response concerns

### Example MCP tools

- `find_symbol`
- `find_references`
- `find_callers`
- `find_routes`
- `search_codebase`
- `summarize_file`
- `summarize_symbol`
- `impact_analysis`
- `workspace_status`

---

## `apps/web`

This is optional for the early stages, but included in the architecture because the chosen stack direction includes Next.js and Vercel conventions.

### Responsibilities

- graph inspection/debug UI
- symbol explorer
- route explorer
- indexing status dashboard
- config inspection UI
- plugin management UI
- hosted query/debug workflows
- admin/organization views in later phases

### Likely technology

- Next.js App Router
- TypeScript
- server actions and route handlers
- Neon/Postgres access for hosted metadata
- S3 for large artifact storage
- Vercel for deployment

### Important boundary

The web app should consume the same underlying domain services and DTOs where possible. It must not become an alternate implementation of indexing or querying.

---

## Core packages

## `packages/core`

This is the orchestration layer. It composes all other subsystems into coherent workflows.

### Responsibilities

- workspace analysis orchestration
- indexing lifecycle management
- project detection coordination
- plugin loading and hook orchestration
- summary context composition
- cache lifecycle coordination
- service composition for CLI and MCP use

### Example use cases

- `analyzeWorkspace()`
- `buildWorkspaceIndex()`
- `refreshChangedFiles()`
- `runInsightQuery()`
- `summarizeTarget()`
- `getWorkspaceStatus()`

### Design rule

This package depends on subsystem abstractions and stable DTOs. It is allowed to know how the pieces fit together, but not to collapse those pieces into one giant module.

---

## `packages/parser`

This package provides parsing infrastructure.

### Responsibilities

- parser interfaces
- language detection
- parser registry
- normalized AST model
- parse diagnostics
- parser options and parser-specific adapters

### Key rule

Do not leak TypeScript AST node types across package boundaries.

### Desired outputs

A parsed file should produce:

- canonical file metadata
- language id
- normalized AST
- parse diagnostics
- source-map friendly ranges
- parser metadata

### Example interface

```ts
export interface Parser {
  language: string;
  parseFile(input: ParseFileInput): Promise<ParsedFile>;
}

export interface ParsedFile {
  filePath: string;
  language: string;
  ast: NormalizedAst;
  diagnostics: ParseDiagnostic[];
  metadata: FileParseMetadata;
}
```

### Initial language targets

- TypeScript
- TSX
- JavaScript
- JSX
- JSON
- Markdown and config files later as helpful metadata surfaces

---

## `packages/symbol-graph`

This is the semantic backbone of the system.

### Responsibilities

- symbol extraction models
- graph node definitions
- graph edge definitions
- reference modeling
- containment relationships
- import/export relationships
- framework-aware semantic edges
- graph persistence-friendly schemas

### Example node categories

- workspace
- project
- package
- module
- file
- class
- interface
- type alias
- function
- method
- variable
- component
- hook
- route
- middleware
- api handler
- schema
- model
- config artifact

### Example edge categories

- `contains`
- `defines`
- `imports`
- `exports`
- `references`
- `calls`
- `extends`
- `implements`
- `uses_type`
- `renders`
- `depends_on`
- `reads_from`
- `writes_to`
- `configures`
- `exposes_route`

### Core requirement

Every node and edge should have:

- stable ids
- source provenance
- timestamps or snapshot versions where appropriate
- source range or derivation context when available

---

## `packages/query`

This package provides deterministic code intelligence queries over the graph and related indexes.

### Responsibilities

- structured query API
- graph traversal helpers
- query planning
- higher-level query composition
- framework-aware query expansion
- result shaping and pagination

### Two query layers

#### Structured query layer

This is the primary layer and the source of truth.

Examples:

- `findSymbolByName`
- `findReferences`
- `findCallers`
- `findDependents`
- `findRoutes`
- `findServerActions`
- `impactAnalysis`

#### Natural-language adapter layer

This may exist later as an adapter, but it should compile into structured queries rather than bypass them.

### Query result expectations

Results should include:

- target entities
- confidence or ranking metadata if applicable
- provenance
- supporting snippets when useful
- relation paths when a traversal produced the result

---

## `packages/search`

This package handles retrieval when exact graph traversal is not sufficient.

### Responsibilities

- full-text retrieval abstraction
- fuzzy symbol lookup
- snippet search
- hybrid ranking
- search result shaping
- backend adapters

### Search target types

- file paths
- file contents
- symbols
- snippets
- summary artifacts
- documentation/config artifacts

### Example backends over time

- in-memory development search
- SQLite FTS for local-first use
- Postgres full-text search via Neon
- optional vector-assisted retrieval in the future

### Why search is separate from query

Queries are about typed relationships and deterministic semantics.

Search is about retrieval, fuzziness, ambiguous lookup, and natural phrasing.

Both are needed.

---

## `packages/summarization`

This package provides compact explanations over structured analysis results.

### Responsibilities

- summarizer interface
- summary target types
- context packing
- provider abstractions
- token budgeting
- summary cache strategy
- deterministic fallback summary generation

### Summary target examples

- file summary
- symbol summary
- module summary
- route summary
- subgraph summary
- feature summary
- impact summary
- diff summary later

### Design requirement

Summarization must remain optional. The repository should still provide value when summarization is disabled or unavailable.

### Example interface

```ts
export interface Summarizer {
  summarizeFile(input: FileSummaryInput): Promise<FileSummary>;
  summarizeSymbol(input: SymbolSummaryInput): Promise<SymbolSummary>;
  summarizeSubgraph(input: SubgraphSummaryInput): Promise<SubgraphSummary>;
}
```

---

## `packages/config`

This package defines how workspaces and system behavior are configured.

### Responsibilities

- config schema
- defaults
- file loading
- environment overrides
- validation
- config merging
- plugin registration and options
- ignore/include pattern handling

### Example configuration concerns

- workspace root
- include patterns
- ignore patterns
- language enablement
- plugin order and options
- search backend
- summarization provider
- indexing watch mode
- cache directory
- tool exposure for MCP

---

## `packages/plugin-sdk`

This package defines the plugin contract.

### Responsibilities

- plugin type definitions
- plugin context
- hook registration
- lifecycle hooks
- query registration support
- plugin metadata and compatibility checks

### Why it matters

The project needs to support framework-specific intelligence without pushing that knowledge into the core for every ecosystem forever.

### Plugin categories

- language plugins
- framework plugins
- insight plugins

---

## `packages/plugins/*`

These packages implement actual language/framework/insight plugins.

### Expected early plugins

- TypeScript language plugin
- Next.js framework plugin
- React framework plugin
- Node/server framework plugin
- Tailwind or styling plugin later
- Prisma/Drizzle plugin later
- testing plugin later

---

## `packages/storage`

This package abstracts persistence.

### Responsibilities

- local metadata persistence
- graph persistence
- summary persistence
- artifact persistence
- snapshot persistence
- backend switching

### Backends over time

- filesystem + SQLite for local-first MVP
- Postgres/Neon for hosted/shared mode
- S3 for larger serialized artifacts and snapshots

---

## `packages/shared`

Low-level shared utilities and types.

### Responsibilities

- ids
- common DTOs
- result types
- logger interfaces
- path normalization
- hashing
- diagnostic formatting
- error classes shared across packages

---

## `packages/ui-types`

Shared presentational DTOs used by the web layer or MCP/CLI formatting adapters when a stable cross-surface schema is needed.

---

## Domain model

The domain model should be explicit early because it determines everything that follows.

## Core entities

### Workspace

A repository root or monorepo root under analysis.

Fields may include:

- `id`
- `rootPath`
- `detectedProjects`
- `config`
- `lastIndexedAt`
- `indexState`

### Project

A logical app, package, or deployable unit within a workspace.

Fields may include:

- `id`
- `workspaceId`
- `name`
- `rootPath`
- `packageManagerMetadata`
- `frameworkSignals`
- `languageSignals`

### SourceFile

A canonical file record.

Fields may include:

- `id`
- `workspaceId`
- `projectId`
- `path`
- `relativePath`
- `language`
- `hash`
- `sizeBytes`
- `lastModifiedAt`
- `parseStatus`

### Symbol

A semantic code entity.

Fields may include:

- `id`
- `fileId`
- `projectId`
- `name`
- `kind`
- `qualifiedName`
- `exportStatus`
- `visibility`
- `range`
- `signature`
- `pluginMetadata`

### Reference

A usage site or resolution instance involving a symbol.

Fields may include:

- `id`
- `symbolId`
- `fileId`
- `range`
- `referenceKind`
- `resolutionConfidence`

### GraphEdge

A typed relation between two nodes.

Fields may include:

- `id`
- `fromNodeId`
- `toNodeId`
- `kind`
- `sourceFileId`
- `range`
- `pluginSource`
- `confidence`

### Snippet

A retrievable code span or textual excerpt used for search and summaries.

### SummaryArtifact

A cached summary associated with a file, symbol, graph neighborhood, or query result.

### Insight

A higher-level computed finding rather than a raw fact.

Examples:

- circular dependency candidate
- dead export cluster
- probable auth boundary
- probable data access surface
- large blast radius warning
- architecture rule violation

---

## Data flow

## Indexing flow

1. **Load config**
   - discover config file
   - merge defaults
   - validate schema
   - initialize plugin registry

2. **Discover workspace**
   - detect repository root
   - detect package manager and monorepo structure
   - detect projects/packages/apps

3. **Collect candidate files**
   - apply include/exclude/ignore rules
   - enforce size limits
   - classify file types

4. **Parse files**
   - choose parser by language and plugin support
   - emit normalized AST and diagnostics

5. **Extract symbols and relationships**
   - run language extractors
   - run framework extractors
   - produce symbols, references, and semantic edges

6. **Update graph**
   - add/update/remove nodes and edges
   - preserve stable ids where possible
   - mark stale/deleted artifacts

7. **Update search index**
   - symbol search docs
   - file docs
   - snippet docs
   - summary docs if applicable

8. **Compute or refresh summaries**
   - deterministic summary fallback
   - optional LLM-backed summary generation
   - cache outputs

9. **Persist snapshot**
   - local DB/filesystem first
   - cloud-backed storage later as an option

10. **Expose status**
   - indexing diagnostics
   - performance metrics
   - warnings
   - plugin stats

---

## Query flow

1. request arrives through CLI or MCP
2. target resolution begins through exact identifiers, structured parameters, or fuzzy lookup
3. graph traversals and/or search retrieval execute
4. framework-aware enrichments are applied where appropriate
5. result ranking and deduplication occur
6. summaries are generated if requested
7. response is shaped for the caller

---

## Dependency boundaries

A clean dependency direction is essential.

### Intended dependency graph

```text
apps/cli        ─┐
apps/mcp-server ├─> packages/core
apps/web        ─┘

packages/core
  ├─> packages/parser
  ├─> packages/symbol-graph
  ├─> packages/query
  ├─> packages/search
  ├─> packages/summarization
  ├─> packages/config
  ├─> packages/plugin-sdk
  ├─> packages/storage
  └─> packages/shared

packages/plugins/*
  ├─> packages/plugin-sdk
  ├─> packages/parser
  ├─> packages/symbol-graph
  └─> packages/shared
```

### Forbidden or discouraged directions

- parser depending on CLI
- symbol graph depending on web app code
- query logic embedded in MCP tool handlers
- plugin packages importing app packages
- summarization directly coupled to Next.js routes or React components
- hardcoded Neon/S3 assumptions in core indexing workflows

---

## Parsing architecture

## Why normalized parsing matters

Language tooling APIs can be unstable, awkward, or too low-level for higher layers. A normalized representation prevents the whole system from becoming parser-shaped.

## Parsing responsibilities

- source loading
- language detection
- parser selection
- AST normalization
- syntax diagnostics
- source location preservation

## Recommended starting point

For the initial TypeScript-first MVP, use the TypeScript compiler API or a suitable wrapper to support:

- `.ts`
- `.tsx`
- `.js`
- `.jsx`

Later, add complementary parsing for:

- JSON config files
- Markdown docs
- schema/config artifacts
- package manifests

---

## Symbol graph architecture

The symbol graph is the heart of the repository.

## Why a graph

A graph maps naturally to code understanding:

- files contain symbols
- modules import modules
- functions call functions
- components render components
- routes depend on services
- handlers read/write data sources

A graph model supports:

- traversal
- dependency analysis
- impact analysis
- architecture inspection
- explanation generation

## Graph design concerns

- stable ids
- edge provenance
- efficient local updates
- project and workspace scoping
- typed node/edge kinds
- plugin augmentation
- traversal performance

## Graph storage options

For local-first MVP:

- normalized relational tables in SQLite
- adjacency indexes
- optional serialized snapshots

For hosted mode:

- Postgres/Neon with query-friendly schemas
- S3 for bigger serialized artifacts and exports

---

## Query architecture

## Philosophy

The project should support sophisticated questions, but those should compile down into a small set of composable graph/search operations.

## Query categories

### Navigation queries

- find file
- find symbol
- find route
- find module owner

### Dependency queries

- who imports this
- who calls this
- what depends on this
- what does this route reach

### Architecture queries

- boundary violations
- circular dependencies
- oversized modules
- server/client crossings

### Framework-aware queries

- Next.js route topology
- React component trees
- middleware resolution
- data access surfaces

### Insight queries

- blast radius
- likely auth entry points
- probable data writes
- dead exports
- weakly encapsulated modules

---

## Search architecture

## Why search still matters

Graph traversal is powerful, but not everything begins with a known symbol id.

Developers and agents often ask:

- “find auth logic”
- “where is billing portal code”
- “show webhook handlers”
- “where do we instantiate the db client”

These often require fuzzy retrieval.

## Search design

The search subsystem should support:

- exact path search
- fuzzy path search
- symbol name search
- content full-text search
- snippet retrieval
- hybrid ranking with graph-aware boosts

## Ranking signals over time

- exact symbol match
- export status
- path proximity
- project boundary relevance
- route/entry-point weighting
- framework metadata
- summary presence
- prior resolution confidence

---

## Summarization architecture

## Purpose

Summarization compresses structured context into a small agent-readable explanation. It is not a replacement for the graph or search layers.

## Summary inputs

- file metadata
- symbol metadata
- graph neighborhood
- related snippets
- framework-specific annotations
- supporting diagnostics

## Summary modes

### Deterministic mode

No LLM required. Uses templates and extracted structure to create robust compact summaries.

### LLM-enhanced mode

Uses external providers for richer synthesis while keeping structured retrieval as the context source.

## Summary caching

Summary outputs should be cached because they may be:

- expensive to compute
- requested repeatedly
- useful as search inputs
- useful for MCP responses

---

## Plugin architecture

## Plugin categories

### 1. Language plugins

Responsible for syntax-level understanding and basic semantic extraction.

Examples:

- TypeScript
- JavaScript
- JSON

### 2. Framework plugins

Responsible for conventions and semantics specific to a framework.

Examples:

- Next.js
- React
- Express
- Prisma
- Tailwind

### 3. Insight plugins

Responsible for derived findings rather than raw parsing.

Examples:

- dead export detector
- circular dependency detector
- architecture boundary checker
- route-to-data-path detector

## Plugin lifecycle concept

A plugin may participate in:

- initialization
- file support detection
- symbol extraction
- edge extraction
- query registration
- summary context enrichment
- diagnostics

## Example conceptual interface

```ts
export interface InsightPlugin {
  name: string;
  setup(ctx: PluginContext): Promise<void>;

  supportsFile?(filePath: string): boolean;

  extractSymbols?(input: SymbolExtractionInput): Promise<ExtractedSymbol[]>;
  extractEdges?(input: EdgeExtractionInput): Promise<GraphEdge[]>;
  registerQueries?(registry: QueryRegistry): void;
  enrichSummaryContext?(input: SummaryContextInput): Promise<SummaryContextPatch>;
}
```

## Plugin safety guidelines

- plugins cannot redefine core ids
- plugins cannot mutate unrelated graph state arbitrarily
- plugins should declare capabilities
- plugins should namespace plugin metadata
- plugin failures should degrade gracefully

---

## Configuration architecture

## Config goals

- explicit but ergonomic
- local-first defaults
- plugin-extensible
- environment-aware
- easy to validate
- easy to override in tests

## Example configuration sections

- workspace
- parser
- indexing
- plugins
- search
- summarization
- storage
- mcp
- logging

## Example shape

```ts
export interface CodeInsightConfig {
  workspace: {
    root: string;
    include?: string[];
    ignore: string[];
    maxFileSizeKb?: number;
  };
  parsers: {
    languages: string[];
  };
  plugins: Array<{
    name: string;
    enabled: boolean;
    options?: Record<string, unknown>;
  }>;
  indexing: {
    watch: boolean;
    cacheDir: string;
    incremental: boolean;
  };
  search: {
    backend: "memory" | "sqlite" | "postgres";
  };
  summarization: {
    provider: "none" | "local" | "openai" | "anthropic";
    model?: string;
    cache: boolean;
  };
  storage: {
    backend: "local" | "postgres";
    artifactStore?: "local" | "s3";
  };
  mcp: {
    enabledTools?: string[];
    maxResultItems?: number;
  };
}
```

---

## Storage architecture

## MVP recommendation

Start with:

- local filesystem for artifacts and snapshots
- SQLite for metadata, graph tables, and search indexes

This gives:

- fast iteration
- simple setup
- good portability
- easy local debugging

## Hosted recommendation later

Use:

- Neon/Postgres for metadata, graph, and query persistence
- S3 for large blobs, graph snapshots, exports, and heavy artifacts
- Next.js/Vercel for operational UI and remote workflows

## Why not start with full hosted infrastructure?

Because the initial value of the project is code understanding, not infra management. Local-first keeps the feedback loop fast.

---

## CLI architecture

## Key commands

```bash
insight init
insight index
insight watch
insight query
insight search
insight summarize
insight graph
insight plugins
insight doctor
insight serve
```

## Output modes

The CLI should support:

- human-readable output
- `--json` output for scripts and agent orchestration
- debug output
- trace output for diagnostics

## Example expectations

- `insight index .` indexes a workspace
- `insight search "auth middleware"` returns ranked hits
- `insight query callers --symbol useBillingPortal --json` returns typed machine-readable results
- `insight serve` launches the local MCP server

---

## MCP architecture

## Philosophy

The MCP surface exists to give AI agents precise access to code intelligence without forcing them to re-derive everything from raw files.

## Tool design principles

- keep tool schemas focused
- keep response shapes stable
- return structured data first
- include relevant snippets and provenance
- avoid dumping giant raw blobs by default
- allow pagination or explicit expansions

## Example tool families

### Resolution tools

- `find_symbol`
- `find_file`
- `find_route`

### Relationship tools

- `find_references`
- `find_callers`
- `find_dependents`
- `find_importers`

### Search tools

- `search_codebase`
- `search_symbols`

### Summary tools

- `summarize_file`
- `summarize_symbol`
- `summarize_feature`

### Insight tools

- `impact_analysis`
- `find_boundary_violations`
- `workspace_status`

---

## Web architecture

The web app is a future-facing but important part of the design.

## Likely use cases

- inspect graph visually
- inspect route structures
- browse symbol neighborhoods
- monitor indexing runs
- compare snapshots
- inspect summaries and plugin contributions
- serve organization-wide views later

## Likely data flows

- read from core-compatible service layer or storage API
- render debug/admin views
- allow inspection of provenance and graph edges
- avoid introducing web-only domain models where possible

---

## Error handling and diagnostics

## Requirements

The system should explain not only successes but failures.

### Examples of valuable diagnostics

- parse failures by file
- plugin errors by phase
- skipped files due to ignore or size limits
- index invalidation reasons
- ambiguous symbol resolution results
- summarization unavailability or provider failures

## Design guideline

Diagnostics should be structured and first-class, not just console strings.

---

## Performance considerations

## Important constraints

This tool may run on large monorepos locally, so performance matters.

### Design priorities

- incremental indexing
- file hashing and change detection
- lazy summary generation
- streaming/iterative work where helpful
- bounded result sizes
- cache invalidation tied to file hashes and config hashes

### Likely hotspots

- parser performance
- graph edge extraction
- full-text index updates
- summary context packaging
- graph traversals on large dependency sets

---

## Security and privacy considerations

Because the tool is local-first and may expose results to AI agents, it needs explicit guardrails.

### Considerations

- respect ignore patterns and secrets exclusions
- avoid indexing large binary or secret-heavy directories by default
- support opt-out for specific paths or file classes
- allow disabling summarization providers entirely
- avoid sending raw code to remote providers unless explicitly configured
- surface which provider, if any, is used for summaries

### Hosted mode considerations later

- workspace access isolation
- snapshot access control
- artifact signing or scoped URLs for S3
- encrypted secrets/provider credentials handling

---

## Testing strategy

## Unit tests

Cover:

- parser normalization
- symbol extraction
- edge extraction
- query logic
- config merging
- ranking behavior
- summary context shaping

## Integration tests

Cover:

- indexing end-to-end on sample repos
- plugin composition
- CLI command behavior
- MCP tool behavior
- storage backend compatibility

## Golden tests

For known repositories or fixtures, assert stable:

- graph structure
- summaries
- query results
- route detection
- impact analysis outputs

## Performance/regression tests

Measure:

- indexing latency
- reindex latency
- query latency
- search latency
- memory usage on sample repos

---

## Recommended MVP

The first substantial milestone should be narrow and excellent. The guiding constraint is: **the tool must be useful the first time someone runs it, with no prior setup.**

### MVP success criteria

A developer should be able to run a single command against a TypeScript/Next.js repo and immediately get correct answers from AI agents using the MCP tools. No config file, no database setup, no multi-step initialization.

### MVP scope

A local-first TypeScript/Next.js code insight engine with:

- tree-sitter-based TypeScript/TSX/JS/JSX parsing (fast, works on broken code)
- symbol extraction (functions, classes, interfaces, type aliases, variables, exports)
- imports/exports graph from static `import`/`export` analysis
- Next.js route detection by file-path convention (`app/**/page.tsx`, `app/**/route.ts`, `pages/**/*.tsx`)
- CLI for indexing and querying (admin/debug surface)
- local MCP server exposing a focused toolset (primary delivery surface)
- in-memory index with JSON file cache for persistence
- zero-config defaults with optional config file override

### What the MVP intentionally defers

- full TypeScript type checker integration (heavy, slow, requires valid tsconfig)
- plugin system and plugin-sdk (hardcode TS + Next.js support initially)
- summarization pipeline (agents are LLMs — they can summarize structured data themselves)
- SQLite persistence (add when search quality demands it)
- web UI
- hosted infrastructure

### Questions the MVP should answer well

- Where is this symbol defined?
- What imports or calls this symbol?
- Which routes exist?
- Which files likely implement auth or billing?
- What files are likely impacted by changing this module?

### Questions the MVP is allowed to answer imperfectly

- Resolving re-exported symbols through intermediate modules
- True call graph beyond import-level dependency
- Dynamic imports and computed module paths
- Type-only relationships (implements, extends across files)

These gaps are acceptable for the first version because the 80% case (direct imports, explicit exports, file-path conventions) covers the vast majority of agent questions.

---

## Roadmap

### Revised phasing strategy

The original architecture described 6 sequential phases starting with infrastructure. The revised approach collapses the early phases so that every milestone ends with a working, usable tool.

## Phase 1: working local tool (combines original Phase 0 + 1 + 2)

This is the first deliverable. It must end with a working `insight serve` that agents can use.

- monorepo scaffold with minimal package boundaries (see "Initial package structure" below)
- file discovery with layered ignore strategy
- tree-sitter-based parsing for TS/TSX/JS/JSX
- symbol extraction (declarations, exports, imports)
- import/export graph construction
- basic reference tracking (which files import which symbols)
- symbol lookup and reference queries
- path and symbol name search
- Next.js route detection by file-path convention
- JSON file cache persistence (`.codeinsight/` directory)
- CLI with `index`, `query`, `search`, and `serve` commands
- MCP server with `find_symbol`, `find_references`, `search_codebase`, `find_routes`, `workspace_status`
- automatic `.gitignore` guidance for consumer repos

## Phase 2: deeper intelligence

- callers/dependents graph (beyond direct imports)
- impact analysis queries
- framework-aware query enrichment
- SQLite persistence for search index (FTS5)
- incremental re-indexing of changed files
- `insight watch` for file-change-driven updates

## Phase 3: type-aware resolution

- optional TypeScript type checker integration
- cross-file type resolution
- type hierarchy edges (extends, implements)
- re-export resolution through intermediate modules
- richer call graph from type information

## Phase 4: plugin system and framework depth

- extract plugin-sdk from hardcoded TS/Next.js support
- Next.js: layouts, middleware, server actions, route handlers
- React: component trees, hook dependencies
- plugin lifecycle and registration

## Phase 5: summarization

- deterministic summaries (template-based, no LLM needed)
- summary context packing from graph neighborhoods
- optional LLM-backed summary provider
- summary cache

## Phase 6: hosted support (complete)

- Neon/Postgres backend
- S3 artifact storage
- Next.js admin/debug UI
- Vercel deployment for web surfaces

## Phase 7: correctness and cleanup (next)

- Fix route identity collisions (unique per source file)
- Wire workspace-root auto-discovery into engine
- Align getStatus() and findReferences contracts with actual behavior
- Wire storage backend abstraction into engine
- Wire config flags (workspace.include, mcp.enabledTools) to behavior
- Fix lint errors, stabilize web build

## Phase 8: multi-language support

- LanguageProvider interface and LanguageRegistry
- TypeScriptProvider (wraps existing extractors)
- CppProvider (tree-sitter-cpp, #include parsing, class/struct extraction)
- MakefileProvider (tree-sitter-make, target/variable/include extraction)
- Language auto-detection from workspace scanning
- Move route detection from graph-builder to Next.js plugin

---

## Architectural risks

### 1. Overcoupling to parser internals

Mitigation: normalized AST boundary.

### 2. Building too much “AI magic” before deterministic structure

Mitigation: query/graph first, summaries second.

### 3. Making cloud infrastructure mandatory too early

Mitigation: local-first MVP.

### 4. Letting plugins mutate the world uncontrollably

Mitigation: strict plugin contracts and scoped capabilities.

### 5. Creating duplicate logic in CLI, MCP, and web

Mitigation: keep app layers thin.

### 6. Treating search as a substitute for semantic analysis

Mitigation: search complements graph/query, not replaces them.

### 7. Premature package extraction

Creating 12+ packages before the abstractions are validated creates real overhead: build configuration, cross-package type management, version coordination, and indirection that makes the codebase harder to navigate. Three similar lines of code in one package is better than a premature abstraction split across three packages.

Mitigation: start with 4 packages (cli, mcp-server, core, shared). Use internal module boundaries within `core/src/` to separate concerns. Extract packages only when there is concrete evidence that a boundary is needed — e.g., a second parser backend, a plugin contributed by someone else, or a storage adapter that needs independent versioning.

### 8. Interfering with consumer repository workflows

The tool writes artifacts into repositories it analyzes. If those artifacts pollute git history, confuse agents, or conflict with existing tooling, adoption will suffer.

Mitigation: single `.codeinsight/` directory, automatic `.gitignore` guidance, layered ignore strategy that doesn't depend solely on `.gitignore`. See "Consumer repository integration" section.

---

## Consumer repository integration

When a developer points this tool at their codebase, the tool creates local artifacts in that repository. How those artifacts interact with the consumer's git workflow, `.gitignore`, and AI agents is a first-class design concern.

### The `.codeinsight/` directory

All tool artifacts live in a single `.codeinsight/` directory at the workspace root.

```text
.codeinsight/
├─ index.json          # symbol graph and file metadata
├─ cache/              # per-file parse caches (keyed by content hash)
├─ search.db           # search index (SQLite, when enabled)
└─ meta.json           # index version, last run timestamp, config hash
```

This directory is the only filesystem footprint the tool creates inside a consumer repo. No files are written outside of it.

### What should be gitignored

**Everything in `.codeinsight/` should be gitignored.** The index is derived data — it can be regenerated from the source code at any time.

The tool should handle this automatically:

1. On first run (`insight serve` or `insight index`), check whether `.codeinsight` appears in the repo's `.gitignore`.
2. If it does not, warn the user and offer to append it.
3. Never silently modify `.gitignore` — always ask or inform first.

Recommended `.gitignore` entry:

```
# Code Insight local index (regenerated on demand)
.codeinsight/
```

### What could optionally be committed

A `codeinsight.config.ts` (or `.codeinsightrc.json`) at the repo root is the one artifact that a team might choose to commit. This would let team members share:

- custom ignore patterns
- plugin configuration
- MCP tool exposure settings

Whether to commit this is the team's choice. The tool must work with no config file at all.

### What must never be committed

- `.codeinsight/` contents (derived data, potentially large, machine-specific paths)
- Any SQLite database files
- Any cached summaries (may contain LLM-generated content with usage implications)

### Agent behavior and `.gitignore`

This is a critical design consideration. Most AI coding agents respect `.gitignore` when deciding what to search and read:

- **Claude Code** respects `.gitignore` by default when using its search tools
- **GitHub Copilot** uses `.gitignore` patterns to scope workspace indexing
- **Cursor** respects `.gitignore` for its codebase search
- **ripgrep** (used internally by many tools) respects `.gitignore` by default

This means `.codeinsight/` being gitignored is actually **doubly beneficial**:

1. The index files don't pollute the repo's git history
2. Agents won't accidentally try to read, search, or analyze the index files themselves

### How the tool itself handles ignore patterns

The tool must **not** rely solely on `.gitignore` for its own file filtering. Reasons:

- `.gitignore` may not exist (new repos, non-git projects)
- `.gitignore` often doesn't cover everything the tool should skip (e.g., large vendored files that are tracked)
- The tool needs to ignore its own `.codeinsight/` directory regardless of `.gitignore`

The tool should use a layered ignore strategy:

1. **Built-in defaults** — always ignore: `.git/`, `node_modules/`, `.codeinsight/`, `dist/`, `build/`, `.next/`, `.turbo/`, `coverage/`
2. **`.gitignore` patterns** — respect these by default as an additional ignore source (opt-out via config)
3. **Config-level overrides** — `codeinsight.config.ts` can add or remove ignore patterns
4. **Size limits** — skip files above a configurable threshold (default: 500KB)

Respecting `.gitignore` as an input (not the only input) is the right default because it captures project-specific intent about what is and isn't "source code." But the tool must also function correctly when `.gitignore` is absent or incomplete.

### MCP server as a sibling to the consumer repo

An alternative deployment model is running the MCP server outside the target repo — for example, as a globally installed tool that accepts a repo path argument:

```json
{
  "mcpServers": {
    "code-insight": {
      "command": "npx",
      "args": ["@code-insight/mcp-server", "--repo", "/path/to/my-project"]
    }
  }
}
```

In this model, the tool still writes `.codeinsight/` inside the target repo for caching, but the tool's own source code and dependencies are separate. This avoids any confusion between the tool and the project it analyzes.

---

## Multi-language architecture

### LanguageProvider abstraction

The system supports multiple programming languages through a `LanguageProvider` interface. Each provider encapsulates all language-specific concerns:

- **Grammar loading**: WASM paths for tree-sitter grammars
- **File matching**: extensions (`.ts`, `.cpp`) and basenames (`Makefile`)
- **Symbol extraction**: AST node types → normalized `ExtractedSymbol` records
- **Import/include parsing**: `import` statements, `#include` directives, `include` directives
- **Export detection**: `export` statements (or empty for languages without exports)
- **Call extraction**: function/method call sites with enclosing scope resolution
- **Import resolution**: how to resolve import paths to workspace-relative files
- **Built-in filtering**: language-specific built-in function names to skip
- **Project markers**: files indicating this language is present (`package.json`, `CMakeLists.txt`)
- **Ignore patterns**: language ecosystem artifacts to skip (`node_modules`, `*.o`)

### Provider vs Plugin distinction

**Providers produce parse data.** They are mandatory for a language to work. They sit in `packages/core/src/languages/`.

**Plugins enrich parsed data.** They add framework-specific semantics on top (Next.js routes, React component trees, CMake targets). They sit in `packages/core/src/plugins/`.

The pipeline is: `LanguageProvider` → `PluginFileContext` → `CodeInsightPlugin`.

### Supported languages

| Language | Provider | Status | Key features |
|---|---|---|---|
| TypeScript/JavaScript | `TypeScriptProvider` | Implemented | Full symbol/import/export/call extraction, type checker integration |
| C/C++ | `CppProvider` | Planned | `#include` parsing, class/struct/namespace, project-local resolution |
| Makefiles | `MakefileProvider` | Planned | Target extraction, variable assignments, include directives |

### Language auto-detection

When `parsers.languages` is set to `['auto']`, the engine scans the workspace for project markers and file extensions, activating only the relevant providers. This makes the tool zero-config for any supported language.

### LanguageRegistry

The registry maps file extensions and basenames to providers. It replaces all hardcoded extension lists and language switch statements. Key methods:

- `getProviderForFile(fileName)`: dispatch by extension, then basename fallback
- `getAllExtensions()`: union of all registered provider extensions
- `getGrammarPath(grammarId)`: resolve WASM path for tree-sitter
- `detectActiveProviders(workspacePath)`: scan for project markers
- `getAllIgnorePatterns()`: merge ignore patterns from active providers

---

## Branch change behavior

When the consumer repository switches git branches:

1. **File content hashes change** for modified/added/deleted files
2. On next `index()` call (triggered by MCP tool or CLI), the **incremental re-indexing** system detects stale files via hash comparison
3. **Only changed files are re-parsed** — unchanged files keep their cached graph state
4. **Deleted files have their nodes/edges removed** from the graph
5. **New files are parsed and added** to the graph

This means branch switches are handled correctly without any special git awareness — the file hash comparison catches all changes regardless of source.

If the branch has a different config file (`codeinsight.config.ts`, `tsconfig.json`), the config hash changes and triggers a full re-index, which is correct.

Future enhancements:
- `insight watch` mode would detect branch-switch file changes via filesystem watchers
- An optional `post-checkout` git hook could pre-warm the cache

---

## Architecture decision summary

The recommended architecture is:

- **monorepo**
- **multi-language via LanguageProvider abstraction**
- **local-first core**
- **provider → parser → symbol graph → query/search → summarization**
- **thin CLI and MCP server adapters**
- **plugin-driven framework intelligence (on top of providers)**
- **SQLite/filesystem first**
- **Neon/S3/Vercel compatible later**
- **incremental re-indexing handles branch changes automatically**

That gives the project a strong path from a practical local developer tool to a serious multi-surface, multi-language code intelligence platform.
