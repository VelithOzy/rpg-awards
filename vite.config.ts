import { fileURLToPath, URL } from 'node:url';
import react from '@vitejs/plugin-react';
import type { HtmlTagDescriptor, Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

/**
 * O banco e o céu chegam por `import()`, e o navegador só os descobriria depois de rodar o resto.
 * Pedidos já no HTML, em prioridade baixa, baixam enquanto a porta se monta: uma volta de rede a menos para cada um.
 */
function adiantar(): Plugin {
  let base = './';
  let banco = '';
  return {
    name: 'adiantar',
    apply: 'build',
    configResolved(c) {
      base = c.base;
      banco = c.env.VITE_FIREBASE_DATABASE_URL ? '/src/nucleo/armazem/firebase.ts' : '/src/nucleo/armazem/demo.ts';
    },
    transformIndexHtml: {
      order: 'post',
      handler(html, { bundle }) {
        const pedacos = Object.values(bundle ?? {}).filter((p) => p.type === 'chunk');
        const nomes = new Set<string>();
        for (const fim of [banco, '/src/ceu/palco.ts']) {
          const p = pedacos.find((c) => c.moduleIds.some((id) => id.replaceAll('\\', '/').endsWith(fim)));
          if (!p) throw new Error(`adiantar: ${fim} não está em pedaço nenhum.`);
          for (const nome of [p.fileName, ...p.imports]) if (!html.includes(nome)) nomes.add(nome);
        }
        return [...nomes].map((nome): HtmlTagDescriptor => ({ tag: 'link', injectTo: 'head', attrs: { rel: 'modulepreload', crossorigin: true, fetchpriority: 'low', href: base + nome } }));
      },
    },
  };
}

export default defineConfig({
  // Relativo: funciona em usuario.github.io/rpg-awards/ e em domínio próprio.
  base: './',
  // Cada servidor simultâneo do mesmo projeto precisa do próprio cache: VITE_CACHE=... npx vite --port N
  cacheDir: process.env.VITE_CACHE ?? 'node_modules/.vite',
  plugins: [react(), adiantar()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  build: {
    target: 'es2022',
    assetsInlineLimit: 2048,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            // Muda uma vez por ano: numa publicação nova, quem já visitou não baixa isto de novo.
            { name: 'react', tags: ['$initial'], test: /[\\/]node_modules[\\/](react|react-dom|scheduler)[\\/]|^\0rolldown[\\/]runtime/, priority: 2 },
            { name: 'porta', tags: ['$initial'], priority: 1 },
            // O banco de mentira e a semente dele andam sempre juntos.
            { name: 'demo', test: /[\\/]src[\\/](nucleo[\\/]armazem|dados)[\\/]demo\.ts/ },
            // O céu, a sala da estrela e o caderno chegam juntos, no sossego da porta: um pedido no lugar de vinte.
            { name: 'salas', test: /[\\/]src[\\/](salas[\\/](abobada|arcano|caderno|indicacao)|sorte)[\\/]/ },
          ],
        },
      },
    },
  },
  test: { environment: 'jsdom', include: ['src/**/*.test.{ts,tsx}', 'tests/unidade/**/*.test.ts'] },
});
