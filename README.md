# README.md

## Code Insight MCP Server

A local-first codebase intelligence platform for AI agents and developers.

This repository is designed to provide deep, structured insight into a codebase through:

- a **core analysis engine**
- a **CLI**
- a **local MCP server**
- optional future **web and hosted surfaces**

The goal is to help agents and humans answer questions about a repository using **symbol graphs, semantic queries, search, and summaries**, instead of relying only on brittle raw-text scanning.

---

## Why this exists

AI agents are much more effective when they can access a codebase through structured tools rather than by repeatedly guessing at filenames and reading large chunks of source blindly.

This project aims to provide that structure.

It should help answer questions like:

- Where is this symbol defined?
- Who calls this function?
- What code depends on this module?
- Which routes touch auth or billing?
- What files are likely impacted by this change?
- Summarize how this feature works.
- Show me all Next.js route handlers and their dependencies.

The long-term idea is to make code understanding available through:

- deterministic graph queries
- search abstractions
- framework-aware plugins
- optional summarization
- agent-facing MCP tools

---

## Project status

**Phases 1-6 complete.** The tool is a working local-first code intelligence platform with:

- 229 passing tests across 5 packages
- 10 MCP tools for AI agent integration
- CLI with index/query/search/summarize commands
- Next.js admin dashboard
- Plugin system with TypeScript, Next.js, and React plugins
- Incremental re-indexing with JSON + SQLite + Postgres storage backends
- Optional TypeScript type checker integration

**Current language support:** TypeScript, JavaScript, TSX, JSX

**Next priorities:**
1. Correctness fixes (route identity, workspace root discovery, interface contract alignment)
2. Multi-language expansion via LanguageProvider abstraction (C++, Makefiles)
3. See `NEXT-STEPS.md` for the full roadmap

---

## Core concepts

### Local-first

The system should work well on a developer machine without requiring cloud setup.

### Structured first

The source of truth is structured data:

- files
- symbols
- references
- graph edges
- query results
- summaries as derived artifacts

### Multi-language via providers

Language-specific concerns (parsing, symbol extraction, import resolution) are encapsulated in LanguageProviders. The core engine is language-agnostic.

### Plugin-extensible

Framework-specific understanding (Next.js routes, React components, CMake targets) is added through plugins on top of language providers.

### Thin adapters

The CLI and MCP server reuse the same core logic. They are delivery surfaces, not alternate brains.

### Branch-change resilient

The tool handles git branch switches automatically through incremental re-indexing. File content hashes detect changes regardless of source — branch switches, rebases, and manual edits are all handled the same way.

---

## Planned capabilities

## Core engine

The core engine is expected to provide:

- workspace discovery
- parser abstraction
- normalized ASTs
- symbol extraction
- symbol graph construction
- query system
- search abstraction
- summarization abstraction
- plugin loading
- config handling
- persistence and indexing lifecycle

## CLI

The CLI is intended to support:

- repo initialization
- indexing
- re-indexing and watch mode
- querying
- search
- summarization
- graph inspection
- diagnostics
- launching the MCP server

## MCP server

The MCP server is intended to expose code intelligence to AI agents through tools such as:

- symbol lookup
- reference lookup
- dependency lookup
- route lookup
- codebase search
- summaries
- impact analysis
- workspace/index status

---

## Repository layout

### Initial structure (Phase 1)

Start with the minimum viable set of packages. Internal module boundaries within `core/src/` separate concerns without cross-package overhead.

```text
.
├─ apps/
│  ├─ cli/
│  └─ mcp-server/
├─ packages/
│  ├─ core/
│  └─ shared/
├─ docs/
├─ examples/
│  ├─ sample-next-app/
│  └─ sample-monorepo/
├─ turbo.json
├─ pnpm-workspace.yaml
├─ tsconfig.base.json
└─ package.json
```

### Eventual structure

Extract more packages only when concrete pressure demands it (second parser backend, plugin system, hosted storage, etc.).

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

## Package overview

## `apps/cli`

The human-facing operational interface.

Example commands the CLI should eventually support:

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

### Example usage

```bash
insight init
insight index .
insight search "auth middleware"
insight query callers --symbol useBillingPortal
insight summarize file app/api/billing/route.ts
insight serve
```

---

## `apps/mcp-server`

The AI-agent-facing transport adapter.

This app should expose structured tools and resources while keeping core business logic in shared packages.

Example future tools:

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

A future-facing optional web/admin UI.

Likely responsibilities:

- graph exploration
- route inspection
- indexing status
- summary inspection
- plugin debugging
- hosted team workflows later

---

## `packages/core`

The orchestration layer.

Expected responsibilities:

- workspace analysis orchestration
- indexing lifecycle
- plugin composition
- query execution coordination
- summary generation coordination
- surface-neutral service APIs

---

## `packages/parser`

Provides parsing abstractions and normalized AST output.

Expected responsibilities:

- parser registry
- parser interfaces
- AST normalization
- parse diagnostics
- language-specific adapters

Initial focus should be TypeScript and TSX.

---

## `packages/symbol-graph`

The semantic backbone of the system.

Expected responsibilities:

- symbol entities
- reference entities
- graph nodes
- graph edges
- provenance
- framework-aware relationships

This is the layer that allows questions like:

- Who calls this?
- What depends on this?
- Which routes use this module?
- What is the blast radius of changing this symbol?

---

## `packages/query`

Provides deterministic graph/query capabilities.

Expected responsibilities:

- symbol resolution
- reference lookup
- dependency traversal
- impact analysis
- framework-aware query composition
- result shaping

---

## `packages/search`

Provides retrieval for fuzzy and text-oriented questions.

Expected responsibilities:

- symbol search
- path search
- snippet search
- full-text retrieval
- ranking
- hybrid search strategies over time

---

## `packages/summarization`

Provides compact explanations over files, symbols, and graph neighborhoods.

Expected responsibilities:

- summary interfaces
- provider abstraction
- deterministic summary mode
- optional LLM-backed summary mode
- summary cache

---

## `packages/config`

Handles configuration loading, validation, defaults, and plugin registration.

Expected responsibilities:

- config file loading
- environment overrides
- ignore/include handling
- indexing options
- search options
- summarization options
- storage options
- MCP exposure settings

---

## `packages/plugin-sdk`

Defines how plugins integrate with the platform.

Expected responsibilities:

- plugin interfaces
- lifecycle contracts
- plugin context
- hook registration
- plugin metadata

---

## `packages/plugins/*`

Concrete framework/language/insight plugins.

Likely early plugins:

- TypeScript
- Next.js
- React
- Node
- Tailwind later
- Prisma/Drizzle later
- test framework plugins later

---

## `packages/storage`

Persistence abstraction for indexes, graph state, and summaries.

Expected near-term direction:

- local filesystem + SQLite first
- Neon/Postgres later
- S3 for artifact storage later

---

## Intended architecture

The repository is built around this pipeline:

```text
workspace discovery
  -> config load
  -> file collection
  -> parsing
  -> symbol extraction
  -> graph construction
  -> search indexing
  -> summary generation
  -> query/search/summary access through CLI or MCP
```

The high-level design principle is:

**language provider → parser → symbol graph → query/search → summarization → surfaces**

Language providers encapsulate all language-specific concerns. The core engine, graph builder, and query system are language-agnostic. Framework plugins add enrichment on top.

---

## Example domain model

The project should define a clear internal model early.

### Core entities

- **Workspace** — a repo or monorepo root
- **Project** — a logical app/package within a workspace
- **SourceFile** — canonical record for a file
- **Symbol** — semantic code entity
- **Reference** — usage site for a symbol
- **GraphEdge** — typed relationship between entities
- **Snippet** — retrievable code span
- **SummaryArtifact** — cached summary output
- **Insight** — higher-level derived finding

### Example insight types

- dead exports
- circular dependency candidates
- large blast radius warnings
- probable auth boundaries
- probable data access surfaces
- architecture boundary violations

---

## MVP recommendation

The best first milestone is intentionally narrow. The guiding constraint is: **the tool must be useful the first time someone runs it, with no prior setup.**

## MVP target

A local-first TypeScript/Next.js code insight engine that can:

- parse TS/TSX/JS/JSX using tree-sitter (fast, works on broken code)
- extract symbols (functions, classes, interfaces, type aliases, variables, exports)
- build an import/export graph from static `import`/`export` analysis
- detect Next.js routes by file-path convention
- support structured queries and name/path search
- expose a focused MCP toolset (primary delivery surface)
- persist locally using JSON file cache in `.codeinsight/`
- work with zero configuration

The MVP intentionally defers: full TypeScript type checker integration, plugin system, summarization pipeline, SQLite, web UI, and hosted infrastructure.

## MVP questions it should answer well

- Where is this symbol defined?
- What imports or calls this symbol?
- What routes exist?
- Which files likely implement auth?
- What code is likely impacted by changing this module?

## MVP questions it may answer imperfectly

- Re-exported symbols through intermediate modules
- True call graph beyond import-level dependency
- Dynamic imports and computed module paths

---

## Recommended stack

The intended conventions for the repository are:

- **TypeScript**
- **pnpm workspaces**
- **Turborepo**
- **Next.js** for optional future web/admin app
- **Vitest** for tests
- **zod** for schemas and validation
- **SQLite** for local metadata/index persistence
- **Neon/Postgres** later for hosted/shared mode
- **S3** later for artifact storage
- **Vercel** later for web deployment

Optional helpful tooling:

- `tsup` or `unbuild` for package builds
- `changesets` for versioning/release management
- `eslint` and `prettier`
- `drizzle` or `kysely` for SQL access layers

---

## Example configuration direction

A config file like `codeinsight.config.ts` could eventually support:

```ts
export default {
  workspace: {
    root: ".",
    ignore: [
      "node_modules/**",
      ".next/**",
      "dist/**",
      "build/**",
      ".turbo/**",
      ".git/**",
    ],
  },
  parsers: {
    languages: ["typescript", "tsx", "javascript", "jsx"],
  },
  plugins: [
    { name: "language-typescript", enabled: true },
    { name: "framework-nextjs", enabled: true },
    { name: "framework-react", enabled: true },
  ],
  indexing: {
    watch: true,
    incremental: true,
    cacheDir: ".codeinsight",
  },
  search: {
    backend: "sqlite",
  },
  summarization: {
    provider: "none",
    cache: true,
  },
  storage: {
    backend: "local",
    artifactStore: "local",
  },
  mcp: {
    enabledTools: [
      "find_symbol",
      "find_references",
      "search_codebase",
      "summarize_file",
      "impact_analysis",
    ],
  },
};
```

---

## Principles for implementation

### Keep the core independent

The engine should not depend on:

- CLI argument parsing
- MCP transport logic
- React components
- Vercel deployment concerns
- one specific storage backend

### Normalize parser outputs

Do not leak raw parser AST shapes across the codebase.

### Prefer structured queries before natural-language magic

Natural-language questions should eventually compile into typed query/search operations.

### Make plugins additive

Plugins should enrich the graph and query system, not own the entire architecture.

### Be useful without cloud infrastructure

The first version should provide strong value with purely local setup.

---

## Recommended roadmap

Every phase should end with a working, usable tool. No phase exists purely for infrastructure.

## Phase 1 — working local tool

Monorepo scaffold, file discovery, tree-sitter parsing, symbol extraction, import/export graph, symbol lookup and reference queries, name/path search, Next.js route detection by convention, JSON file cache persistence, CLI (`index`, `query`, `search`, `serve`), MCP server with core tools, automatic `.gitignore` guidance for consumer repos.

## Phase 2 — deeper intelligence

Callers/dependents graph, impact analysis, framework-aware query enrichment, SQLite persistence (FTS5), incremental re-indexing, `insight watch`.

## Phase 3 — type-aware resolution

Optional TypeScript type checker integration, cross-file type resolution, type hierarchy edges, re-export resolution, richer call graph.

## Phase 4 — plugin system and framework depth

Extract plugin-sdk, Next.js layouts/middleware/server actions, React component trees, plugin lifecycle.

## Phase 5 — summarization

Deterministic summaries, optional LLM-backed provider, summary cache.

## Phase 6 — hosted support (complete)

Neon/Postgres, S3, Next.js admin UI, Vercel deployment.

## Phase 7 — correctness and cleanup (next)

Route identity fixes, workspace root auto-discovery, interface contract alignment, config wiring, lint/build stabilization. See `NEXT-STEPS.md` Phase A and B.

## Phase 8 — multi-language support

LanguageProvider interface, TypeScriptProvider (wrap existing), CppProvider (tree-sitter-cpp), MakefileProvider (tree-sitter-make), language auto-detection, route detection moved to plugin. See `NEXT-STEPS.md` Phase C.

---

## Contributing mindset

When adding features, prefer this order of operations:

1. define the domain shape
2. add structured extraction
3. expose deterministic query access
4. add search if fuzzy retrieval is needed
5. add summarization only after structure exists
6. expose through CLI and MCP
7. add UI last

This keeps the project grounded and maintainable.

---

## Consumer repo integration

When this tool indexes a codebase, it stores all artifacts in a `.codeinsight/` directory at the workspace root. This is the only filesystem footprint the tool creates.

### Git strategy for consumer repos

**`.codeinsight/` should be gitignored.** The index is derived data — it can be regenerated from source at any time. The tool will check for this on first run and offer guidance.

Recommended `.gitignore` entry:

```
# Code Insight local index (regenerated on demand)
.codeinsight/
```

A `codeinsight.config.ts` at the repo root is the one artifact a team might optionally commit to share configuration. The tool works with no config file at all.

### Agent compatibility

Most AI agents (Claude Code, Copilot, Cursor) respect `.gitignore` when searching. This means `.codeinsight/` being gitignored prevents agents from accidentally reading/searching the index files. The tool itself uses a layered ignore strategy: built-in defaults, `.gitignore` patterns (as one input, not the only input), and config-level overrides.

See ARCHITECTURE.md for the full integration design.

### Branch changes

The tool handles git branch switches automatically. When files change (from any source — branch switch, rebase, manual edit), the incremental re-indexing system detects changed content hashes and re-parses only the affected files. No git hooks or special configuration needed.

See ARCHITECTURE.md for the full branch change behavior specification.

---

## What success looks like

A good version of this repository will let an AI agent or developer connect to a local codebase and quickly answer questions that normally require a lot of manual repo spelunking.

The best signal of success is not that the system produces impressive prose.

It is that it can provide:

- correct symbol resolution
- reliable dependency relationships
- useful framework-aware structure
- strong summaries backed by explicit context
- consistent machine-readable results

---

## Next recommended artifacts

After the README and architecture doc, the next high-value documents to create would be:

- `docs/architecture/decisions.md` or ADRs
- `CONTRIBUTING.md`
- `docs/protocols/mcp-tools.md`
- `docs/architecture/domain-model.md`
- `docs/architecture/indexing-pipeline.md`
- initial package-level `README.md` files
- a concrete `codeinsight.config.ts` spec
- a milestone-based implementation plan

---

## License

TBD

---

## A note on naming

The examples in this README use placeholder names like `insight` and `codeinsight.config.ts`. Adjust those to your preferred actual product and package naming once the repo name is finalized.
