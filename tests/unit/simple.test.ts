import { describe, expect, test } from 'bun:test';

describe('Simple Test', () => {
  test('should pass', () => {
    expect(1 + 1).toBe(2);
  });

  test('should handle strings', () => {
    expect('hello').toBe('hello');
  });
});
