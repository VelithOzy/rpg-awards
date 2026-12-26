/** Todas as chamadas de src/nucleo/api.ts, pelo armazém Firebase de verdade, com as regras valendo. */
import { deleteApp, getApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithCredential } from 'firebase/auth';
import { getDatabase, goOffline, goOnline } from 'firebase/database';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { api } from '@/nucleo/api';
import { type Armazem, usarArmazem } from '@/nucleo/armazem';
import { criarArmazemFirebase } from '@/nucleo/armazem/firebase';
import { idDoNome } from '@/nucleo/nome';
import { C } from '@/nucleo/caminhos';
import { idLeve } from '@/nucleo/midias';
import { ligarSessao, useSessao } from '@/nucleo/sessao';
import type { Agenda, Cena, Fase, Voto } from '@/nucleo/tipos';

const BANCO = 'http://127.0.0.1:9000';
const NS = 'ns=demo-rpg-awards-default-rtdb';
/** Acesso de dono do emulador: faz o papel do console do Firebase. */
const console_ = (caminho: string, valor: unknown) =>
  fetch(`${BANCO}/${caminho}.json?${NS}`, { method: 'PUT', headers: { Authorization: 'Bearer owner' }, body: JSON.stringify(valor) });

let mestre: Armazem;
let bia: Armazem;
let caju: Armazem;
let idBia = '';
let codigoBia = '';
let idCaju = '';
let codigoCaju = '';

/** `api` usa um armazém global; aqui trocamos de pessoa a cada chamada. */
const como = async <T>(quem: Armazem, fazer: () => Promise<T>): Promise<T> => {
  usarArmazem(quem);
  return fazer();
};

/** Avançar grava a hora do servidor; a do relógio local pode estar uns ms à frente. */
const irPara = async (fase: Fase) => {
  const agenda = await mestre.ler<Agenda>(C.agenda);
  await como(mestre, () => api.mudarFase(fase, agenda ?? undefined));
  await new Promise((ok) => setTimeout(ok, 60));
};

beforeAll(async () => {
  await console_('', null);
  mestre = await criarArmazemFirebase('mestre');
  bia = await criarArmazemFirebase('bia');
  caju = await criarArmazemFirebase('caju');
});
afterAll(() => Promise.all(['mestre', 'bia', 'caju'].map((n) => deleteApp(getApp(n)))));

describe('uma edição inteira', () => {
  it('o mestre entra com Google e só manda depois que o console o nomeia', async () => {
    const cred = GoogleAuthProvider.credential(JSON.stringify({ sub: 'mestre', email: 'mestre@exemplo.test', email_verified: true }));
    const { user } = await signInWithCredential(getAuth(getApp('mestre')), cred);
    await expect(como(mestre, () => api.mudarFase('indicacoes', undefined))).rejects.toThrow('recusou');
    await console_(C.admin(user.uid), true);
    expect(await mestre.ler(C.admin(user.uid))).toBe(true);
    await como(mestre, () => api.configurar({ titulo: 'Teste', maxIndicacoes: 3, mostrarPlacar: true }));
    // O que sobrou de antes da agenda sai junto na primeira gravação.
    await console_(`${C.config}/fase`, 'votacao');
    await console_(`${C.config}/prazos`, { votacao: 1 });
    await irPara('indicacoes');
    expect(await mestre.ler(C.config)).toEqual({ titulo: 'Teste', maxIndicacoes: 3, mostrarPlacar: true, agenda: { indicacoesAbrem: expect.any(Number) } });
  });

  it('o mestre monta elenco, categorias e jogadores', async () => {
    await como(mestre, () => api.editarArcano('sol', { titulo: 'O mais engraçado', ativo: true, alvo: 'momento' }));
    await como(mestre, () => api.editarArcano('sol', { titulo: undefined }));
    const id = await como(mestre, () => api.salvarElenco({ tipo: 'npc', nome: 'Seu Baltazar', detalhe: undefined }));
    await como(mestre, () => api.salvarElenco({ id, tipo: 'npc', nome: 'Seu Baltazar', detalhe: 'x'.repeat(999) }));
    await como(mestre, () => api.apagarElenco(id));
    ({ jogadorId: idBia, codigo: codigoBia } = await como(mestre, () => api.criarJogador('Bia', 3)));
    ({ jogadorId: idCaju, codigo: codigoCaju } = await como(mestre, () => api.criarJogador('Caju', 4)));
    await como(mestre, () => api.editarJogador(idCaju, { nome: 'Carlos', sigilo: 5 }));
    expect(await mestre.ler(C.jogador(idCaju))).toMatchObject({ nome: 'Carlos', sigilo: 5 });
  });

  it('jogadores entram pelo convite e indicam', async () => {
    await expect(como(bia, () => api.entrarComConvite('ZZZZZZZZZZ'))).rejects.toThrow('Não achei');
    expect(await como(bia, () => api.entrarComConvite(codigoBia.toLowerCase()))).toBe(idBia);
    expect(await como(caju, () => api.entrarComConvite(codigoCaju))).toBe(idCaju);
    await como(bia, () => api.trocarSigilo(idBia, 7));
    const id = await como(bia, () => api.indicar(idBia, 'sol', { texto: ' A geladeira ', quem: '', motivo: 'gelo' }));
    // Repetir com o mesmo id, como depois de uma queda de rede, não duplica nem falha.
    expect(await como(bia, () => api.indicar(idBia, 'sol', { texto: 'A geladeira', motivo: 'gelo' }, id))).toBe(id);
    const { em } = (await bia.ler<{ em: number }>(C.indicacao(idBia, 'sol', id)))!;
    await como(bia, () => api.editarIndicacao({ id, arcanoId: 'sol', jogadorId: idBia, em }, { texto: 'A geladeira do porto' }));
    expect(await bia.ler(C.indicacao(idBia, 'sol', id))).toEqual({ texto: 'A geladeira do porto', em, editadaEm: expect.any(Number) });
    await como(bia, () => api.apagarIndicacao(idBia, 'sol', id));
    await expect(como(bia, () => api.indicar(idCaju, 'sol', { texto: 'x' }))).rejects.toThrow('recusou');
  });

  it('o nome que uma pessoa indica aparece para a outra, que o indica também', async () => {
    const campanhaId = await como(mestre, () => api.salvarElenco({ tipo: 'campanha', nome: 'A Coroa de Sal' }));
    const nomear = (nome: string) => api.nomear([{ novo: true, item: { id: idDoNome(nome, campanhaId), tipo: 'npc' as const, nome, campanhaId, daMesa: true as const } }]);
    const [dela] = await como(bia, () => nomear('Zé do Bar'));
    await como(bia, () => api.indicar(idBia, 'hierofante', { texto: 'Zé do Bar', campanhaId, elencoIds: { [dela!.item.id]: true } }));
    // Caju acha o nome nesta categoria, e só nela.
    await vi.waitFor(async () => expect(await caju.ler(C.citados)).toEqual({ hierofante: { [dela!.item.id]: true } }));
    // Escrito de outro jeito, na mesma hora: cai no que já existe.
    const [dele] = await como(caju, () => nomear('ze do BAR'));
    expect(dele!.item).toEqual({ id: dela!.item.id, tipo: 'npc', nome: 'Zé do Bar', campanhaId, daMesa: true });
    await como(caju, () => api.indicar(idCaju, 'hierofante', { texto: dele!.item.nome, campanhaId, elencoIds: { [dele!.item.id]: true } }));
    expect(Object.keys((await caju.ler<object>(C.elenco))!)).toHaveLength(2);
    await expect(caju.ler(C.indicacoesDe(idBia))).rejects.toThrow('recusou');
    // O mestre arruma o nome, e as indicações continuam ligadas a ele.
    await como(mestre, () => api.salvarElenco({ ...dela!.item, nome: 'José do Bar', daMesa: undefined }));
    expect(await caju.ler(C.itemElenco(dela!.item.id))).toEqual({ tipo: 'npc', nome: 'José do Bar', campanhaId });
    await como(mestre, () => api.apagarElenco(dela!.item.id, campanhaId));
    for (const [loja, id] of [[bia, idBia], [caju, idCaju]] as const) await como(loja, async () => {
      for (const i of Object.keys((await loja.ler<Record<string, object>>(`${C.indicacoesDe(id)}/hierofante`))!)) await api.apagarIndicacao(id, 'hierofante', i);
    });
  });

  it('indicados aparecem com a votação; votos entram, trocam e saem', async () => {
    const a = await como(mestre, () => api.salvarIndicado({ arcanoId: 'sol', nome: 'Geladeira', detalhe: 'Fria', origem: 'Neon', ordem: 0 }));
    // A imagem entra nas duas versões e já vai para a carta, sem regravar o resto dela. Com as cores próprias, leva a marca.
    const midia = await como(mestre, () => api.salvarMidia({ cheia: 'data:image/webp;base64,AAAA#cor', leve: 'data:image/webp;base64,BB#cor' }, [`${C.indicado('sol', a)}/midiaId`]));
    expect(await mestre.ler(C.indicado('sol', a))).toEqual({ nome: 'Geladeira', detalhe: 'Fria', origem: 'Neon', ordem: 0, midiaId: midia });
    expect(await bia.ler(C.midia(idLeve(midia)))).toBe('data:image/webp;base64,BB#cor');
    const b = await como(mestre, () => api.salvarIndicado({ arcanoId: 'sol', nome: 'Galinha', ordem: 1 }));
    await como(mestre, () => api.salvarIndicado({ id: b, arcanoId: 'sol', nome: 'Galinha braba', ordem: 1 }));

    // Escuta aberta antes da hora é negada; depois da fase, volta sem recarregar.
    const negado = vi.fn();
    bia.observar(C.indicadosDe('sol'), () => {}, negado);
    await vi.waitFor(() => expect(negado).toHaveBeenCalled());
    await expect(como(bia, () => api.votar(idBia, 'sol', a, b))).rejects.toThrow('recusou');
    await irPara('votacao');
    expect(Object.keys((await bia.ler<object>(C.todosIndicados))!)).toEqual(['sol']);
    expect(await bia.ler(C.midia(midia))).toContain('webp');

    await expect(como(bia, () => api.votar(idBia, 'sol', a, a))).rejects.toThrow('outra carta');
    await como(bia, () => api.votar(idBia, 'sol', a, b));
    await como(bia, () => api.votar(idBia, 'sol', b, a));
    await como(caju, () => api.votar(idCaju, 'sol', a));
    await como(caju, () => api.retirarVoto(idCaju, 'sol'));
    await expect(bia.ler(C.votosDe(idCaju))).rejects.toThrow('recusou');
    await como(caju, () => api.votar(idCaju, 'sol', a, b));
    // Quem tinha a carta apagada em primeiro guarda o voto, para a sala avisar; quem a tinha em segundo só perde a segunda.
    const votos = await mestre.ler<Record<string, Record<string, Voto>>>(C.todosVotos);
    await como(mestre, () => api.apagarIndicado('sol', b, votos!));
    expect(await bia.ler(C.voto(idBia, 'sol'))).toMatchObject({ primeira: b, segunda: a });
    expect(await caju.ler(C.voto(idCaju, 'sol'))).toMatchObject({ primeira: a });
    expect(await caju.ler(C.voto(idCaju, 'sol'))).not.toHaveProperty('segunda');
    await como(bia, () => api.votar(idBia, 'sol', a));
    await como(mestre, () => api.apagarMidia(midia));
  });

  it('voto que fica a caminho enquanto a votação fecha: quem enviou sabe que não valeu', async () => {
    const antes = await mestre.ler(C.voto(idCaju, 'sol'));
    const outra = await como(mestre, () => api.salvarIndicado({ arcanoId: 'sol', nome: 'Chaleira', ordem: 2 }));
    const real = setTimeout;
    const relogio = vi.spyOn(globalThis, 'setTimeout').mockImplementation(((f: () => void, ms?: number, ...a: []) => real(f, ms === 15_000 ? 300 : ms, ...a)) as typeof setTimeout);
    const pedido = como(caju, () => api.votar(idCaju, 'sol', outra));
    goOffline(getDatabase(getApp('caju')));
    const erro = await pedido.then(() => null, (e: { codigo: string; resposta?: Promise<void> }) => e);
    relogio.mockRestore();
    expect(erro).toMatchObject({ codigo: 'conexao-caiu', resposta: expect.any(Promise) });
    await irPara('apuracao');
    goOnline(getDatabase(getApp('caju')));
    await expect(erro!.resposta).rejects.toThrow('recusou');
    expect(await mestre.ler(C.voto(idCaju, 'sol'))).toEqual(antes);
    await como(mestre, async () => api.apagarIndicado('sol', outra, {}));
  });

  it('cerimônia: todas as cenas, revelação junto com a cena, reações', async () => {
    await irPara('cerimonia');
    const [venc] = Object.keys((await mestre.ler<object>(C.indicadosDe('sol')))!);
    const cenas: Cena[] = [
      { tipo: 'antessala' }, { tipo: 'abertura' }, { tipo: 'arcano', arcanoId: 'sol' }, { tipo: 'indicados', arcanoId: 'sol' },
      { tipo: 'suspense', arcanoId: 'sol' }, { tipo: 'revelacao', arcanoId: 'sol' }, { tipo: 'intervalo', mensagem: undefined }, { tipo: 'final' },
    ];
    const vistas: string[] = [];
    bia.observar<{ cena: Cena }>(C.palco, (p) => void (p && vistas.push(p.cena.tipo)));
    let seq = 0;
    for (const cena of cenas) {
      expect(await bia.ler(C.revelado('sol'))).toEqual(vistas.includes('revelacao') ? expect.anything() : null);
      await como(mestre, () => api.dirigir(cena, seq++, { vencedores: { [venc!]: true }, placar: { [venc!]: 1 } }));
      await vi.waitFor(() => expect(vistas.at(-1)).toBe(cena.tipo));
    }
    // Um jogador recebe a cena uma vez só: a hora estimada não reaparece corrigida.
    expect(vistas).toEqual(cenas.map((c) => c.tipo));
    await como(bia, () => api.reagir(idBia, 'aplauso', 99));
    expect(await caju.ler(C.reacao(idBia))).toMatchObject({ tipo: 'aplauso', n: 20 });
    await expect(como(bia, () => api.reagir(idBia, 'dado', 1))).rejects.toThrow('recusou');
    await como(mestre, () => api.esconderRevelado('sol'));
    await como(mestre, () => api.zerarCerimonia());
    expect(await mestre.ler(C.palco)).toBeNull();
  });

  it('presença some na queda de rede, volta sozinha e sai ao fechar', async () => {
    const quantas = async () => Object.keys((await caju.ler<object>(C.presencasDe(idBia))) ?? {}).length;
    const sair = await como(bia, () => api.marcarPresenca(idBia));
    await vi.waitFor(async () => expect(await quantas()).toBe(1), { timeout: 5000 });
    const db = getDatabase(getApp('bia'));
    goOffline(db);
    await vi.waitFor(async () => expect(await quantas()).toBe(0), { timeout: 5000 });
    goOnline(db);
    await vi.waitFor(async () => expect(await quantas()).toBe(1), { timeout: 5000 });
    sair();
    await vi.waitFor(async () => expect(await quantas()).toBe(0), { timeout: 5000 });
    // Sair antes de terminar de entrar também não deixa rastro (StrictMode monta duas vezes).
    (await como(bia, () => api.marcarPresenca(idBia)))();
    await new Promise((ok) => setTimeout(ok, 500));
    expect(await quantas()).toBe(0);
  });

  it('oráculo guarda e apaga a leitura', async () => {
    const id = await como(mestre, () => api.salvarLeitura({ fonte: 'local', em: Date.now(), arcanos: { sol: { arcanoId: 'sol', grupos: [{ id: 'g', nome: 'G', membros: ['a'], confianca: 'alta' }], aConferir: [] } } }));
    expect(JSON.parse((await mestre.ler<{ json: string }>(C.leitura(id)))!.json).arcanos.sol.grupos).toHaveLength(1);
    // O roteiro da noite mora ao lado das leituras: contaria a ordem das categorias.
    await mestre.gravar({ [C.leitura('roteiro')]: { json: '{"ordem":["sol"]}', em: Date.now() } });
    await expect(bia.ler(C.leitura('roteiro'))).rejects.toThrow('recusou');
    await expect(bia.ler(C.leituras)).rejects.toThrow('recusou');
    await como(mestre, () => api.apagarLeitura(id));
  });

  it('renovar o convite põe a pessoa para fora na hora, e o novo código a traz de volta', async () => {
    usarArmazem(bia);
    ligarSessao();
    const estado = () => useSessao.getState();
    await vi.waitFor(() => expect(estado()).toMatchObject({ estado: 'dentro', jogadorId: idBia, mestre: false }), { timeout: 5000 });
    const novo = await como(mestre, () => api.renovarConvite(idBia, codigoBia));
    usarArmazem(bia);
    await vi.waitFor(() => expect(estado()).toMatchObject({ estado: 'fora', jogadorId: null }), { timeout: 5000 });
    await expect(bia.ler(C.jogadores)).rejects.toThrow('recusou');
    await como(bia, () => api.entrarComConvite(novo));
    await vi.waitFor(() => expect(estado()).toMatchObject({ estado: 'dentro', jogadorId: idBia }), { timeout: 5000 });

    // Trocar de conta com o banco já conectado: a leitura de admin não pode sair com o crachá antigo.
    await bia.sair();
    await vi.waitFor(() => expect(estado().estado).toBe('fora'));
    const cred = GoogleAuthProvider.credential(JSON.stringify({ sub: 'mestre', email: 'mestre@exemplo.test', email_verified: true }));
    await signInWithCredential(getAuth(getApp('bia')), cred);
    await vi.waitFor(() => expect(estado()).toMatchObject({ estado: 'dentro', mestre: true }), { timeout: 2000 });
  });

  it('apagar o jogador leva tudo o que é dele e corta o acesso', async () => {
    await como(caju, () => api.marcarPresenca(idCaju));
    await como(mestre, () => api.apagarJogador(idCaju));
    await expect(caju.ler(C.jogadores)).rejects.toThrow('recusou');
    expect(await mestre.ler(C.jogador(idCaju))).toBeNull();
    expect(await mestre.ler(C.presencasDe(idCaju))).toBeNull();
  });

  it('a hora é a do servidor, e gravar sem rede avisa em vez de esperar para sempre', async () => {
    expect(Math.abs(mestre.agora() - Date.now())).toBeLessThan(2000);
    goOffline(getDatabase(getApp('caju')));
    await expect(caju.gravar({ x: 1 })).rejects.toThrow('Sem conexão');
  });
});
