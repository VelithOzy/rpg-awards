/**
 * O roteiro da noite: contas puras. O que fica guardado é só a escolha do mestre (ordem, pulos,
 * intervalos); a lista de cenas sai daqui e a posição vem do palco, que é o que os jogadores veem.
 */
import type { Cena } from '@/nucleo/tipos';

export const PARTES = ['arcano', 'indicados', 'suspense', 'revelacao'] as const;
export type Parte = (typeof PARTES)[number];

/** `depois` é o id do passo que o antecede. */
export interface Intervalo { id: string; depois: string; mensagem?: string }
export interface Roteiro { ordem: string[]; pulados: string[]; intervalos: Intervalo[] }
export const ROTEIRO_VAZIO: Roteiro = { ordem: [], pulados: [], intervalos: [] };

export interface PassoDaNoite { id: string; cena: Cena }
export const idDe = (arcanoId: string, parte: Parte) => `${arcanoId}:${parte}`;

/** A ordem guardada, sem quem saiu e com quem entrou no lugar em que a ordem padrão o poria. */
export function ordenar(guardada: string[], ativos: string[], padrao: readonly string[]): string[] {
  const r = guardada.filter((id, i) => ativos.includes(id) && guardada.indexOf(id) === i);
  for (const id of [...ativos].sort((a, b) => padrao.indexOf(a) - padrao.indexOf(b))) {
    if (r.includes(id)) continue;
    const antes = padrao.slice(0, Math.max(0, padrao.indexOf(id))).filter((x) => r.includes(x));
    // Depois do último vizinho anterior da ordem padrão.
    r.splice(antes.length ? Math.max(...antes.map((x) => r.indexOf(x))) + 1 : 0, 0, id);
  }
  return r;
}

/** `ordem` já ordenada. `fora` são os arcanos sem indicados: não há o que mostrar neles. */
export function montar(ordem: string[], r: Roteiro, fora: string[] = []): PassoDaNoite[] {
  const passos: PassoDaNoite[] = [];
  const por = (id: string, cena: Cena | null) => {
    if (cena) passos.push({ id, cena });
    // Um intervalo pendurado numa categoria pulada continua no lugar dela.
    for (const i of r.intervalos) if (i.depois === id) por(i.id, { tipo: 'intervalo', ...(i.mensagem && { mensagem: i.mensagem }) });
  };
  por('antessala', { tipo: 'antessala' });
  por('abertura', { tipo: 'abertura' });
  for (const id of ordem) {
    const some = r.pulados.includes(id) || fora.includes(id);
    for (const parte of PARTES) por(idDe(id, parte), some ? null : { tipo: parte, arcanoId: id });
  }
  por('final', { tipo: 'final' });
  return passos;
}

export function mesmaCena(a: Cena, b: Cena): boolean {
  if (a.tipo !== b.tipo) return false;
  if ('arcanoId' in a) return a.arcanoId === (b as typeof a).arcanoId;
  if (a.tipo === 'intervalo') return (a.mensagem ?? '') === ((b as typeof a).mensagem ?? '');
  return true;
}

/** Onde o palco está no roteiro. `palpite` desempata dois intervalos iguais. -1: cena fora do roteiro. */
export function posicaoDe(passos: PassoDaNoite[], cena: Cena | undefined, palpite?: string): number {
  if (!cena) return passos.findIndex((p) => p.id === 'antessala');
  const p = passos.findIndex((x) => x.id === palpite && mesmaCena(x.cena, cena));
  return p >= 0 ? p : passos.findIndex((x) => mesmaCena(x.cena, cena));
}

/** Se a cena atual saiu do roteiro (categoria pulada no meio), o próximo é o que vem depois do lugar dela. */
export function proximoDepois(passos: PassoDaNoite[], posicao: number, cena: Cena | undefined, ordem: string[]): PassoDaNoite | undefined {
  if (posicao >= 0) return passos[posicao + 1];
  if (cena && 'arcanoId' in cena) {
    const resto = ordem.slice(ordem.indexOf(cena.arcanoId) + 1);
    const achado = resto.map((id) => passos.find((p) => p.id === idDe(id, 'arcano'))).find(Boolean);
    if (achado) return achado;
  }
  return passos.at(-1);
}

export function mover(ordem: string[], id: string, passo: -1 | 1): string[] {
  const de = ordem.indexOf(id);
  const para = de + passo;
  if (de < 0 || para < 0 || para >= ordem.length) return ordem;
  const r = [...ordem];
  [r[de], r[para]] = [r[para]!, r[de]!];
  return r;
}
