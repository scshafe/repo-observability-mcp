import { describe, it, expect } from 'vitest';
import { generateId, fileId, symbolId, edgeId } from './ids.js';

describe('generateId', () => {
  it('produces deterministic output', () => {
    const a = generateId('foo', 'bar');
    const b = generateId('foo', 'bar');
    expect(a).toBe(b);
  });

  it('produces different output for different inputs', () => {
    const a = generateId('foo', 'bar');
    const b = generateId('foo', 'baz');
    expect(a).not.toBe(b);
  });

  it('returns 16 character hex string', () => {
    const id = generateId('test');
    expect(id).toMatch(/^[0-9a-f]{16}$/);
  });

  it('treats argument order as significant', () => {
    const a = generateId('a', 'b');
    const b = generateId('b', 'a');
    expect(a).not.toBe(b);
  });
});

describe('fileId', () => {
  it('produces stable ids for same path', () => {
    expect(fileId('src/index.ts')).toBe(fileId('src/index.ts'));
  });

  it('produces different ids for different paths', () => {
    expect(fileId('src/a.ts')).not.toBe(fileId('src/b.ts'));
  });
});

describe('symbolId', () => {
  it('includes file path in id computation', () => {
    const a = symbolId('a.ts', 'foo', 'function');
    const b = symbolId('b.ts', 'foo', 'function');
    expect(a).not.toBe(b);
  });

  it('includes kind in id computation', () => {
    const a = symbolId('a.ts', 'Foo', 'class');
    const b = symbolId('a.ts', 'Foo', 'interface');
    expect(a).not.toBe(b);
  });
});

describe('edgeId', () => {
  it('produces deterministic ids', () => {
    const a = edgeId('node1', 'node2', 'imports');
    const b = edgeId('node1', 'node2', 'imports');
    expect(a).toBe(b);
  });

  it('direction matters', () => {
    const a = edgeId('node1', 'node2', 'imports');
    const b = edgeId('node2', 'node1', 'imports');
    expect(a).not.toBe(b);
  });
});
