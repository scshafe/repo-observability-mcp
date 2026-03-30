# MVP Assessment

## Review Metadata

- Reviewed at: `2026-03-30 02:08:06 PDT`
- Latest commit reviewed: `578145e342780ab925dbcc07b10159df088c043c` (`578145e`)
- Commit subject: `Add .next/ to gitignore and remove committed build output`
- Commit author: `scshafe`
- Commit time: `2026-03-30T00:44:33-07:00`

## Executive Summary

This repository is a credible local-first MVP for code intelligence, not a thin scaffold. It has a real TypeScript analysis engine, a thin CLI, an MCP server, a simple web surface, and a meaningful automated test suite around the core. The strongest part of the implementation is the shape of the system: `packages/core` contains the parser, graph, query, plugin, summarize, config, and storage modules, while the CLI and MCP server mostly delegate to the same engine.

The main gap is not lack of code. The main gap is trustworthiness of semantics at the public surface. Several interfaces imply a stronger level of semantic precision than the implementation actually guarantees, especially around route identity, workspace-root handling, status reporting, and “reference” semantics. The result is a project with solid MVP momentum and medium architecture quality, but low current production readiness for agent-facing use until correctness and interface-contract issues are tightened.

## Evidence and Method

This assessment is based on non-mutating repo inspection and local verification of:

- docs: `README.md`, `ARCHITECTURE.md`, `PLAN.md`
- packaging/runtime: root `package.json`, workspace package manifests, `turbo.json`
- implementation seams in `packages/core`, `apps/cli`, `apps/mcp-server`, and `apps/web`
- verification commands:
  - `pnpm build`
  - `pnpm check-types`
  - `pnpm lint`
  - `pnpm test`
  - CLI runs against `examples/sample-next-app`

Key observed runtime results:

- `pnpm build`: passed
- `pnpm check-types`: passed, but did not include `apps/web` because the web package has no `check-types` script
- `pnpm lint`: failed with 46 errors in `packages/core`
- `pnpm test`: failed at the monorepo level because Turbo makes `test` depend on `build`, and the web build intermittently failed under that path with a Next `ENOENT ... 500.html` rename error
- sample app indexing via CLI: `12 files / 18 symbols / 37 edges / 3 routes`, with cache hits working

## Functionality Review

### What the repo actually delivers today

The implemented system provides:

- file discovery and collection for JS/TS-family source files
- tree-sitter parsing
- symbol extraction
- import extraction
- call extraction
- in-memory graph construction
- deterministic queries over symbols, routes, callers, dependents, and impact
- deterministic summaries for files, symbols, and routes
- local JSON-backed incremental cache loading and stale-file detection
- plugin hooks for file and graph enrichment
- optional TypeScript checker enrichment for re-export metadata and type hierarchy edges
- a CLI
- an MCP server exposing the core query/search/summary surface
- a minimal Next.js web dashboard

### Capability Matrix

| Capability | Status | Notes |
| --- | --- | --- |
| Workspace indexing | Implemented and working | Core indexing works and cache reloads correctly on the sample app. |
| Incremental cache use | Implemented and working | JSON cache load path works when config hash matches. |
| Symbol lookup | Implemented and working | `findSymbol` behaves as expected for direct symbol matches like `getCurrentUser`. |
| Caller lookup | Implemented and working | `findCallers` returns direct inbound `calls` edges and worked for `getCurrentUser`. |
| Dependents lookup | Implemented and working | File-level import graph traversal works. |
| Impact analysis | Implemented and working | Useful file-level impact output; route attachment is helpful but inherits route correctness risks. |
| Route detection | Implemented but correctness-risky | Convention detection exists, but route node identity collides on shared paths like `/`. |
| Reference lookup | Implemented but overstated | Current logic finds importing files of the containing file, not general symbol references. |
| Search | Implemented and working | Lightweight name/path/route search is useful for MVP discovery. |
| Deterministic summaries | Implemented and working | File/symbol/route summaries are coherent and useful. |
| Plugin enrichment | Implemented but partial | Plugin manager and built-in plugins exist; some plugin capabilities are metadata-only or unfinished. |
| Type-aware analysis | Implemented but partial | Re-export metadata and hierarchy edges are added, but the enrichment is not broadly surfaced. |
| Multiple storage backends | Declared but mostly not wired | Storage abstraction exists, but engine persistence still goes directly through JSON cache functions. |
| MCP tool gating by config | Declared but not wired | `mcp.enabledTools` exists in config but is not used by server registration. |
| LLM-backed summarization | Declared but not wired | Provider abstraction exists, but runtime summaries are deterministic only. |

### Correctness and behavior gaps observed at runtime

#### 1. Route identity is not stable enough

`packages/core/src/graph/graph-builder.ts` creates route nodes keyed only by route path:

- `id: route:${routeInfo.path}`

That means `app/page.tsx` and `app/layout.tsx` both target `route:/`. The query layer then resolves the exposing file by taking the first incoming `exposes_route` edge. On the sample app, the CLI returned:

- `/` from `app/layout.tsx`
- `type: "page"`

That is inconsistent: the file path belongs to the layout, but the type shown was `page`. This is a high-severity truth-model issue because it makes agent-facing route answers plausible but wrong.

#### 2. Workspace root discovery exists but is not used

`findWorkspaceRoot()` is implemented in `packages/core/src/workspace/discovery.ts`, but the engine constructor/index path uses the provided `workspacePath` directly. Indexing `examples/sample-next-app/app/dashboard` therefore indexed only one file, disabled the Next plugin, and found no routes. This is high-severity because users can reasonably expect nested paths to resolve to the enclosing project root.

#### 3. Status is not a reliable readiness signal before indexing

`CodeInsightEngine.getStatus()` reports current in-memory counts without forcing indexing. A fresh engine pointed at the sample app reported:

- `fileCount: 0`
- `symbolCount: 0`
- `routeCount: 0`
- `lastIndexedAt: null`

This is a valid implementation detail but a weak public contract. The web app relies on that status path and therefore can present an empty dashboard even when the workspace is valid and indexable.

#### 4. “References” means importers of the file, not references to the symbol

The query contract says “Find all files that import or reference a given symbol,” but the implementation only:

- finds the file containing the symbol
- walks incoming `imports` edges to that file

It does not construct or query symbol-level `references` edges. For MVP this can still be useful, but the name and description overclaim semantic precision.

#### 5. Web graph metrics are reconstructed approximations

The web helper builds graph stats from:

- `engine.search('', { limit: 1000 })`
- `status.edgeCount`

It then reports:

- node counts by search result type
- all edges as `imports` with the total edge count

That makes the web graph page a demo dashboard, not an observability tool over the actual graph model.

## Architecture / Design SWOT

### Strengths

- **Good monorepo shape**: the repo layout is sensible, with `packages/core` and `packages/shared` doing real work and app packages acting as adapters.
- **Thin adapter discipline**: the CLI and MCP server mostly forward to `CodeInsightEngine`, which matches the stated architecture direction.
- **Real core modularity**: parser, graph, query, search, summarize, workspace, config, plugins, and storage are separated into coherent internal modules.
- **Strong test investment in core**: `packages/core` and `packages/shared` have broad Vitest coverage across parser, graph, queries, storage, config, ignore, plugins, and engine behavior.
- **Local-first default**: the project works usefully without cloud dependencies or an LLM.
- **Pragmatic MVP search and summaries**: even though the semantics are lightweight, the search and deterministic summary layers already provide real operator value.

### Weaknesses

- **Engine as a god object**: `CodeInsightEngine` owns config loading, file collection, parsing, graph building, cache persistence, plugin lifecycle, type-aware enrichment, queries, summaries, and status. That is manageable in MVP but already too broad.
- **Aspirational abstractions exceed runtime wiring**: storage backends, artifact stores, summary providers, config-based tool gating, and parts of config are exported and tested in isolation but not actually driving the main engine flow.
- **Truth-model shortcuts leak into interfaces**: route identity, references, and web graph stats are examples where internal shortcuts are exposed as if they were authoritative semantics.
- **Plugin lifecycle is slightly awkward**: full indexing calls `pluginManager.enrichFile()` once before graph build for additional symbols and again after graph build for nodes/edges. That is wasteful and could become fragile if plugins grow side effects.
- **Core hygiene is not under control yet**: the current lint failure count shows the implementation has outpaced cleanup discipline.

### Opportunities

- **Stabilize entity identity**: make route, file, and symbol identity explicit and collision-safe.
- **Split orchestration from service APIs**: extract indexing, query, status, and summarization services out of `CodeInsightEngine`.
- **Make the storage abstraction real**: route engine persistence through `StorageBackend` and `ArtifactStore`, or remove those surfaces until needed.
- **Make MCP results structured-first**: return richer structured payloads rather than only text blocks so agent consumers can compose on top of them.
- **Tighten config to shipped capability**: either wire `workspace.include`, `search.enabled`, `mcp.enabledTools`, and storage selection or narrow the config schema so it reflects actual behavior.

### Threats

- **Trust erosion**: if agent-facing queries return plausible but wrong answers, adoption will collapse faster than feature velocity can recover.
- **Semantic debt compounding**: adding more frameworks or hosted features before cleaning the truth model will make every later fix harder.
- **Interface debt hardening**: once CLI/MCP/config contracts spread, it becomes expensive to rename or narrow overstated semantics.
- **Operational ambiguity**: if build/test/lint health is inconsistent, contributors cannot trust CI signals or local validation.

## Interface Review

### `CodeInsightEngine`

**Assessment:** useful but overloaded.

Strengths:

- straightforward API surface for MVP consumers
- one obvious entry point for CLI and MCP integration
- query/search/summarize methods are easy to call

Weaknesses:

- indexing side effects and query semantics are tightly coupled
- `getStatus()` has ambiguous meaning before indexing
- several imported/exported capabilities are not reflected in runtime behavior

### CLI

**Assessment:** coherent for MVP, but a few contracts are misleading.

Strengths:

- command set maps cleanly to the engine surface
- `--json` support is consistently present on most commands
- sample app exercise showed useful, scriptable output

Weaknesses:

- `serve` does not launch the server; it prints configuration text
- commands assume the caller passes the exact workspace root instead of resolving it
- interface wording overstates semantic strength in places like `references`

### MCP server

**Assessment:** thin and useful, but not yet “structured results first.”

Strengths:

- good parity with CLI capabilities
- simple Zod schemas
- clean registration model

Weaknesses:

- results are rendered as text blobs instead of structured tool payloads
- config does not control tool registration
- `--repo` parsing is minimal and not robustly validated

### Config schema and operational flags

**Assessment:** directionally good, currently too broad.

Strengths:

- clean schema organization
- useful toggles already exist for ignore rules, max file size, languages, and type-aware mode

Weaknesses:

- `workspace.include` is declared but not applied by file collection
- `search.enabled` is declared but unused
- `mcp.enabledTools` is declared but ignored by server registration
- storage/artifact options exist without engine integration

### Web surface

**Assessment:** good demo surface, not yet dependable for observability.

Strengths:

- lightweight and easy to run
- exposes basic dashboard, route list, symbol search, and graph summary views

Weaknesses:

- dashboard status can be zeroed before indexing
- graph metrics are approximated rather than derived from the graph model
- the UI is operationally thin and currently closer to a debugging demo than a review surface

## Quality / Readiness Review

### Verification status

| Gate | Result | Assessment |
| --- | --- | --- |
| `pnpm build` | Pass | Good baseline build health. |
| `pnpm check-types` | Pass | Incomplete signal because `apps/web` has no `check-types` script. |
| `pnpm lint` | Fail | 46 errors in `packages/core`; quality gate is not green. |
| `pnpm test` | Fail | Core/shared tests are strong, but monorepo validation is unstable because `test` depends on build and the web build flakes. |

### Test quality

Positive:

- `packages/core` test coverage is materially strong for an MVP
- parser, graph, query, storage, config, ignore, plugin, and engine flows are covered
- tests prove this is implemented software, not just architecture prose

Gaps:

- adapter surfaces are comparatively under-tested
- `apps/web` has no dedicated test or typecheck gate in package scripts
- some of the biggest correctness risks are still not prevented by tests, especially route identity and surface contract consistency

### Delivery readiness

Current readiness is low for production agent workflows and medium for continued internal development.

Why:

- the core works well enough to iterate on
- but correctness risks affect trust
- build/test/lint signals are not fully reliable
- public interfaces imply more semantic precision than the implementation guarantees

## Prioritized Remediation Roadmap

### 1. Correctness fixes

- Make route node identity collision-safe. Route nodes should distinguish path, type, and source file instead of collapsing on `route:${path}`.
- Use workspace-root discovery in the engine so nested invocation paths resolve to the containing project root.
- Define `getStatus()` semantics clearly:
  - either ensure indexing automatically
  - or return an explicit `indexed` flag and keep counts clearly “current in-memory state”
- Align route query behavior with actual route file ownership and add regression tests for root page/root layout collisions.

### 2. Architecture cleanup

- Split indexing orchestration out of `CodeInsightEngine` into a dedicated indexing service.
- Route persistence through the `StorageBackend` abstraction instead of calling JSON-cache helpers directly from the engine.
- Unify plugin enrichment so each file is enriched once per indexing pass, with explicit phases if needed.
- Either wire the summary-provider abstraction into runtime or reduce it to a future design note until it is real.

### 3. Interface hardening

- Rename or re-scope `findReferences` to match what it actually returns, or implement true symbol-level references.
- Make CLI `serve` actually start the MCP server, and move “print config snippet” to a separate help or doctor command if needed.
- Return structured MCP content in addition to human-readable text so agent consumers can compose downstream logic.
- Tighten config to shipped behavior:
  - implement `workspace.include`, `search.enabled`, `mcp.enabledTools`
  - or remove/defer them from the public schema

### 4. Delivery and CI hygiene

- Fix the current 46 lint errors in `packages/core`.
- Add a `check-types` script to `apps/web` and include it in the monorepo gate.
- Stabilize the web build/test behavior under Turbo.
- Add correct `outputs` for the web build in `turbo.json`.

### 5. Product-surface improvements

- Make the web dashboard explicitly trigger indexing or show “not indexed yet” state.
- Replace reconstructed graph stats with real graph-derived metrics.
- Add lightweight operational views for:
  - indexing history
  - cache source
  - plugin activation
  - type-aware mode status

## Final Assessment

This is a strong MVP direction with real implementation depth, a good architectural starting point, and unusually solid core test investment for this stage. The repo is already useful for local exploration of TypeScript/Next.js codebases, and the thin-adapter approach is largely being honored.

The critical next step is not adding more breadth. It is tightening the truth model and matching interface claims to implementation reality. Once route identity, workspace-root handling, status semantics, reference semantics, and repo health gates are corrected, this project will be in a much better position to support trustworthy agent workflows and to grow into the richer hosted and multi-backend architecture described in its docs.
