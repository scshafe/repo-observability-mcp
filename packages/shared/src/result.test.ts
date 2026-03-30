import { describe, it, expect } from 'vitest';
import { ok, err, unwrap } from './result.js';

describe('Result', () => {
  it('ok creates a success result', () => {
    const result = ok(42);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value).toBe(42);
    }
  });

  it('err creates a failure result', () => {
    const result = err(new Error('fail'));
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.message).toBe('fail');
    }
  });

  it('unwrap returns value for ok', () => {
    expect(unwrap(ok('hello'))).toBe('hello');
  });

  it('unwrap throws for err with Error', () => {
    expect(() => unwrap(err(new Error('boom')))).toThrow('boom');
  });

  it('unwrap throws for err with string', () => {
    expect(() => unwrap(err('boom'))).toThrow('boom');
  });
});
