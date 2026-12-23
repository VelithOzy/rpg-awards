/**
 * Folha de contato rápida, sem gerar os arquivos do site: para acertar recorte e tom.
 *   node scripts/arte/folha.mjs saida.jpg [largura] [ids...]
 * As linhas finas marcam onde a moldura cobre (22% do topo, 32% da base) e o ponto é o foco.
 */
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { garantirOriginal } from './baixar.mjs';
import { GRAVURAS } from './lista.mjs';
import { lerTintas, rampa, recortar, tingir, tonalizar } from './tinta.mjs';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '../..');
const [saida = 'folha.jpg', largura = '280', ...ids] = process.argv.slice(2);
const L = Number(largura), A = Math.round((L * 12) / 7), tintas = await lerTintas(RAIZ);
const lista = GRAVURAS.filter((g) => !ids.length || ids.includes(g.id));
const colunas = Math.min(lista.length, Math.max(1, Math.floor(1960 / L))), partes = [];
for (const [i, g] of lista.entries()) {
  const arquivo = await garantirOriginal(join(RAIZ, '.cache/arte/originais'), g.original ?? g.id, g);
  const { m } = await tonalizar(await recortar(arquivo, g), g.tom, L);
  const left = (i % colunas) * (L + 6), top = Math.floor(i / colunas) * (A + 6);
  const guia = `<svg width="${L}" height="${A}"><path d="M0 ${A * 0.22}H${L}M0 ${A * 0.68}H${L}" stroke="#0f8" stroke-width=".8"/><circle cx="${g.foco[0] * L}" cy="${g.foco[1] * A}" r="3" fill="#0f8"/></svg>`;
  partes.push({ input: tingir(m, rampa(tintas[g.id])), raw: { width: L, height: A, channels: 3 }, left, top }, { input: Buffer.from(guia), left, top });
}
await sharp({ create: { width: colunas * (L + 6), height: Math.ceil(lista.length / colunas) * (A + 6), channels: 3, background: '#0a1547' } }).composite(partes).jpeg({ quality: 88 }).toFile(saida);
