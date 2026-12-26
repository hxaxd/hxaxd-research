import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/api/**/*.test.ts', 'tests/commands/**/*.test.ts'],
    fileParallelism: false,
    testTimeout: 20000,
    expect: { poll: { timeout: 8_000 } },
  },
});
