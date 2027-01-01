import tailwindcss from '@tailwindcss/vite';
import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';
import vue from '@vitejs/plugin-vue';

export default defineConfig(({ mode }) => {
  const { PORT = '3000' } = loadEnv(mode, fileURLToPath(new URL('../', import.meta.url)), 'PORT');
  return {
    plugins: [vue(), tailwindcss()],
    server: {
      host: '127.0.0.1',
      strictPort: true,
      proxy: { '/api': { target: 'http://127.0.0.1:' + PORT, ws: true } },
      fs: {
        deny: [
          '.env',
          '.env.*',
          '**/.env',
          '**/.env.*',
          '**/*.{crt,pem}',
          '**/.git/**',
          '**/.history/**',
          '**/backend/**',
        ],
      },
    },
    test: { environment: 'jsdom', setupFiles: './tests/support/setup.ts' },
  };
});
