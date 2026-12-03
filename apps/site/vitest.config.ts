/**
 * The Guest app's test setup.
 *
 * The only tests here are for the storage rules behind the wind box (`siteGeo.ts`): date arithmetic
 * and key matching, no DOM. Node is enough, and `@/` resolves the way the app resolves it.
 */
import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  test: { include: ['src/**/*.test.ts'] },
});
