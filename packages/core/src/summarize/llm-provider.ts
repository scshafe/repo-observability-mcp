import type { SummaryContext, SummaryProvider } from './types.js';

/**
 * No-op provider that returns the deterministic summary.
 * Used when no LLM provider is configured.
 */
export function createNoopProvider(): SummaryProvider {
  return {
    name: 'none',
    async summarize(_context: SummaryContext, prompt: string): Promise<string> {
      // Just return the prompt as-is (which is the deterministic summary)
      return prompt;
    },
  };
}

/**
 * Placeholder for an LLM-backed summary provider.
 * In production, this would call an API (Claude, OpenAI, etc.)
 * to generate a natural language summary from the context.
 *
 * The interface is designed so that integrators can implement their
 * own provider by conforming to SummaryProvider.
 *
 * Example usage:
 * ```ts
 * const provider: SummaryProvider = {
 *   name: 'claude',
 *   async summarize(context, prompt) {
 *     const response = await callClaudeAPI({
 *       system: 'Summarize this code context concisely.',
 *       user: prompt,
 *     });
 *     return response.text;
 *   },
 * };
 * ```
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function createLlmProvider(_options: {
  apiKey?: string;
  model?: string;
  baseUrl?: string;
}): SummaryProvider {
  // For now, return a no-op provider.
  // Real implementation would use an HTTP client to call an LLM API.
  return {
    name: 'llm',
    async summarize(context: SummaryContext, prompt: string): Promise<string> {
      // Placeholder: format context into a structured summary
      const lines = [prompt, '', '--- Context ---'];

      if (context.symbols.length > 0) {
        lines.push(`Symbols: ${context.symbols.map((s) => `${s.name} (${s.kind})`).join(', ')}`);
      }
      if (context.dependencies.length > 0) {
        lines.push(`Dependencies: ${context.dependencies.length} relationships`);
      }
      if (context.routes.length > 0) {
        lines.push(`Routes: ${context.routes.map((r) => r.path).join(', ')}`);
      }

      return lines.join('\n');
    },
  };
}
