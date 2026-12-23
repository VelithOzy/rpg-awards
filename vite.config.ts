import { fileURLToPath, URL } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Relativo: funciona em usuario.github.io/rpg-awards/ e em domínio próprio.
  base: './',
  // Cada servidor simultâneo do mesmo projeto precisa do próprio cache: VITE_CACHE=... npx vite --port N
  cacheDir: process.env.VITE_CACHE ?? 'node_modules/.vite',
  plugins: [react()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  build: { target: 'es2022', assetsInlineLimit: 2048 },
  test: { environment: 'jsdom', include: ['src/**/*.test.{ts,tsx}', 'tests/unidade/**/*.test.ts'] },
});
