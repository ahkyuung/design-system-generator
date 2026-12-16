import { defineConfig } from '@playwright/test'

import { readE2eEnv } from './e2e/_support/env'

const env = readE2eEnv()
const BASE_URL = env.siteUrl
const PORT = new URL(BASE_URL).port

const BUILD_COMMAND = process.env.E2E_SKIP_BUILD === '1' ? '' : 'yarn workspace @dsg/web build && '

export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.spec.ts',
  outputDir: './test-results',
  fullyParallel: true,
  forbidOnly: true,
  retries: 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : [['list']],
  globalSetup: './e2e/_support/globalSetup.ts',
  use: {
    baseURL: BASE_URL,
    locale: 'ko-KR',
    reducedMotion: 'reduce',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'off',
  },
  projects: [
    {
      name: 'desktop',
      use: { browserName: 'chromium', viewport: { width: 1280, height: 800 } },
    },
    {
      name: 'mobile',
      grep: /@mobile/,
      use: { browserName: 'chromium', viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true },
    },
  ],
  webServer: {
    command: `${BUILD_COMMAND}yarn workspace @dsg/web start --port ${PORT}`,
    url: BASE_URL,
    reuseExistingServer: false,
    timeout: 240_000,
    stdout: 'ignore',
    stderr: 'pipe',
    gracefulShutdown: { signal: 'SIGTERM', timeout: 5_000 },
    env: {
      DATABASE_URL: env.databaseUrl,
      ALLOWED_ORIGINS: env.allowedOrigins,
      NEXT_PUBLIC_SITE_URL: env.siteUrl,
      NEXT_TELEMETRY_DISABLED: '1',
    },
  },
})
