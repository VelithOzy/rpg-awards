import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vitest/config';

/** Precisa dos emuladores no ar: rode por `npm run test:rules`. */
export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  test: {
    environment: 'node',
    include: ['tests/regras/**/*.test.ts'],
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 30_000,
    // Cada recusa testada gera um aviso do SDK; só interessa quando algo falha.
    silent: 'passed-only',
    env: {
      VITE_FIREBASE_API_KEY: 'chave-de-mentira',
      VITE_FIREBASE_AUTH_DOMAIN: 'demo-rpg-awards.firebaseapp.com',
      VITE_FIREBASE_DATABASE_URL: 'https://demo-rpg-awards-default-rtdb.firebaseio.com',
      VITE_FIREBASE_PROJECT_ID: 'demo-rpg-awards',
      VITE_FIREBASE_APP_ID: '1:1:web:1',
      VITE_FIREBASE_EMULADOR: '1',
    },
  },
});
