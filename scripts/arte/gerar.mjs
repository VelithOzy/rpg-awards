/**
 * Gera toda a arte do baralho a partir das gravuras originais: `npm run arte`.
 *   npm run arte                 tudo
 *   npm run arte -- louco mago   só estes arcanos (o arquivo gerado continua completo)
 *   npm run arte -- dragao       só o dragão do mapa
 *   npm run arte -- dados        só src/dados/arte.gerado.ts (mudou alt, crédito ou foco)
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { garantirOriginal, paginaCommons } from './baixar.mjs';
import { ESTRELAS_NA_PRANCHA, gerarDragao, NO_MUNDO, paraOMundo } from './dragao.mjs';
import { GRAVURAS } from './lista.mjs';
import { lerTintas, rampa, recortar, tingir, tonalizar } from './tinta.mjs';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '../..');
const ORIGINAIS = join(RAIZ, '.cache/arte/originais');
const DESTINO = join(RAIZ, 'public/arte');
const GERADO = join(RAIZ, 'src/dados/arte.gerado.ts');
const LARGURAS = [240, 480, 840];
/** Teto em KB por largura. O WebP é reserva para navegador antigo, então pode pesar um pouco mais. */
const TETO = { avif: { 240: 22, 480: 65, 840: 170 }, webp: { 240: 32, 480: 105, 840: 330 } };

sharp.cache(false);

/** Maior qualidade que cabe no teto. */
async function comprimir(rgb, largura, altura, formato) {
  const raw = { width: largura, height: altura, channels: 3 };
  const opcoes = (q) => (formato === 'avif' ? { quality: q, effort: 4, chromaSubsampling: '4:2:0' } : { quality: q, effort: 6, smartSubsample: true });
  // Peso e qualidade andam quase em linha: poucos palpites bastam.
  const teto = TETO[formato][largura] * 1024;
  const [minimo, maximo] = formato === 'avif' ? [15, 62] : [12, 82];
  let q = formato === 'avif' ? 50 : 60, melhor = null, estourou = null;
  for (let vez = 0; vez < 7; vez++) {
    const saida = await sharp(rgb, { raw })[formato](opcoes(q)).toBuffer();
    if (saida.length <= teto) melhor = { saida, q, peso: saida.length };
    else estourou = { q, peso: saida.length };
    if (melhor && (melhor.q === maximo || melhor.peso > teto * 0.95)) break;
    if (!melhor && q === minimo) break;
    if (melhor && estourou) {
      if (estourou.q - melhor.q < 2) break;
      const t = Math.log((teto * 0.98) / melhor.peso) / Math.log(estourou.peso / melhor.peso);
      q = Math.max(melhor.q + 1, Math.min(estourou.q - 1, Math.round(melhor.q + (estourou.q - melhor.q) * t)));
    } else if (melhor) q = Math.min(maximo, Math.max(q + 2, Math.round(q * (teto / saida.length) ** 0.8)));
    else q = Math.max(minimo, Math.min(q - 2, Math.round(q * (teto / saida.length) ** 1.1)));
  }
  if (melhor) return melhor;
  if (formato === 'avif') throw new Error(`não coube em ${TETO[formato][largura]}KB`);
  return { saida: await sharp(rgb, { raw })[formato](opcoes(20)).toBuffer(), q: 20 };
}

async function gerarGravura(g, tintas) {
  const { cinza, larg } = await recortar(await garantirOriginal(ORIGINAIS, g.original ?? g.id, g), g);
  const cores = rampa(tintas), notas = [];
  for (const l of LARGURAS) {
    const { m, altura } = await tonalizar({ cinza, larg }, g.tom, l);
    const rgb = tingir(m, cores);
    for (const f of ['avif', 'webp']) {
      const { saida, q } = await comprimir(rgb, l, altura, f);
      await writeFile(join(DESTINO, `${g.id}-${l}.${f}`), saida);
      notas.push(`${f}${l} ${(saida.length / 1024).toFixed(0)}KB q${q}`);
    }
  }
  console.log(`${g.id.padEnd(12)} ${notas.join('  ')}`);
}

async function miniatura(g, tintas) {
  const { cinza, larg } = await recortar(await garantirOriginal(ORIGINAIS, g.original ?? g.id, g), g);
  const { m, altura } = await tonalizar({ cinza, larg }, g.tom, 120);
  const pequena = await sharp(tingir(m, rampa(tintas)), { raw: { width: 120, height: altura, channels: 3 } }).resize(14, 24, { fit: 'fill' }).webp({ quality: 45, effort: 6 }).toBuffer();
  return `data:image/webp;base64,${pequena.toString('base64')}`;
}

const pedidos = process.argv.slice(2);
const quer = (id) => !pedidos.length || pedidos.includes(id);
const tintas = await lerTintas(RAIZ);
await mkdir(DESTINO, { recursive: true });

if (quer('dragao')) {
  await gerarDragao({ originais: ORIGINAIS, destino: DESTINO });
  console.log('GRAVURA_DRAGAO', NO_MUNDO, '\nESTRELAS', JSON.stringify(ESTRELAS_NA_PRANCHA.map(([parte, x, y]) => paraOMundo(parte, [x, y]))));
}
for (const g of GRAVURAS) if (quer(g.id)) await gerarGravura(g, tintas[g.id]);

const linhas = [];
for (const g of GRAVURAS) {
  const mini = await miniatura(g, tintas[g.id]);
  if (mini.length > 400) throw new Error(`miniatura de ${g.id} com ${mini.length} bytes`);
  linhas.push(`  ${g.id}: ${JSON.stringify({ larguras: LARGURAS, mini, alt: g.alt, foco: { x: g.foco[0], y: g.foco[1] }, credito: { obra: g.obra, ano: g.ano, fonte: paginaCommons(g.arquivo) } })},`);
}
await writeFile(GERADO, `import type { Arte } from './arte';\n\n/** Gerado por scripts/arte/gerar.mjs. Não editar à mão. */\nexport const ARTE: Record<string, Arte> = {\n${linhas.join('\n')}\n};\n`);
console.log('pronto');
