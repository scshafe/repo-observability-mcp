import { CodeInsightEngine, type EngineOptions, type WorkspaceStatus, type IndexResult } from './engine.js';

export interface WorkspaceEntry {
  id: string;
  path: string;
  engine: CodeInsightEngine;
  status: WorkspaceStatus | null;
  lastError: string | null;
}

/**
 * Multi-workspace manager.
 * Maintains multiple CodeInsightEngine instances, one per workspace.
 * Useful for team/hosted scenarios where a single server manages
 * multiple codebases.
 */
export class MultiWorkspaceManager {
  private workspaces = new Map<string, WorkspaceEntry>();

  /**
   * Add a workspace to be managed.
   */
  add(id: string, path: string, options?: Omit<EngineOptions, 'workspacePath'>): WorkspaceEntry {
    if (this.workspaces.has(id)) {
      throw new Error(`Workspace "${id}" already registered`);
    }

    const engine = new CodeInsightEngine({ ...options, workspacePath: path });
    const entry: WorkspaceEntry = { id, path, engine, status: null, lastError: null };
    this.workspaces.set(id, entry);
    return entry;
  }

  /**
   * Remove a workspace.
   */
  remove(id: string): boolean {
    return this.workspaces.delete(id);
  }

  /**
   * Get a workspace engine by ID.
   */
  get(id: string): CodeInsightEngine | undefined {
    return this.workspaces.get(id)?.engine;
  }

  /**
   * Index all workspaces. Returns results keyed by workspace ID.
   */
  async indexAll(): Promise<Map<string, IndexResult>> {
    const results = new Map<string, IndexResult>();

    for (const [id, entry] of this.workspaces) {
      try {
        const result = await entry.engine.index();
        entry.status = await entry.engine.getStatus();
        entry.lastError = null;
        results.set(id, result);
      } catch (error) {
        entry.lastError = error instanceof Error ? error.message : String(error);
        console.error(`Failed to index workspace "${id}":`, error);
      }
    }

    return results;
  }

  /**
   * Index a single workspace.
   */
  async index(id: string): Promise<IndexResult> {
    const entry = this.workspaces.get(id);
    if (!entry) throw new Error(`Workspace "${id}" not found`);

    const result = await entry.engine.index();
    entry.status = await entry.engine.getStatus();
    entry.lastError = null;
    return result;
  }

  /**
   * List all registered workspaces with their status.
   */
  list(): WorkspaceEntry[] {
    return [...this.workspaces.values()];
  }

  /**
   * Get the total number of managed workspaces.
   */
  get size(): number {
    return this.workspaces.size;
  }
}
