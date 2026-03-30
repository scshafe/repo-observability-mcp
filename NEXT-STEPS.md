# Next Steps Plan

This plan incorporates findings from the MVP assessment review and the multi-language architecture design. It is ordered by priority: correctness first, then architecture cleanup, then expansion.

---

## Phase A: Correctness fixes (from MVP assessment)

These must be done before any new features. Trust is existential.

### A.1 — Route identity collision

**Problem:** Route nodes keyed by `route:${path}` cause collisions — `app/page.tsx` and `app/layout.tsx` both produce `route:/`, leading to wrong file associations in query results.

**Fix:** Key route nodes by `route:${type}:${filePath}` instead of `route:${path}`. This makes identity unique per source file. Update `graph-builder.ts` route node creation and all route query functions.

**Files:** `packages/core/src/graph/graph-builder.ts`, `packages/core/src/query/find-routes.ts`

### A.2 — Workspace root auto-discovery

**Problem:** Engine uses provided `workspacePath` directly. Indexing `examples/sample-next-app/app/dashboard` finds only one file and disables the Next.js plugin.

**Fix:** Call `findWorkspaceRoot(workspacePath)` at the start of `index()` to resolve to the enclosing project root. The function already exists in `workspace/discovery.ts` — it just isn't called.

**Files:** `packages/core/src/engine.ts`

### A.3 — getStatus() semantics

**Problem:** `getStatus()` returns zero counts before indexing, which makes the web dashboard misleading.

**Fix:** Add an `indexed: boolean` field to `WorkspaceStatus`. Change `getStatus()` to either auto-index (via `ensureIndexed()`) or explicitly return the `indexed` flag so consumers can distinguish "not indexed" from "empty workspace."

**Files:** `packages/core/src/engine.ts`, `apps/web/src/app/page.tsx`

### A.4 — findReferences contract alignment

**Problem:** `findReferences` claims to find symbol references but only finds files importing the containing file.

**Fix:** Rename the MCP tool description and CLI help text to accurately describe file-level import tracking. Add a comment documenting the current granularity. True symbol-level references can be a future enhancement.

**Files:** `packages/core/src/query/find-references.ts`, `apps/mcp-server/src/tools/find-references.ts`, `apps/cli/src/commands/query.ts`

### A.5 — Lint fixes

**Problem:** 46 ESLint errors in `packages/core`.

**Fix:** Run `pnpm lint --fix` and manually fix remaining issues. Add lint to CI gate.

**Files:** Various files in `packages/core/src/`

### A.6 — Web app build stability

**Problem:** Web build flakes under Turbo, no `check-types` script, `turbo.json` missing web outputs.

**Fix:**
- Add `check-types` script to `apps/web/package.json`
- Add `.next/**` to web build outputs in `turbo.json`
- Decouple web test from web build if needed

**Files:** `apps/web/package.json`, `turbo.json`

---

## Phase B: Architecture cleanup

### B.1 — Wire storage backend abstraction

**Problem:** Engine calls `saveIndex`/`loadIndex` from `json-cache.ts` directly, bypassing the `StorageBackend` abstraction that already exists.

**Fix:** Use `createStorageBackend(config, cacheDir)` in the engine and call `backend.save()`/`backend.load()` instead of direct JSON cache functions.

**Files:** `packages/core/src/engine.ts`

### B.2 — Wire config flags to behavior

**Problem:** `workspace.include`, `search.enabled`, `mcp.enabledTools` exist in schema but aren't used.

**Fix:**
- Apply `workspace.include` patterns in `file-collector.ts`
- Gate search in engine when `search.enabled` is false
- Filter tool registration in MCP server using `mcp.enabledTools`
- Or remove unused config fields until they're needed

**Files:** `packages/core/src/workspace/file-collector.ts`, `packages/core/src/engine.ts`, `apps/mcp-server/src/index.ts`, `packages/core/src/config/schema.ts`

### B.3 — Unify plugin enrichment

**Problem:** `enrichFile()` is called twice per file (once before graph build for symbols, once after for nodes/edges). This is wasteful and fragile.

**Fix:** Call `enrichFile()` once during parsing, collecting all results (symbols, nodes, edges). Apply symbol additions before graph build, apply node/edge additions after.

**Files:** `packages/core/src/engine.ts`

### B.4 — CLI serve command

**Problem:** `insight serve` prints config text instead of launching the MCP server.

**Fix:** Actually spawn the MCP server process on stdio, or import and run the server directly. Move config printing to `insight serve --help` or `insight config`.

**Files:** `apps/cli/src/commands/serve.ts`

### B.5 — Structured MCP responses

**Problem:** MCP tools return text blobs instead of structured data. Agents can't parse them programmatically.

**Fix:** Return both `content` (text for display) and `structuredContent` (JSON for programmatic use) from each tool. Use `outputSchema` in tool registration.

**Files:** All files in `apps/mcp-server/src/tools/`

---

## Phase C: Multi-language architecture

### C.1 — LanguageProvider interface + registry

Create the language abstraction layer:

```
packages/core/src/languages/
├── types.ts                  # LanguageProvider interface
├── registry.ts               # LanguageRegistry class
└── index.ts                  # barrel + getBuiltinProviders()
```

`LanguageProvider` encapsulates: grammar loading, symbol extraction, import/export parsing, call extraction, import resolution, builtin filtering, file extensions, project markers, ignore patterns.

`LanguageRegistry` dispatches by file extension and basename, provides merged extensions/ignores, detects active languages from workspace.

### C.2 — TypeScriptProvider

Wraps existing extractors (no logic duplication):
- `extractSymbols` → `symbol-extractor.ts`
- `extractImports/Exports` → `import-extractor.ts`
- `extractCalls` → `call-extractor.ts`
- `resolveImportPath` → extracted from `graph-builder.ts`

### C.3 — Wire registry into engine

Replace all hard-coded language dispatch:
- `tree-sitter-parser.ts`: accept grammar paths from registry
- `file-collector.ts`: use `registry.getAllExtensions()`
- `graph-builder.ts`: use `provider.resolveImportPath()`
- `engine.ts`: dispatch through `registry.getProviderForFile()`

### C.4 — Move route detection to Next.js plugin

Route detection is framework-specific, not language-specific. Move `detectRoute()` from `graph-builder.ts` into `nextjs-plugin.ts` `enrichGraph()`.

### C.5 — Extend shared types

Add to `SymbolKind`: `'struct' | 'macro' | 'target'`
Add to `EdgeKind`: `'includes'`

### C.6 — CppProvider

New provider for C/C++:
- Grammar: `tree-sitter-cpp`, `tree-sitter-c` (WASM)
- Symbols: `function_definition`, `class_specifier`, `struct_specifier`, `enum_specifier`, `namespace_definition`, preprocessor macros
- Imports: `#include "..."` (project-local only, skip `<>` system includes)
- Exports: empty (heuristic: `.h`/`.hpp` symbols get `exportStatus: 'named'`)
- Calls: `call_expression` with method access (`->`, `.`)
- Extensions: `cpp, c, h, hpp, cc, cxx, hxx`
- Project markers: `CMakeLists.txt, Makefile, .clangd, compile_commands.json`

### C.7 — MakefileProvider

New provider for Makefiles:
- Grammar: `tree-sitter-make` (WASM)
- Symbols: rule targets → `kind: 'target'`, variable assignments → `kind: 'variable'`
- Imports: `include` directives
- Calls: prerequisite lists (target dependencies)
- Matching: basename-based (`Makefile`, `GNUmakefile`) + extension (`.mk`)

### C.8 — Language auto-detection

Add `'auto'` as a config value for `parsers.languages`. When set, scan workspace for project markers and file extensions, activate relevant providers.

---

## Phase D: Branch change behavior

### How the tool responds to git branch changes

When a developer or agent switches branches in a repository being analyzed:

**Current behavior:** The tool does not watch for branch changes. It caches based on file content hashes and config hash. On the next `index()` call:

1. If no files changed (same branch, no edits): cache hit, instant response
2. If files changed (branch switch): incremental re-index detects changed hashes, re-parses only modified files, removes stale nodes for deleted files
3. If new files appear (branch added files): incremental re-index picks them up

**This is already correct** for the agent use case. The agent calls `index()` or a tool triggers `ensureIndexed()`, and the incremental system handles the rest. Branch switches are just another form of "files changed."

**Enhancement needed:** The config hash includes the full config, not a workspace content fingerprint. If you switch to a branch with the same config but different files, the cache detects staleness via file hashes. However, if you switch to a branch with a different `tsconfig.json` or `codeinsight.config.ts`, the config hash changes and triggers a full re-index (which is correct behavior).

**Future watch mode:** Phase 2's planned `insight watch` would use filesystem watchers (e.g., `chokidar` or Node.js `fs.watch`) to detect changes in real time. A branch switch would trigger a burst of file change events that the watcher would debounce and then trigger incremental re-indexing. This is not yet implemented but the architecture supports it.

**Git hook integration (optional future):** A `post-checkout` git hook could call `insight index` to pre-warm the cache after branch switches. This would be opt-in and documented, not installed automatically.

---

## Implementation order

```
Phase A (correctness)     → must be first, all items
Phase B (cleanup)         → B.1, B.2, B.3, B.5 are high priority
Phase C (multi-language)  → C.1-C.4 first (abstraction), then C.5-C.8 (new languages)
Phase D (branch behavior) → mostly already works; document + add watch mode later
```

Each phase should end with all tests green and `pnpm build && pnpm test && pnpm lint` passing.
