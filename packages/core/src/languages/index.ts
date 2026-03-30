export { LanguageRegistry } from './registry.js';
export type { LanguageProvider } from './types.js';
export { createTypescriptProvider } from './typescript-provider.js';

import type { LanguageProvider } from './types.js';
import { createTypescriptProvider } from './typescript-provider.js';

/**
 * Get the default set of built-in language providers.
 */
export function getBuiltinProviders(): LanguageProvider[] {
  return [
    createTypescriptProvider(),
  ];
}
