import { campanhasDe } from '@/nucleo/regras';
import type { ItemElenco, TipoElenco } from '@/nucleo/tipos';
import { semAcento } from '@/ui';

export interface LinhaDoLote { nome: string; detalhe?: string; jogador?: string; campanhaId?: string; repetida: boolean }

export interface PessoaDaMesa { nome: string; nobreza?: string }

/**
 * A mesa colada de um documento, uma pessoa por linha: "Caju, Visconde Caju da Casa Dois Uns".
 * Também lê a lista de edições antigas, "Caju (senha: ..., título: ...)": fica o título, e a senha
 * é descartada aqui mesmo, porque agora cada um entra pelo próprio link.
 */
export function lerMesa(texto: string): PessoaDaMesa[] {
  const vistos = new Set<string>();
  return texto.split(/\r?\n/).flatMap((bruta) => {
    const linha = bruta.replace(/^\s*(?:[-*•–]|\d+[.)])\s+/, '').trim();
    const antiga = /^([^(]+)\((.*?)\)?\s*$/.exec(linha);
    let nome: string, nobreza: string | undefined;
    if (antiga && /(?:senha|t[ií]tulo)\s*:/i.test(antiga[2]!)) {
      nome = antiga[1]!;
      nobreza = /t[ií]tulo\s*:\s*(.+?)(?:,\s*senha\s*:.*)?$/i.exec(antiga[2]!)?.[1];
    } else {
      const separador = SEPARADORES.find((s) => s.test(linha));
      const [primeiro = '', ...resto] = separador ? linha.split(separador) : [linha];
      nome = primeiro;
      nobreza = resto.join(', ');
    }
    nome = nome.trim().replace(/\s+/g, ' ').slice(0, 40);
    const chave = semAcento(nome);
    if (!nome || vistos.has(chave)) return [];
    vistos.add(chave);
    return [{ nome, nobreza: nobreza?.trim().slice(0, 80) || undefined }];
  });
}

const SEPARADORES = [/\s*\|\s*/, /\t+/, /\s*;\s*/, /\s+[-–—]\s+/, /:\s+/, /,\s+/];

const palavras = (t: string) => semAcento(t).split(/[^a-z0-9]+/).filter(Boolean);
/** A campanha pelo nome inteiro ou por um pedaço que só ela tem: "Valdorna" é "Os Últimos de Valdorna". */
export function acharCampanha(texto: string, elenco: ItemElenco[]): ItemElenco | undefined {
  const pedido = palavras(texto).join(' ');
  if (!pedido) return undefined;
  const nomes = campanhasDe(elenco).map((c) => ({ c, nome: palavras(c.nome).join(' ') }));
  const parte = nomes.filter((n) => ` ${n.nome} `.includes(` ${pedido} `));
  return (nomes.find((n) => n.nome === pedido) ?? (parte.length === 1 ? parte[0] : undefined))?.c;
}

/**
 * Uma linha por item: "Nome", "Nome, detalhe" ou, para personagem, "Nome, detalhe, quem joga".
 * Nome de campanha costuma ter vírgula, traço e dois-pontos ("O Trono Partido, Parte 2"): nela só a barra,
 * a tabulação e o ponto e vírgula separam. Quem é de uma campanha pode trazê-la no fim, entre parênteses.
 */
export function lerLote(texto: string, tipo: TipoElenco, existentes: ItemElenco[]): LinhaDoLote[] {
  const vistos = new Set(existentes.filter((e) => e.tipo === tipo).map((e) => semAcento(e.nome)));
  return texto.split(/\r?\n/).flatMap((bruta) => {
    // Marcadores de lista vêm junto quando se cola de um documento.
    let linha = bruta.replace(/^\s*(?:[-*•–]|\d+[.)])\s+/, '').trim();
    if (!linha) return [];
    const fim = tipo !== 'campanha' && tipo !== 'jogador' && /^(.*\S)\s*\(([^()]+)\)$/.exec(linha);
    const campanha = fim ? acharCampanha(fim[2]!, existentes) : undefined;
    if (fim && campanha) linha = fim[1]!;
    const separador = SEPARADORES.slice(0, tipo === 'campanha' ? 3 : undefined).find((s) => s.test(linha));
    const [nome = '', ...resto] = separador ? linha.split(separador).map((p) => p.trim()).filter(Boolean) : [linha];
    if (!nome) return [];
    const jogador = tipo === 'personagem' && resto.length > 1 ? resto.pop() : undefined;
    const chave = semAcento(nome);
    const repetida = vistos.has(chave);
    vistos.add(chave);
    return [{ nome: nome.slice(0, 80), detalhe: resto.join(', ').slice(0, 240) || undefined, jogador: jogador?.slice(0, 80), ...(campanha && { campanhaId: campanha.id }), repetida }];
  });
}
