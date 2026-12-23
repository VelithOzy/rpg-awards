/** Gestos do mestre sobre a leitura. Puros: cada um devolve uma leitura nova e nunca perde uma indicação. */
import type { GrupoOraculo, Indicacao, LeituraArcano } from '@/nucleo/tipos';
import { versaoDe } from './conferir';
import { type Leitura, novoGrupoId } from './modelo';

type Arcanos = Record<string, LeituraArcano>;
const vazio = (arcanoId: string): LeituraArcano => ({ arcanoId, grupos: [], aConferir: [] });

/** Tira membros de onde estiverem; grupo que esvazia some. */
function tirar(arcanos: Arcanos, ids: Set<string>): Arcanos {
  return Object.fromEntries(
    Object.entries(arcanos).map(([k, a]) => [
      k,
      {
        ...a,
        grupos: a.grupos.map((g) => (g.membros.some((m) => ids.has(m)) ? { ...g, membros: g.membros.filter((m) => !ids.has(m)) } : g)).filter((g) => g.membros.length),
        aConferir: a.aConferir.filter((m) => !ids.has(m)),
      },
    ]),
  );
}
const existentes = (l: Leitura, ids: string[]) => {
  const todos = new Set(Object.values(l.arcanos).flatMap((a) => [...a.grupos.flatMap((g) => g.membros), ...a.aConferir]));
  return [...new Set(ids)].filter((id) => todos.has(id));
};
export const acharGrupo = (l: Leitura, grupoId: string) => {
  for (const a of Object.values(l.arcanos)) {
    const grupo = a.grupos.find((g) => g.id === grupoId);
    if (grupo) return { grupo, arcanoId: a.arcanoId };
  }
  return null;
};
const trocarGrupo = (l: Leitura, grupoId: string, f: (g: GrupoOraculo) => GrupoOraculo): Leitura => ({
  ...l,
  arcanos: Object.fromEntries(Object.entries(l.arcanos).map(([k, a]) => [k, { ...a, grupos: a.grupos.map((g) => (g.id === grupoId ? f(g) : g)) }])),
});

/** Tudo vai para o primeiro, que guarda nome e lugar. */
export function juntarGrupos(l: Leitura, ids: string[]): Leitura {
  const achados = [...new Set(ids)].flatMap((id) => acharGrupo(l, id) ?? []);
  const [alvo, ...resto] = achados;
  if (!alvo || !resto.length) return l;
  const membros = resto.flatMap((r) => r.grupo.membros);
  const sem = { ...l, arcanos: tirar(l.arcanos, new Set(membros)) };
  const nova = trocarGrupo(sem, alvo.grupo.id, (g) => ({
    ...g, membros: [...g.membros, ...membros], detalhe: g.detalhe ?? resto.find((r) => r.grupo.detalhe)?.grupo.detalhe, confianca: 'alta',
    nota: `Você juntou ${resto.map((r) => `"${r.grupo.nome}"`).join(', ')}.`,
  }));
  // Quem já virou indicado não vira de novo por ter mudado de grupo.
  const herdado = alvo.grupo.id in (l.promovidos ?? {}) ? undefined : resto.map((r) => l.promovidos?.[r.grupo.id]).find(Boolean);
  return herdado ? { ...nova, promovidos: { ...nova.promovidos, [alvo.grupo.id]: herdado } } : nova;
}

export function moverMembros(l: Leitura, ids: string[], grupoId: string): Leitura {
  const alvo = acharGrupo(l, grupoId);
  const mover = existentes(l, ids).filter((id) => !alvo?.grupo.membros.includes(id));
  if (!alvo || !mover.length) return l;
  return trocarGrupo({ ...l, arcanos: tirar(l.arcanos, new Set(mover)) }, grupoId, (g) => ({ ...g, membros: [...g.membros, ...mover] }));
}

/** Grupo novo com estes membros. Serve para separar e para criar a partir de "a conferir". */
export function separar(l: Leitura, ids: string[], arcanoId: string, nome: string, extra: Partial<GrupoOraculo> = {}): Leitura {
  const membros = existentes(l, ids);
  if (!membros.length) return l;
  const arcanos = tirar(l.arcanos, new Set(membros));
  const a = arcanos[arcanoId] ?? vazio(arcanoId);
  const novo: GrupoOraculo = { confianca: 'alta', ...extra, id: novoGrupoId(), nome: nome.trim().slice(0, 80) || 'Sem nome', membros };
  return { ...l, arcanos: { ...arcanos, [arcanoId]: { ...a, grupos: [...a.grupos, novo] } } };
}

export function moverGrupos(l: Leitura, ids: string[], arcanoId: string): Leitura {
  const mover = ids.flatMap((id) => acharGrupo(l, id) ?? []).filter((x) => x.arcanoId !== arcanoId).map((x) => x.grupo);
  if (!mover.length) return l;
  const arcanos = tirar(l.arcanos, new Set(mover.flatMap((g) => g.membros)));
  const a = arcanos[arcanoId] ?? vazio(arcanoId);
  // Já promovido no outro arcano: lá continua; aqui é candidato de novo.
  const promovidos = Object.fromEntries(Object.entries(l.promovidos ?? {}).filter(([g]) => !mover.some((m) => m.id === g)));
  return { ...l, promovidos, arcanos: { ...arcanos, [arcanoId]: { ...a, grupos: [...a.grupos, ...mover] } } };
}

export const editarGrupo = (l: Leitura, grupoId: string, parte: Partial<Pick<GrupoOraculo, 'nome' | 'detalhe' | 'origem' | 'nota'>>) =>
  trocarGrupo(l, grupoId, (g) => {
    const nova = { ...g, ...parte };
    if (!nova.nome.trim()) nova.nome = g.nome;
    for (const k of ['detalhe', 'origem', 'nota'] as const) if (!nova[k]) delete nova[k];
    return nova;
  });

/** Deixa de lado: volta para "a conferir". */
export function soltar(l: Leitura, ids: string[], arcanoId: string): Leitura {
  const membros = existentes(l, ids);
  if (!membros.length) return l;
  const arcanos = tirar(l.arcanos, new Set(membros));
  const a = arcanos[arcanoId] ?? vazio(arcanoId);
  return { ...l, arcanos: { ...arcanos, [arcanoId]: { ...a, aConferir: [...a.aConferir, ...membros] } } };
}

/** O mestre viu o texto novo e concorda com o lugar. */
export const marcarVistas = (l: Leitura, indicacoes: Pick<Indicacao, 'id' | 'em' | 'editadaEm'>[]): Leitura => ({
  ...l, vistas: { ...l.vistas, ...Object.fromEntries(indicacoes.map((i) => [i.id, versaoDe(i)])) },
});
export const marcarPromovido = (l: Leitura, grupoId: string, indicadoId: string): Leitura => ({
  ...l, promovidos: { ...l.promovidos, [grupoId]: indicadoId },
});

/**
 * Troca só estas categorias pelas de outra leitura, para "refazer". `outra` deve ter lido apenas o que
 * nasceu e ainda está na categoria: o que o mestre trouxe de fora fica como sobra, no fim.
 */
export function trocarArcanos(l: Leitura, outra: Leitura, ids: string[]): Leitura {
  const novos = new Set(ids.flatMap((id) => (outra.arcanos[id] ? [...outra.arcanos[id].grupos.flatMap((g) => g.membros), ...outra.arcanos[id].aConferir] : [])));
  const arcanos = tirar(l.arcanos, novos);
  for (const id of ids) {
    const sobra = arcanos[id] ?? vazio(id);
    const refeito = outra.arcanos[id] ?? vazio(id);
    arcanos[id] = { arcanoId: id, grupos: [...refeito.grupos, ...sobra.grupos], aConferir: [...refeito.aConferir, ...sobra.aConferir] };
  }
  return { ...l, arcanos, vistas: { ...l.vistas, ...outra.vistas } };
}
