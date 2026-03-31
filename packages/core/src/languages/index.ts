export { LanguageRegistry } from './registry.js';
export type { LanguageProvider } from './types.js';
export { createTypescriptProvider } from './typescript-provider.js';
export { createCppProvider } from './cpp-provider.js';
export { createMakefileProvider } from './makefile-provider.js';

import type { LanguageProvider } from './types.js';
import { createTypescriptProvider } from './typescript-provider.js';
import { createCppProvider } from './cpp-provider.js';
import { createMakefileProvider } from './makefile-provider.js';

/**
 * Get the default set of built-in language providers.
 */
export function getBuiltinProviders(): LanguageProvider[] {
  return [
    createTypescriptProvider(),
    createCppProvider(),
    createMakefileProvider(),
  ];
}
