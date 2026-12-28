import { defineConfig, mergeConfig } from 'vitest/config';
import baseConfig from '../../vite.config';

/**
 * [GAMEPLAY] test runner for unit tests colocated in `src/core/**\/__tests__/`.
 * Usage (from repo root): `npx vitest run -c src/core/vitest.gameplay.config.ts`
 *
 * TODO(Architect): add `'src/**\/*.test.ts'` to `test.include` in vite.config.ts
 * so `npm test` picks these tests up automatically; this file can then be removed.
 */
export default mergeConfig(
  baseConfig,
  defineConfig({
    test: {
      include: ['src/core/**/__tests__/**/*.test.ts'],
    },
  }),
);
