import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { configSchema, type CodeInsightConfig } from './schema.js';
import { getDefaultConfig } from './defaults.js';

const CONFIG_FILENAMES = ['codeinsight.config.json', '.codeinsightrc.json'];

/**
 * Load configuration from the workspace root.
 * Falls back to defaults if no config file is found.
 */
export async function loadConfig(workspacePath: string): Promise<CodeInsightConfig> {
  const absPath = resolve(workspacePath);

  for (const filename of CONFIG_FILENAMES) {
    const configPath = join(absPath, filename);
    if (existsSync(configPath)) {
      const raw = await readFile(configPath, 'utf-8');
      const parsed = JSON.parse(raw);
      return configSchema.parse(parsed);
    }
  }

  return getDefaultConfig();
}

/**
 * Merge a partial config override with defaults.
 */
export function mergeConfig(overrides: Record<string, unknown>): CodeInsightConfig {
  return configSchema.parse(overrides);
}
