// Runs only the authoring probe (scripts/authoring/lm_probe.test.ts); see that file.
import { defineConfig } from 'vitest/config';
import path from 'path';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['scripts/authoring/*.test.ts'],
    testTimeout: 120_000,
  },
  resolve: {
    alias: { '@': path.resolve(__dirname, '..', '..', 'src') },
  },
});
