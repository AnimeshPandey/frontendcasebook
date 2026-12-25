import { test, expect } from 'vitest';
test.skipIf(typeof window === 'undefined')('reads the viewport', () => expect(window.innerWidth).toBeGreaterThan(0));
test('formats a date', () => expect(new Date(0).toISOString()).toBe('1970-01-01T00:00:00.000Z'));
