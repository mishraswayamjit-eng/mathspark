import { defineConfig } from 'vitest/config';
import path from 'path';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['src/**/*.test.ts'],
    // Whole-bank tests build thousands of scenes; 5s is too tight when the machine is busy.
    // This only lengthens the wait: nothing a test checks is relaxed.
    testTimeout: 30_000,
    coverage: { provider: 'v8', reporter: ['text', 'lcov'] },
  },
  resolve: {
    alias: { '@': path.resolve(__dirname, 'src') },
  },
});
