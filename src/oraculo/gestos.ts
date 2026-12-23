/**
 * A mesa só conhece uma coisa: um punhado de indicações na mão. Aqui se decide o que isso quer dizer:
 * grupo inteiro na mão se junta ou se muda inteiro; o resto vai avulso.
 */
import type { Indicacao } from '@/nucleo/tipos';
import { acharGrupo, juntarGrupos, marcarVistas, moverGrupos, moverMembros, separar, soltar } from './mesa';
import { type Leitura, ranquear } from './modelo';

type Mapa = Map<string, Indicacao>;
const soTexto = (t = '') => (t.length > 80 ? `${t.slice(0, 77).trimEnd()}...` : t);

/** Grupos que estão inteiros na mão, e o que sobra fora deles. */
export function repartir(l: Leitura, ids: string[]) {
  const mao = new Set(ids);
  const inteiros = Object.values(l.arcanos).flatMap((a) => a.grupos).filter((g) => g.membros.every((m) => mao.has(m)));
  const cobertos = new Set(inteiros.flatMap((g) => g.membros));
  return { inteiros, avulsos: ids.filter((id) => !cobertos.has(id)) };
}
/** Mexeu com a própria mão: já viu o texto. */
const vistas = (l: Leitura, ids: string[], mapa: Mapa) => marcarVistas(l, ids.flatMap((id) => mapa.get(id) ?? []));

export function porEm(l: Leitura, ids: string[], grupoId: string, mapa: Mapa): Leitura {
  const { inteiros, avulsos } = repartir(l, ids);
  const nova = moverMembros(juntarGrupos(l, [grupoId, ...inteiros.map((g) => g.id).filter((id) => id !== grupoId)]), avulsos, grupoId);
  return nova === l ? l : vistas(nova, ids, mapa);
}

/** O maior grupo da mão recebe os outros e guarda o nome. Sem grupo inteiro na mão, nasce um. */
export function juntar(l: Leitura, ids: string[], arcanoId: string, mapa: Mapa): Leitura {
  const { inteiros } = repartir(l, ids);
  const alvo = ranquear(inteiros, mapa)[0]?.grupo;
  return alvo ? porEm(l, ids, alvo.id, mapa) : grupoNovo(l, ids, arcanoId, mapa);
}

export const grupoNovo = (l: Leitura, ids: string[], arcanoId: string, mapa: Mapa): Leitura => {
  const primeira = mapa.get(ids[0] ?? '');
  const nova = separar(l, ids, arcanoId, soTexto(primeira?.texto), { nota: ids.length > 1 ? 'Você montou este grupo.' : undefined });
  return nova === l ? l : vistas(nova, ids, mapa);
};

export function mudarDeCategoria(l: Leitura, ids: string[], arcanoId: string, mapa: Mapa): Leitura {
  const { inteiros, avulsos } = repartir(l, ids);
  const emGrupo = avulsos.filter((id) => Object.values(l.arcanos).some((a) => a.grupos.some((g) => g.membros.includes(id))));
  const soltas = avulsos.filter((id) => !emGrupo.includes(id));
  let nova = moverGrupos(l, inteiros.map((g) => g.id), arcanoId);
  if (emGrupo.length) nova = grupoNovo(nova, emGrupo, arcanoId, mapa);
  nova = soltar(nova, soltas, arcanoId);
  return nova === l ? l : vistas(nova, ids, mapa);
}

export const deixarAConferir = (l: Leitura, ids: string[], arcanoId: string, mapa: Mapa): Leitura => {
  const nova = soltar(l, ids, arcanoId);
  return nova === l ? l : vistas(nova, ids, mapa);
};

/** De que grupo e categoria é esta indicação. */
export function ondeEsta(l: Leitura, id: string) {
  for (const a of Object.values(l.arcanos)) {
    const g = a.grupos.find((x) => x.membros.includes(id));
    if (g) return acharGrupo(l, g.id);
  }
  return null;
}
