import { describe, it, expect, beforeAll } from 'vitest';
import { parseSource, initParser } from './tree-sitter-parser.js';
import { extractCalls } from './call-extractor.js';

beforeAll(async () => {
  await initParser();
});

describe('extractCalls', () => {
  it('extracts simple function calls', async () => {
    const tree = await parseSource('function foo() {} function bar() { foo(); }', 'typescript');
    const calls = extractCalls(tree);
    const fooCalls = calls.filter((c) => c.calledName === 'foo');
    expect(fooCalls.length).toBeGreaterThanOrEqual(1);
    expect(fooCalls[0].callerName).toBe('bar');
  });

  it('extracts calls in arrow functions', async () => {
    const tree = await parseSource('function helper() {} const run = () => { helper(); };', 'typescript');
    const calls = extractCalls(tree);
    const helperCalls = calls.filter((c) => c.calledName === 'helper');
    expect(helperCalls.length).toBeGreaterThanOrEqual(1);
    expect(helperCalls[0].callerName).toBe('run');
  });

  it('extracts top-level calls with null caller', async () => {
    const tree = await parseSource('function setup() {} setup();', 'typescript');
    const calls = extractCalls(tree);
    const setupCalls = calls.filter((c) => c.calledName === 'setup');
    expect(setupCalls.length).toBeGreaterThanOrEqual(1);
    expect(setupCalls[0].callerName).toBeNull();
  });

  it('extracts member expression calls', async () => {
    const tree = await parseSource('const db = getDb(); db.query("SELECT 1");', 'typescript');
    const calls = extractCalls(tree);
    const queryCalls = calls.filter((c) => c.calledName === 'query');
    expect(queryCalls.length).toBeGreaterThanOrEqual(1);
  });

  it('filters out console.log and other builtins', async () => {
    const tree = await parseSource('console.log("hi"); setTimeout(() => {}, 100);', 'typescript');
    const calls = extractCalls(tree);
    expect(calls.filter((c) => c.calledName === 'log')).toHaveLength(0);
    expect(calls.filter((c) => c.calledName === 'setTimeout')).toHaveLength(0);
  });

  it('provides source ranges', async () => {
    const tree = await parseSource('function a() {} a();', 'typescript');
    const calls = extractCalls(tree);
    const aCalls = calls.filter((c) => c.calledName === 'a');
    expect(aCalls.length).toBeGreaterThanOrEqual(1);
    expect(aCalls[0].range.startLine).toBe(1);
  });
});
