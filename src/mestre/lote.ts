import type { ItemElenco, TipoElenco } from '@/nucleo/tipos';
import { semAcento } from '@/ui';

export interface LinhaDoLote { nome: string; detalhe?: string; jogador?: string; repetida: boolean }

/** Uma linha por item: "Nome", "Nome, detalhe" ou, para personagem, "Nome, detalhe, quem joga". */
export function lerLote(texto: string, tipo: TipoElenco, existentes: ItemElenco[]): LinhaDoLote[] {
  const vistos = new Set(existentes.filter((e) => e.tipo === tipo).map((e) => semAcento(e.nome)));
  return texto.split(/\r?\n/).flatMap((bruta) => {
    // Marcadores de lista vêm junto quando se cola de um documento.
    const linha = bruta.replace(/^\s*(?:[-*•–]|\d+[.)])\s+/, '').trim();
    if (!linha) return [];
    const separador = [/\s*\|\s*/, /\t+/, /\s*;\s*/, /\s+[-–—]\s+/, /:\s+/, /,\s+/].find((s) => s.test(linha));
    const [nome = '', ...resto] = separador ? linha.split(separador).map((p) => p.trim()).filter(Boolean) : [linha];
    if (!nome) return [];
    const jogador = tipo === 'personagem' && resto.length > 1 ? resto.pop() : undefined;
    const chave = semAcento(nome);
    const repetida = vistos.has(chave);
    vistos.add(chave);
    return [{ nome: nome.slice(0, 80), detalhe: resto.join(', ').slice(0, 240) || undefined, jogador: jogador?.slice(0, 80), repetida }];
  });
}
