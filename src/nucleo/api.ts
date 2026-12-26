/** Tudo que o site grava passa por aqui. As telas não montam caminhos. */
import { agendaPara } from './agenda';
import { armazem } from './armazem';
import { C } from './caminhos';
import { idLeve, lembrarMidia } from './midias';
import { idDaCena } from './nome';
import type {
  Agenda,
  Cena,
  Config,
  Fase,
  Indicacao,
  Indicado,
  ItemElenco,
  Jogador,
  LeituraOraculo,
  NovaIndicacao,
  Palco,
  Revelado,
  SobrescritaArcano,
  TipoReacao,
  Voto,
} from './tipos';

export const LIMITES = { texto: 280, quem: 120, motivo: 500, nome: 80, detalhe: 240, nobreza: 80, midiaBytes: 140_000 } as const;

/** Tira campos vazios e corta no limite; o banco recusa o que passar disso. */
function limpar<T extends object>(obj: T, limites: Partial<Record<keyof T, number>> = {}): T {
  const saida = {} as Record<string, unknown>;
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined || v === null) continue;
    if (typeof v === 'string') {
      const t = v.trim().slice(0, limites[k as keyof T] ?? 500);
      if (t) saida[k] = t;
    } else saida[k] = v;
  }
  return saida as T;
}

const semMidias = (ids: string[]) => Object.fromEntries(ids.flatMap((id) => [[C.midia(id), null], [C.midia(idLeve(id)), null]]));

function limparIndicacao(nova: NovaIndicacao): NovaIndicacao {
  const { texto, quem, campanhaId, motivo, elencoIds } = nova;
  const dados = limpar(
    { texto, quem, campanhaId, motivo, elencoIds },
    { texto: LIMITES.texto, quem: LIMITES.quem, motivo: LIMITES.motivo },
  );
  if (!dados.texto) throw new Error('Escreva a indicação antes de enviar.');
  return dados;
}

/**
 * Põe na lista da categoria quem a indicação cita. Vai depois dela e à parte: regra antiga ou queda de rede
 * não podem derrubar a indicação. O que faltar, a mesa do mestre completa (`useEspelhoDosCitados`).
 */
function citar(arcanoId: string, { elencoIds }: NovaIndicacao) {
  for (const id of Object.keys(elencoIds ?? {})) armazem().gravar({ [C.citado(arcanoId, id)]: true }).catch((e: unknown) => console.warn('Nome fora da lista da categoria:', e));
}

const semId = <T extends { id: string }>({ id: _id, ...resto }: T) => resto;

/** Sem 0/O, 1/I/L: o código pode ser ditado. 10 símbolos de 31 dá 49 bits. */
const ALFABETO = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export function gerarCodigo(tamanho = 10): string {
  const saida: string[] = [];
  while (saida.length < tamanho) {
    for (const b of crypto.getRandomValues(new Uint8Array(tamanho * 2))) {
      // Descarta a sobra para não enviesar o sorteio.
      if (b < ALFABETO.length * 8 && saida.length < tamanho) saida.push(ALFABETO[b % ALFABETO.length]!);
    }
  }
  return saida.join('');
}
export const normalizarCodigo = (c: string) => c.toUpperCase().replace(/[^A-Z0-9]/g, '');

export class ErroDeConvite extends Error {}

export const api = {
  // ---------- jogador ----------
  async entrarComConvite(codigoBruto: string): Promise<string> {
    const codigo = normalizarCodigo(codigoBruto);
    if (codigo.length < 6) throw new ErroDeConvite('Esse código está incompleto. Confira o convite.');
    const quem = await armazem().entrarAnonimo();
    const convite = await armazem().ler<{ jogadorId: string }>(C.convite(codigo));
    if (!convite) throw new ErroDeConvite('Não achei esse convite. Confira o código ou peça um novo ao mestre.');
    await armazem().gravar({
      [C.sessao(quem.uid)]: { jogadorId: convite.jogadorId, codigo, em: armazem().carimbo() },
    });
    return convite.jogadorId;
  },
  trocarSigilo: (jogadorId: string, sigilo: number) =>
    armazem().gravar({ [`${C.jogador(jogadorId)}/sigilo`]: sigilo }),

  /**
   * Nomes novos entram no Elenco para o mesmo nome não nascer duas vezes, sem dizer de quem vieram. Devolve os que ficaram:
   * se o banco recusar (regras antigas), a indicação segue só com o texto.
   */
  async nomear<T extends { novo: boolean; item: ItemElenco }>(nomes: T[]): Promise<T[]> {
    const prontos = await Promise.all(nomes.map(async (n) => {
      if (!n.novo) return n;
      const caminho = C.itemElenco(n.item.id);
      try {
        await armazem().gravar({ [caminho]: limpar(semId(n.item), { nome: LIMITES.nome }) });
        return n;
      } catch (erro) {
        const { codigo } = erro as { codigo?: string };
        if (codigo === 'sem-conexao') throw erro;
        // Está na fila do SDK, e a indicação vai logo atrás dele.
        if (codigo === 'conexao-caiu') return n;
        // Alguém pode ter escrito o mesmo nome agora há pouco.
        const la = await armazem().ler<Omit<ItemElenco, 'id'>>(caminho).catch(() => null);
        return la && { ...n, item: { ...la, id: n.item.id } };
      }
    }));
    return prontos.filter((n): n is Awaited<T> & T => !!n);
  },
  /** Indicação nova. Ao tentar de novo depois de uma falha, repita o `id`: não duplica. */
  async indicar(jogadorId: string, arcanoId: string, nova: NovaIndicacao, id = armazem().novoId()): Promise<string> {
    const dados = limparIndicacao(nova);
    const caminho = C.indicacao(jogadorId, arcanoId, id);
    try {
      await armazem().gravar({ [caminho]: { ...dados, em: armazem().carimbo() } });
    } catch (erro) {
      // Sem resposta, conferir enganaria: o SDK devolve a gravação que ainda está na fila.
      if (['sem-conexao', 'conexao-caiu'].includes((erro as { codigo?: string }).codigo ?? '')) throw erro;
      // Recusada porque a primeira tentativa já tinha chegado?
      const la = await armazem().ler<{ texto: string }>(caminho).catch(() => null);
      if (la?.texto !== dados.texto) throw erro;
    }
    citar(arcanoId, dados);
    return id;
  },
  /** Guarda a data original; `editadaEm` avisa o mestre se a leitura já tinha sido feita. */
  editarIndicacao: async (antes: Pick<Indicacao, 'id' | 'arcanoId' | 'jogadorId' | 'em'>, nova: NovaIndicacao) => {
    await armazem().gravar({
      [C.indicacao(antes.jogadorId, antes.arcanoId, antes.id)]: {
        ...limparIndicacao(nova),
        em: antes.em,
        editadaEm: armazem().carimbo(),
      },
    });
    citar(antes.arcanoId, nova);
  },
  /**
   * Mostra à mesa a cena que acabou de ser indicada: texto e campanha, sem o porquê nem quem. Só a tela que avisou
   * a pessoa chama isto; as de antes de 25/12/2026 foram escritas só para o mestre e não entram sozinhas.
   */
  async mostrarCena(arcanoId: string, { texto, campanhaId }: NovaIndicacao): Promise<void> {
    if (!texto.trim() || !campanhaId) return;
    const caminho = C.cena(arcanoId, idDaCena(texto, campanhaId));
    try {
      if (!(await armazem().ler(caminho))) await armazem().gravar({ [caminho]: { texto: texto.trim().slice(0, LIMITES.texto), campanhaId } });
    } catch (e) {
      console.warn('Cena fora da escolha rápida:', e);
    }
  },
  apagarIndicacao: (jogadorId: string, arcanoId: string, id: string) =>
    armazem().gravar({ [C.indicacao(jogadorId, arcanoId, id)]: null }),

  /** As duas escolhas vão juntas: o voto nunca fica pela metade no banco. */
  async votar(jogadorId: string, arcanoId: string, primeira: string, segunda?: string): Promise<void> {
    if (primeira === segunda) throw new Error('A segunda escolha precisa ser outra carta.');
    await armazem().gravar({ [C.voto(jogadorId, arcanoId)]: { primeira, ...(segunda && { segunda }), em: armazem().carimbo() } });
  },
  retirarVoto: (jogadorId: string, arcanoId: string) => armazem().gravar({ [C.voto(jogadorId, arcanoId)]: null }),

  /**
   * Marca presença enquanto a conexão durar; some sozinha quando a aba cai.
   * Cada reconexão ganha um id novo: o servidor pode notar a queda antiga só
   * depois da volta, e apagaria a presença recém-marcada se o id fosse o mesmo.
   */
  async marcarPresenca(jogadorId: string): Promise<() => void> {
    const loja = armazem();
    let ativo = true;
    let atual: { caminho: string; desarmar: () => void } | null = null;

    const marcar = async () => {
      const anterior = atual?.caminho;
      const caminho = C.presenca(jogadorId, loja.novoId());
      // Arma antes de gravar: cair entre os dois passos não deixa presença órfã.
      const desarmar = await loja.aoDesconectar(caminho);
      if (!ativo) return desarmar();
      atual = { caminho, desarmar };
      await loja.gravar({ [caminho]: loja.carimbo(), ...(anterior ? { [anterior]: null } : {}) });
      if (!ativo) await loja.gravar({ [caminho]: null });
    };
    let fila = Promise.resolve();
    const soltar = loja.observarConexao((conectado) => {
      if (conectado) fila = fila.then(() => (ativo ? marcar() : undefined)).catch((e: unknown) => console.warn('Presença não marcada:', e));
    });
    return () => {
      ativo = false;
      soltar();
      if (!atual) return;
      atual.desarmar();
      // Sem rede não há o que apagar: o servidor já limpou ao notar a queda.
      loja.gravar({ [atual.caminho]: null }).catch(() => {});
    };
  },
  /** Conta à mesa que a pessoa já tirou a carta de hoje. Só a hora: carta e dado saem dela e do dia. */
  abrirCarta: (jogadorId: string) => armazem().gravar({ [C.cartaAberta(jogadorId)]: armazem().carimbo() }),
  reagir: (jogadorId: string, tipo: TipoReacao, n: number) =>
    armazem().gravar({
      [C.reacao(jogadorId)]: { tipo, n: Math.max(1, Math.min(20, Math.round(n))), em: armazem().carimbo() },
    }),

  // ---------- mestre ----------
  /** Os restos de `fase` e `prazos` são de antes da agenda. */
  salvarAgenda: (agenda: Agenda) => armazem().gravar({ [C.agenda]: agenda, [`${C.config}/fase`]: null, [`${C.config}/prazos`]: null }),
  /** Põe a noite numa fase já, mexendo só nas datas necessárias. */
  mudarFase: (fase: Fase, agenda: Agenda | undefined) => api.salvarAgenda(agendaPara(agenda, fase, armazem().agora())),
  configurar: (parte: Partial<Config>) =>
    armazem().gravar(Object.fromEntries(Object.entries(parte).map(([k, v]) => [`${C.config}/${k}`, v ?? null]))),
  editarArcano: (id: string, parte: SobrescritaArcano) =>
    armazem().gravar(Object.fromEntries(Object.entries(parte).map(([k, v]) => [`${C.arcano(id)}/${k}`, v ?? null]))),

  async salvarElenco(item: Omit<ItemElenco, 'id'> & { id?: string }): Promise<string> {
    const id = item.id ?? armazem().novoId();
    await armazem().gravar({ [C.itemElenco(id)]: limpar(semId({ ...item, id }), { nome: LIMITES.nome, detalhe: LIMITES.detalhe }) });
    return id;
  },
  apagarElenco: (...ids: string[]) => armazem().gravar(Object.fromEntries(ids.map((id) => [C.itemElenco(id), null]))),

  /** Cria o jogador e o convite. */
  async criarJogador(nome: string, sigilo: number, nobreza?: string): Promise<{ jogadorId: string; codigo: string }> {
    const jogadorId = armazem().novoId();
    const codigo = gerarCodigo();
    await armazem().gravar({
      [C.jogador(jogadorId)]: limpar({ nome, nobreza, sigilo, criadoEm: armazem().carimbo() }, { nome: 40, nobreza: LIMITES.nobreza }),
      [C.convite(codigo)]: { jogadorId },
    });
    return { jogadorId, codigo };
  },
  /** `nobreza` vazia apaga o título. */
  editarJogador: (id: string, parte: Partial<Pick<Jogador, 'nome' | 'nobreza' | 'sigilo'>>) =>
    armazem().gravar(Object.fromEntries(Object.entries(parte).map(([k, v]) => [`${C.jogador(id)}/${k}`, v === '' || v === undefined ? null : v]))),
  /** Troca o código; quem entrou com o antigo perde o acesso. */
  async renovarConvite(jogadorId: string, codigoAntigo?: string): Promise<string> {
    const codigo = gerarCodigo();
    await armazem().gravar({
      ...(codigoAntigo ? { [C.convite(codigoAntigo)]: null } : {}),
      [C.convite(codigo)]: { jogadorId },
    });
    return codigo;
  },
  /** Apaga o jogador e tudo o que ele mandou. */
  apagarJogador: (jogadorId: string, codigo?: string) =>
    armazem().gravar({
      [C.jogador(jogadorId)]: null,
      [C.indicacoesDe(jogadorId)]: null,
      [C.votosDe(jogadorId)]: null,
      [C.presencasDe(jogadorId)]: null,
      [C.reacao(jogadorId)]: null,
      ...(codigo ? { [C.convite(codigo)]: null } : {}),
    }),

  async salvarIndicado(ind: Omit<Indicado, 'id'> & { id?: string }): Promise<string> {
    const id = ind.id ?? armazem().novoId();
    const { arcanoId, ...dados } = ind;
    await armazem().gravar({
      [C.indicado(arcanoId, id)]: limpar(semId({ ...dados, id }), { nome: LIMITES.nome, detalhe: LIMITES.detalhe, origem: LIMITES.quem }),
    });
    return id;
  },
  /**
   * Passe todos os votos conhecidos (`useTodosVotos`): quem tinha a carta como segunda só escolhe outra segunda.
   * Quem a tinha como primeira vota de novo, mas o voto antigo fica: apontar para uma carta que saiu
   * é o que faz a sala avisar a pessoa. Na apuração a carta apagada não conta, e a segunda dela segue valendo.
   */
  apagarIndicado: (arcanoId: string, id: string, votos: Record<string, Record<string, Pick<Voto, 'primeira' | 'segunda'>>> = {}) =>
    armazem().gravar({
      [C.indicado(arcanoId, id)]: null,
      ...Object.fromEntries(Object.entries(votos).flatMap(([j, v]) =>
        v[arcanoId]?.segunda === id ? [[`${C.voto(j, arcanoId)}/segunda`, null]] : [])),
    }),
  /**
   * Grava a imagem nas duas versões e, no mesmo instante, a põe em cada lugar de `usos`
   * (caminhos de um `midiaId`). As de `largar` já não servem a ninguém e saem junto.
   */
  async salvarMidia({ cheia, leve }: { cheia: string; leve?: string }, usos: string[] = [], largar: string[] = []): Promise<string> {
    if (Math.max(cheia.length, leve?.length ?? 0) > LIMITES.midiaBytes) throw new Error('A imagem ficou grande demais mesmo comprimida.');
    const id = armazem().novoId();
    await armazem().gravar({
      [C.midia(id)]: cheia, ...(leve && { [C.midia(idLeve(id))]: leve }),
      ...Object.fromEntries(usos.map((u) => [u, id])), ...semMidias(largar),
    });
    lembrarMidia(id, cheia);
    if (leve) lembrarMidia(idLeve(id), leve);
    return id;
  },
  apagarMidia: (id: string) => armazem().gravar(semMidias([id])),

  /** Troca a cena. Na revelação, o vencedor vai junto, no mesmo instante. */
  dirigir: (cena: Cena, seqAtual: number, revelado?: Omit<Revelado, 'em' | 'arcanoId'>) => {
    const palco = { cena, seq: seqAtual + 1, desde: armazem().carimbo() };
    const mudancas: Record<string, unknown> = { [C.palco]: palco };
    if (cena.tipo === 'revelacao') {
      if (!revelado) throw new Error('A revelação precisa do vencedor.');
      mudancas[C.revelado(cena.arcanoId)] = { ...revelado, em: armazem().carimbo() };
    }
    return armazem().gravar(mudancas);
  },
  esconderRevelado: (arcanoId: string) => armazem().gravar({ [C.revelado(arcanoId)]: null }),
  /** Volta a cerimônia ao começo (ensaio). */
  zerarCerimonia: () =>
    armazem().gravar({ [C.palco]: null, [C.revelados]: null, [C.reacoes]: null }),

  async salvarLeitura(leitura: Omit<LeituraOraculo, 'id'> & { id?: string }): Promise<string> {
    const id = leitura.id ?? armazem().novoId();
    await armazem().gravar({ [C.leitura(id)]: { json: JSON.stringify({ ...leitura, id }), em: leitura.em } });
    return id;
  },
  apagarLeitura: (id: string) => armazem().gravar({ [C.leitura(id)]: null }),
};

export type { Palco };
