import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: 'tests/e2e',
  use: { baseURL: 'http://127.0.0.1:3100' },
  webServer: {
    // Banco separado e zerado a cada execução, para não tocar nos dados reais da família.
    command: 'rm -f data/e2e.sqlite* && nuxt dev --host 127.0.0.1 --port 3100',
    url: 'http://127.0.0.1:3100',
    env: { CONTA_AQUI_DB: 'data/e2e.sqlite' },
    reuseExistingServer: false,
    timeout: 120_000,
  },
})
