import { defineConfig } from 'vitest/config'

import { WEB_TEST_RESOLVE } from './vitest.config.ts'

export default defineConfig({
  resolve: WEB_TEST_RESOLVE,
  test: {
    name: '@dsg/web:integration',
    environment: 'node',
    include: ['src/**/*.integration.test.ts'],
    globalSetup: ['src/test/integration/globalSetup.ts'],
    setupFiles: ['src/test/integration/setup.ts'],
    // 테스트 파일들이 DB 하나를 함께 씀
    fileParallelism: false,
  },
})
