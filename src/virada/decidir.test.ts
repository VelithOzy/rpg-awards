import { expect, it } from 'vitest';
import { FASES } from '@/nucleo/tipos';
import { naContagem, naTroca, perdeu, preludioDaVolta, type Situacao } from './decidir';
import { cantar, FALAS, tituloDe } from './falas';
import { CHEGADA, escreverRoteiro, marcasDe, PRELUDIO } from './roteiro';

const s = (p: Partial<Situacao> = {}): Situacao => ({ para: 'montagem', sala: 'ceu', visivel: true, escrevendo: false, porSelar: false, showComecou: false, ...p });

it('na contagem, o palco é de quem só está olhando', () => {
  for (const sala of ['ceu', 'caderno', 'arcano', 'salao'] as const) expect(naContagem(s({ sala }))).toBe('virada');
  for (const sala of ['mestre', 'portal', 'nenhuma'] as const) expect(naContagem(s({ sala }))).toBe('nada');
  expect(naContagem(s({ sala: 'arcano', escrevendo: true }))).toBe('discreta');
  expect(naContagem(s({ sala: 'arcano', para: 'apuracao', porSelar: true }))).toBe('discreta');
  expect(naContagem(s({ visivel: false }))).toBe('nada');
});

it('na sala da cerimônia só a aurora toca, e só antes de a cortina abrir', () => {
  const la = { sala: 'cerimonia', para: 'cerimonia' } as const;
  expect(naContagem(s(la))).toBe('virada');
  expect(naTroca(s(la))).toBe('virada');
  expect(naContagem(s({ ...la, showComecou: true }))).toBe('nada');
  expect(naTroca(s({ ...la, showComecou: true }))).toBe('nada');
  expect(naTroca(s({ sala: 'cerimonia', para: 'encerrado', showComecou: true }))).toBe('chamado');
});

it('na troca, ninguém perde o texto, o mestre segue trabalhando e a aba escondida espera', () => {
  expect(naTroca(s())).toBe('virada');
  expect(naTroca(s({ sala: 'caderno', escrevendo: true }))).toBe('texto');
  // O aviso do texto fica na tela até fechar: não precisa esperar a aba voltar.
  expect(naTroca(s({ sala: 'caderno', escrevendo: true, visivel: false }))).toBe('texto');
  expect(naTroca(s({ sala: 'mestre', visivel: false }))).toBe('nada');
  expect(naTroca(s({ sala: 'salao', para: 'encerrado' }))).toBe('nada');
  expect(naTroca(s({ sala: 'salao', para: 'vespera' }))).toBe('virada');
  expect(naTroca(s({ visivel: false }))).toBe('esperar');
});

it('quem volta em menos de dez minutos vê a virada inteira', () => {
  expect(preludioDaVolta(9 * 60_000)).toBe(PRELUDIO);
  expect(preludioDaVolta(11 * 60_000)).toBe(CHEGADA);
  expect(perdeu(-3, 9.5)).toBe(true);
  expect(perdeu(9.6, 9.5)).toBe(false);
});

it('cada título tem uma sílaba por nota do motivo e termina de entrar antes do texto', () => {
  FASES.forEach((para, i) => {
    const r = escreverRoteiro(FASES[Math.max(0, i - 1)]!, para);
    const notas = marcasDe(r, 'motivo').map((m) => m.em);
    expect(FALAS[para].canto.split('|')).toHaveLength(notas.length);
    const letras = cantar(FALAS[para].canto, notas).flat();
    expect(letras.map((l) => l.letra).join('')).toBe(tituloDe(para).replaceAll(' ', ''));
    expect(letras[0]!.em).toBeCloseTo(r.titulo, 5);
    expect(letras.map((l) => l.em)).toEqual(letras.map((l) => l.em).sort((a, b) => a - b));
    expect(letras.at(-1)!.em).toBeLessThan(r.texto);
  });
});
