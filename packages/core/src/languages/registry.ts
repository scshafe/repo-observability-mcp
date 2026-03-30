import { existsSync } from 'node:fs';
import { join, basename, extname } from 'node:path';
import type { LanguageProvider } from './types.js';
import type { SourceFile } from '@code-insight/shared';

/**
 * Registry that maps file extensions and basenames to LanguageProviders.
 * Replaces all hardcoded extension lists and language switch statements.
 */
export class LanguageRegistry {
  private providers: LanguageProvider[] = [];
  private extMap = new Map<string, LanguageProvider>();
  private nameMap = new Map<string, LanguageProvider>();

  register(provider: LanguageProvider): void {
    this.providers.push(provider);
    for (const ext of provider.fileExtensions) {
      this.extMap.set(ext.toLowerCase(), provider);
    }
    if (provider.fileNames) {
      for (const name of provider.fileNames) {
        this.nameMap.set(name, provider);
      }
    }
  }

  /** Get the provider for a file by extension, then basename fallback. */
  getProviderForFile(fileName: string): LanguageProvider | null {
    const ext = extname(fileName).replace('.', '').toLowerCase();
    if (ext && this.extMap.has(ext)) {
      return this.extMap.get(ext)!;
    }
    // Basename fallback for extensionless files like Makefile
    const base = basename(fileName);
    return this.nameMap.get(base) ?? null;
  }

  /** Get provider by ID. */
  getProviderById(id: string): LanguageProvider | null {
    return this.providers.find((p) => p.id === id) ?? null;
  }

  /** Union of all registered file extensions. */
  getAllExtensions(): Set<string> {
    return new Set(this.extMap.keys());
  }

  /** Union of all registered basenames. */
  getAllFileNames(): Set<string> {
    return new Set(this.nameMap.keys());
  }

  /** Resolve a grammar WASM path by grammar ID. */
  getGrammarPath(grammarId: string): string | null {
    for (const provider of this.providers) {
      if (grammarId in provider.grammarPaths) {
        return provider.grammarPaths[grammarId];
      }
    }
    return null;
  }

  /** Detect which providers are relevant for a workspace. */
  detectActiveProviders(workspacePath: string): LanguageProvider[] {
    return this.providers.filter((provider) =>
      provider.projectMarkers.some((marker) => existsSync(join(workspacePath, marker))),
    );
  }

  /** Merge ignore patterns from all registered providers. */
  getAllIgnorePatterns(): string[] {
    const patterns = new Set<string>();
    for (const provider of this.providers) {
      for (const pattern of provider.ignorePatterns) {
        patterns.add(pattern);
      }
    }
    return [...patterns];
  }

  /** Classify a file's language using registered providers. */
  classifyLanguage(fileName: string): string | null {
    const provider = this.getProviderForFile(fileName);
    return provider?.classifyLanguage(fileName) ?? null;
  }

  /** Resolve an import path using the provider for the importing file. */
  resolveImportPath(
    fromRelPath: string,
    importSource: string,
    knownFiles: Map<string, SourceFile>,
  ): string | null {
    const provider = this.getProviderForFile(fromRelPath);
    return provider?.resolveImportPath(fromRelPath, importSource, knownFiles) ?? null;
  }

  getAll(): LanguageProvider[] {
    return [...this.providers];
  }
}
