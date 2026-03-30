export { PluginManager } from './plugin-manager.js';
export type { CodeInsightPlugin, PluginFileContext, PluginEnrichResult } from './types.js';
export { createTypescriptPlugin } from './typescript-plugin.js';
export { createNextjsPlugin } from './nextjs-plugin.js';
export { createReactPlugin } from './react-plugin.js';

import type { CodeInsightPlugin } from './types.js';
import { createTypescriptPlugin } from './typescript-plugin.js';
import { createNextjsPlugin } from './nextjs-plugin.js';
import { createReactPlugin } from './react-plugin.js';

/**
 * Get the default set of built-in plugins.
 */
export function getBuiltinPlugins(): CodeInsightPlugin[] {
  return [
    createTypescriptPlugin(),
    createNextjsPlugin(),
    createReactPlugin(),
  ];
}
