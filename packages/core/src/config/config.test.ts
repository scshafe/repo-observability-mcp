import { describe, it, expect } from 'vitest';
import { getDefaultConfig } from './defaults.js';
import { mergeConfig } from './loader.js';

describe('getDefaultConfig', () => {
  it('returns complete config with all defaults', () => {
    const config = getDefaultConfig();
    expect(config.workspace.root).toBe('.');
    expect(config.workspace.maxFileSizeKb).toBe(500);
    expect(config.workspace.ignore).toEqual([]);
    expect(config.parsers.languages).toContain('typescript');
    expect(config.parsers.languages).toContain('tsx');
    expect(config.indexing.cacheDir).toBe('.codeinsight');
    expect(config.search.enabled).toBe(true);
    expect(config.mcp.enabledTools).toContain('find_symbol');
  });
});

describe('mergeConfig', () => {
  it('merges partial overrides with defaults', () => {
    const config = mergeConfig({
      workspace: { maxFileSizeKb: 1000 },
    });
    expect(config.workspace.maxFileSizeKb).toBe(1000);
    expect(config.workspace.root).toBe('.'); // default preserved
  });

  it('overrides ignore patterns', () => {
    const config = mergeConfig({
      workspace: { ignore: ['vendor/**'] },
    });
    expect(config.workspace.ignore).toEqual(['vendor/**']);
  });

  it('overrides enabled tools', () => {
    const config = mergeConfig({
      mcp: { enabledTools: ['find_symbol'] },
    });
    expect(config.mcp.enabledTools).toEqual(['find_symbol']);
  });
});
