import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: { include: ['src/**/*.test.ts', 'api/**/*.test.ts'], exclude: ['src/__scratch/**', 'node_modules/**'] },
});
