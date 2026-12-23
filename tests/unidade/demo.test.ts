import { describe, expect, it } from 'vitest';
import { ARCANO_POR_ID, ARCANOS } from '@/dados/arcanos';
import { ARTE } from '@/dados/arte.gerado';
import { ESTRELAS } from '@/dados/constelacao';
import { EU_DEMO, JOGADORES_DEMO, semearDemo, uidDemo } from '@/dados/demo';
import { LIMITES, normalizarCodigo } from '@/nucleo/api';
import { gravarEm } from '@/nucleo/armazem/demo';
import { apurar, emLista } from '@/nucleo/dados';
import { espelhar } from '@/nucleo/regras';

/* eslint-disable @typescript-eslint/no-explicit-any */
const arvore = semearDemo() as any;
const ed = arvore.edicoes['2027'];

const VALEM = ARCANOS.filter((a) => a.ativo);

function semVetores(no: unknown, caminho = ''): void {
  if (Array.isArray(no) || no === undefined || no === null) throw new Error(`Valor proibido em ${caminho}`);
  if (typeof no === 'object') for (const [k, v] of Object.entries(no)) {
    expect(k, caminho).not.toMatch(/[.#$[\]/]/);
    semVetores(v, `${caminho}/${k}`);
  }
}

describe('categorias', () => {
  it('são 22, com 1 carta de reserva, em ordem da mais boba à mais séria', () => {
    expect(ARCANOS).toHaveLength(23);
    expect(VALEM).toHaveLength(22);
    expect(ESTRELAS).toHaveLength(ARCANOS.length);
    expect(Object.keys(ARTE).sort()).toEqual(ARCANOS.map((a) => a.id).sort());
    expect(ARCANOS.map((a) => a.lugar)).toEqual(ARCANOS.map((_, i) => i));
    expect(VALEM.slice(-4).map((a) => a.titulo)).toEqual(['Melhor vilão', 'Melhor personagem jogável', 'Melhor Grupo', 'Melhor campanha']);
    expect(new Set(ARCANOS.map((a) => a.titulo)).size).toBe(23);
  });
});

describe('semente da demonstração', () => {
  it('é uma árvore que o Realtime Database aceita', () => {
    semVetores(arvore);
    expect(gravarEm({}, '', arvore)).toBeTruthy();
  });

  it('tem o tamanho combinado', () => {
    const tipos = Object.values<any>(ed.elenco).map((e) => e.tipo);
    const conta = (t: string) => tipos.filter((x) => x === t).length;
    expect([conta('jogador'), conta('campanha'), conta('grupo'), conta('personagem'), conta('npc')]).toEqual([7, 4, 4, 12, 8]);
    const textos = Object.values<any>(ed.indicacoes).flatMap((a) => Object.values<any>(a).flatMap((m) => Object.values(m)));
    expect(Object.keys(ed.indicacoes)).toHaveLength(6);
    expect(textos.length).toBeGreaterThan(125);
  });

  it('toda categoria tem 4 ou 5 indicados, dentro dos limites', () => {
    expect(Object.keys(ed.indicados).sort()).toEqual(VALEM.map((a) => a.id).sort());
    for (const m of Object.values<any>(ed.indicados)) {
      expect([4, 5]).toContain(Object.keys(m).length);
      for (const i of Object.values<any>(m)) {
        expect(i.nome.length).toBeLessThanOrEqual(LIMITES.nome);
        expect(i.detalhe.length).toBeLessThanOrEqual(LIMITES.detalhe);
      }
    }
  });

  it('todo indicado vem de uma campanha, e campanhas e grupos já concorrem sem indicação', () => {
    const elenco = emLista<any>(ed.elenco);
    const nomes = elenco.filter((e) => e.tipo === 'campanha').map((e) => e.nome);
    for (const [arcano, m] of Object.entries<any>(ed.indicados)) if (arcano !== 'mundo') for (const i of Object.values<any>(m)) expect(nomes, i.nome).toContain(i.origem);
    for (const id of ['mundo', 'copas']) {
      expect(espelhar(ARCANO_POR_ID[id]!, elenco, emLista<any>(ed.indicados[id]))).toEqual([]);
      expect(Object.values<any>(ed.indicacoes).some((a) => a[id])).toBe(false);
    }
  });

  it('as indicações se espalham pelo período e citam elenco que existe', () => {
    const dias = new Set<string>();
    for (const porArcano of Object.values<any>(ed.indicacoes))
      for (const [arcano, m] of Object.entries<any>(porArcano)) {
        expect(ARCANO_POR_ID[arcano]?.ativo, arcano).toBe(true);
        for (const ind of Object.values<any>(m)) {
          expect(ed.elenco[ind.campanhaId]?.tipo, ind.texto).toBe('campanha');
          expect(ind.em).toBeLessThan(ed.config.agenda.indicacoesFecham);
          dias.add(new Date(ind.em).toDateString());
          for (const e of Object.keys(ind.elencoIds ?? {})) expect(ed.elenco[e], e).toBeDefined();
        }
      }
    expect(dias.size).toBeGreaterThan(8);
    expect(ed.config.maxIndicacoes).toBe(0);
  });

  it('os votos têm um empate só, e uma categoria sem votos', () => {
    const empates: string[] = [];
    const vazias: string[] = [];
    const viradas: string[] = [];
    for (const { id } of VALEM) {
      const indicados = Object.keys(ed.indicados[id]).map((i) => ({ id: i }));
      const r = apurar(id, indicados, ed.votos);
      const dados = Object.values<any>(ed.votos).filter((v) => v[id]).length;
      expect(r.total, `voto em indicado que não existe: ${id}`).toBe(dados);
      if (r.lideres.length > 1) empates.push(id);
      if (!r.total) vazias.push(id);
      const maisPrimeiras = Math.max(...Object.values(r.primeiras));
      if (r.lideres.length && r.lideres.every((l) => r.primeiras[l]! < maisPrimeiras)) viradas.push(id);
    }
    for (const v of Object.values<any>(ed.votos).flatMap((v) => Object.values<any>(v))) expect(v.primeira).not.toBe(v.segunda);
    expect(empates).toEqual(['lua']);
    expect(vazias).toEqual(['sacerdotisa']);
    expect(viradas, 'as segundas escolhas viram o resultado').toEqual(['imperatriz', 'temperanca', 'roda', 'enamorados']);
    expect(Object.keys(ed.votos[EU_DEMO])).toHaveLength(8);
  });

  it('cada jogador tem convite e sessão que apontam para ele', () => {
    for (const j of JOGADORES_DEMO) {
      expect(normalizarCodigo(j.codigo)).toBe(j.codigo);
      expect(ed.convites[j.codigo]).toEqual({ jogadorId: j.jogadorId });
      expect(ed.sessoes[uidDemo(j.jogadorId)]).toMatchObject({ jogadorId: j.jogadorId, codigo: j.codigo });
      expect(ed.jogadores[j.jogadorId].nome).toBe(j.nome);
    }
  });
});
