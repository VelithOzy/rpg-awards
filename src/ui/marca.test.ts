import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { marcar } from './marca';

const tem = (n: string) => document.documentElement.hasAttribute(`data-com-${n}`);

it('a marca só cai com quem a pediu por último, e soltar duas vezes não conta duas', () => {
  const a = marcar('ceu');
  const b = marcar('ceu');
  a();
  a();
  expect(tem('ceu')).toBe(true);
  b();
  expect(tem('ceu')).toBe(false);
  marcar('ceu')();
  expect(tem('ceu')).toBe(false);
});

// Um `:has()` na raiz refaz o estilo da página a cada nó que nasce, e a contagem cria um por segundo.
it('nenhuma folha de estilo volta a pôr :has() na raiz, fora da impressão', () => {
  const folhas = (d: string): string[] => readdirSync(d).flatMap((f) => {
    const c = join(d, f);
    return statSync(c).isDirectory() ? folhas(c) : c.endsWith('.css') ? [c] : [];
  });
  const culpadas = folhas(join(process.cwd(), 'src')).filter((c) => !c.endsWith('relatorio.css') && /(^|[\s,}])(:root|html|body)(\[[^\]]*\]|:not\([^)]*\))*:has\(/m.test(readFileSync(c, 'utf8')));
  expect(culpadas).toEqual([]);
});
