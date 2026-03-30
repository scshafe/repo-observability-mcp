import { describe, it, expect } from 'vitest';
import { normalizePath, relativeTo, getExtension, classifyLanguage } from './paths.js';

describe('normalizePath', () => {
  it('keeps forward slashes as-is', () => {
    expect(normalizePath('src/lib/utils.ts')).toBe('src/lib/utils.ts');
  });

  it('handles empty string', () => {
    expect(normalizePath('')).toBe('');
  });
});

describe('relativeTo', () => {
  it('computes relative path with forward slashes', () => {
    const result = relativeTo('/workspace', '/workspace/src/index.ts');
    expect(result).toBe('src/index.ts');
  });

  it('handles same directory', () => {
    const result = relativeTo('/workspace', '/workspace');
    expect(result).toBe('');
  });
});

describe('getExtension', () => {
  it('extracts ts extension', () => {
    expect(getExtension('foo.ts')).toBe('ts');
  });

  it('extracts tsx extension', () => {
    expect(getExtension('component.tsx')).toBe('tsx');
  });

  it('handles paths with directories', () => {
    expect(getExtension('src/lib/utils.ts')).toBe('ts');
  });

  it('returns empty for no extension', () => {
    expect(getExtension('Makefile')).toBe('');
  });

  it('lowercases extension', () => {
    expect(getExtension('file.TS')).toBe('ts');
  });
});

describe('classifyLanguage', () => {
  it('classifies .ts as typescript', () => {
    expect(classifyLanguage('file.ts')).toBe('typescript');
  });

  it('classifies .tsx as tsx', () => {
    expect(classifyLanguage('file.tsx')).toBe('tsx');
  });

  it('classifies .js as javascript', () => {
    expect(classifyLanguage('file.js')).toBe('javascript');
  });

  it('classifies .mjs as javascript', () => {
    expect(classifyLanguage('file.mjs')).toBe('javascript');
  });

  it('classifies .jsx as jsx', () => {
    expect(classifyLanguage('file.jsx')).toBe('jsx');
  });

  it('classifies .json as json', () => {
    expect(classifyLanguage('file.json')).toBe('json');
  });

  it('returns null for unknown extensions', () => {
    expect(classifyLanguage('file.py')).toBeNull();
  });

  it('returns null for no extension', () => {
    expect(classifyLanguage('Makefile')).toBeNull();
  });
});
