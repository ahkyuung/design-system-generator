import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

export const WEB_TEST_RESOLVE = {
  alias: [
    { find: /^@\//, replacement: fileURLToPath(new URL('./src/', import.meta.url)) },
    { find: /^server-only$/, replacement: fileURLToPath(new URL('./src/test/serverOnly.ts', import.meta.url)) },
  ],
}

export default defineConfig({
  resolve: WEB_TEST_RESOLVE,
  test: {
    name: '@dsg/web',
    environment: 'node',
    include: ['src/**/*.test.ts'],
    exclude: ['src/**/*.integration.test.ts'],
    setupFiles: ['src/test/unitSetup.ts'],
  },
})
