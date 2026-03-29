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

This repo is intended to begin as a **TypeScript-first, local-first MVP** with architecture that can later support:

- Next.js for a web/admin UI
- Neon/Postgres for hosted/shared metadata
- S3 for artifact and snapshot storage
- Vercel for deployment of web surfaces

For the first versions, the priority is **excellent local code intelligence**, not heavy infrastructure.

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

### Plugin-extensible

Framework-specific understanding should be added through plugins, not hardcoded into the entire core.

### Thin adapters

The CLI and MCP server should reuse the same core logic. They are delivery surfaces, not alternate brains.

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

## Proposed repository layout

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

**parser → symbol graph → query/search → summarization → surfaces**

This helps preserve separation of concerns and makes it easier to grow the system over time.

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

The best first milestone is intentionally narrow.

## MVP target

A local-first TypeScript/Next.js code insight engine that can:

- parse TS and TSX
- index files, imports, exports, and major symbols
- build a semantic graph
- detect Next.js routes and handlers
- support search and structured queries
- generate basic summaries
- expose a focused MCP toolset
- persist locally

## MVP questions it should answer well

- Where is this symbol defined?
- What imports or calls this symbol?
- What routes exist?
- Which files likely implement auth?
- Summarize this file or route.
- What code is likely impacted by changing this module?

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

## Phase 0 — repository foundation

- scaffold monorepo
- create package boundaries
- set up shared types and config loading
- create CLI and MCP server shells
- establish testing and linting

## Phase 1 — parsing and indexing

- file discovery
- ignore/include handling
- TypeScript parser
- normalized AST
- symbol extraction
- imports/exports graph
- local persistence

## Phase 2 — queries and search

- symbol resolution
- references
- callers/dependents
- path and symbol search
- basic impact analysis
- JSON result schemas

## Phase 3 — summaries

- deterministic summaries
- summary context packing
- summary caching
- optional provider abstraction

## Phase 4 — framework intelligence

- Next.js routes
- middleware
- server actions
- route handlers
- React component semantics

## Phase 5 — hosted support

- Neon/Postgres support
- S3 artifacts
- Next.js admin/debug UI
- Vercel deployment for web surfaces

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
