import { fileURLToPath, URL } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Relativo: funciona em usuario.github.io/rpg-awards/ e em domínio próprio.
  base: './',
  plugins: [react()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  build: { target: 'es2022', assetsInlineLimit: 2048 },
  test: { environment: 'jsdom', include: ['src/**/*.test.{ts,tsx}', 'tests/unidade/**/*.test.ts'] },
});
