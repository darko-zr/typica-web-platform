import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    env: { NODE_ENV: 'test', TZ_NEGOCIO: 'America/La_Paz', JOBS_ACTIVOS: 'false', WHATSAPP_PHONE: '59171234567', AI_SERVICE_URL: 'http://127.0.0.1:59999' },
    testTimeout: 30000,
    hookTimeout: 120000,
    fileParallelism: false,
  },
});
