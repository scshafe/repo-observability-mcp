import { configSchema, type CodeInsightConfig } from './schema.js';

/**
 * Return the full config with all defaults applied.
 * Works with no arguments for zero-config operation.
 */
export function getDefaultConfig(): CodeInsightConfig {
  return configSchema.parse({});
}
