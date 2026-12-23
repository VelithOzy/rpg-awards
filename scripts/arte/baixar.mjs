import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { extname, join } from 'node:path';

const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const codificar = (nome) => encodeURIComponent(nome.replaceAll(' ', '_')).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);

/** Página do arquivo no Commons, para o crédito. */
export const paginaCommons = (arquivo) => `https://commons.wikimedia.org/wiki/File:${codificar(arquivo)}`;

/**
 * O Commons pede que programas usem miniaturas em larguras padrão
 * (1280, 1920, 3840) em vez do original, e responde 429 a quem insiste.
 */
export function enderecoCommons(arquivo, largura) {
  const h = createHash('md5').update(arquivo.replaceAll(' ', '_')).digest('hex');
  const n = codificar(arquivo);
  const raiz = 'https://upload.wikimedia.org/wikipedia/commons';
  const pasta = `${h[0]}/${h.slice(0, 2)}/${n}`;
  return largura ? `${raiz}/thumb/${pasta}/${largura}px-${n}` : `${raiz}/${pasta}`;
}

/** Baixa uma vez e guarda em `pasta`. Devolve o caminho local. */
export async function garantirOriginal(pasta, id, { arquivo, largura }) {
  const local = join(pasta, `${id}${extname(arquivo).toLowerCase()}`);
  if (existsSync(local)) return local;
  await mkdir(pasta, { recursive: true });
  const url = enderecoCommons(arquivo, largura);
  for (let vez = 1; vez <= 6; vez++) {
    const r = await fetch(url, { headers: { 'User-Agent': 'rpg-awards-art/1.0' } }).catch((e) => ({ ok: false, status: e.message }));
    if (r.ok) {
      await writeFile(local, Buffer.from(await r.arrayBuffer()));
      console.log(`baixado: ${id}`);
      await espera(1500);
      return local;
    }
    const pausa = Math.min(Number(r.headers?.get('retry-after')) || vez * 5, 120);
    console.log(`${id}: resposta ${r.status}, nova tentativa em ${pausa}s`);
    await espera(pausa * 1000);
  }
  throw new Error(`Não consegui baixar ${id}: ${url}`);
}
