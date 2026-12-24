import { fileURLToPath } from 'node:url'
import { mergeConfig, defineConfig, configDefaults } from 'vitest/config'
import viteConfig from './vite.config'

export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      environment: 'jsdom',
      exclude: [...configDefaults.exclude, 'e2e/**', 'tests/e2e/**', 'tests/bun/**'],
      root: fileURLToPath(new URL('./', import.meta.url)),
      coverage: {
        provider: 'v8',
        include: ['src/**/*.{ts,vue}', 'server/**/*.ts'],
        exclude: [
          'src/main.ts', // app bootstrap
          'src/types/**', // type-only
          'src/data/**',
          'src/**/__tests__/**',
          'server/index.ts', // Bun.serve bootstrap, needs bun runtime
          'server/db/**', // bun:sqlite, needs bun runtime
          'server/config.ts', // constants only
        ],
        reporter: ['text-summary', 'json-summary', 'html'],
      },
    },
  }),
)
