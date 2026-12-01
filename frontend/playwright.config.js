import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  use: {
    baseURL: 'http://localhost:4173',
    channel: process.env.TP_BROWSER_CHANNEL || undefined,
    viewport: { width: 1280, height: 800 },
  },
  webServer: {
    command: 'npm run dev -- --host localhost --port 4173 --strictPort',
    url: 'http://localhost:4173',
    env: {
      VITE_SUPABASE_URL: 'https://transport-test.supabase.co',
      VITE_SUPABASE_PUBLISHABLE_KEY: 'test-publishable-key',
      VITE_API_URL: '',
    },
  },
});
