import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: '/portfolio/factorion-cycles/',
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
  test: {
    testTimeout: 120000,
  },
});
