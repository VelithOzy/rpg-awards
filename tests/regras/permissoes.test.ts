/**
 * Regras do banco contra o emulador, com gravações cruas: é o que alguém mal
 * intencionado faria pelo console do navegador, sem passar por src/nucleo/api.ts.
 */
import { readFileSync } from 'node:fs';
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { ARCANOS } from '@/dados/arcanos';
import { semearDemo } from '@/dados/demo';
import { agendaDeExemplo } from '@/dados/demoAgenda';
import { antesDaVotacao, MARCOS } from '@/nucleo/agenda';
import { LIMITES } from '@/nucleo/api';
import { C } from '@/nucleo/caminhos';
import { FASES, type Fase } from '@/nucleo/tipos';

const AGORA = { '.sv': 'timestamp' };
const DIA = 86_400_000;
let amb: RulesTestEnvironment;

beforeAll(async () => {
  amb = await initializeTestEnvironment({
    projectId: 'demo-rpg-awards',
    database: { host: '127.0.0.1', port: 9000, rules: readFileSync('database.rules.json', 'utf8') },
  });
});
afterAll(() => amb.cleanup());
beforeEach(() => amb.withSecurityRulesDisabled((c) => c.database().ref('/').set(semearDemo())));

const banco = (uid: string | null) => (uid ? amb.authenticatedContext(uid) : amb.unauthenticatedContext()).database();
const mestre = () => banco('demo-mestre');
const bia = () => banco('demo-bia');
const estranho = () => banco('desconhecido');

type Banco = ReturnType<typeof banco>;
const ler = (b: Banco, caminho: string) => b.ref(caminho).get();
const gravar = (b: Banco, mudancas: Record<string, unknown>) => b.ref().update(mudancas);
const por = (b: Banco, caminho: string, valor: unknown) => gravar(b, { [caminho]: valor });
const semRegras = (mudancas: Record<string, unknown>) => amb.withSecurityRulesDisabled((c) => c.database().ref().update(mudancas));
const fase = (f: Fase) => semRegras({ [C.agenda]: agendaDeExemplo(f, Date.now()) });

const deixa = async (p: Promise<unknown>) => void (await assertSucceeds(p));
const nega = async (p: Promise<unknown>) => void (await assertFails(p));

describe('nega por padrão', () => {
  it('raiz, edição inteira e caminhos inventados', async () => {
    for (const b of [estranho(), bia(), banco(null)]) {
      await nega(ler(b, '/'));
      await nega(ler(b, C.edicao));
      await nega(ler(b, 'qualquer'));
      await nega(por(b, 'qualquer', 1));
      await nega(por(b, `${C.edicao}/novo`, 1));
      await nega(por(b, `${C.edicao}/cerimonia/novo`, 1));
    }
    await nega(por(mestre(), `${C.edicao}/novo`, 1));
  });
  it('config e categorias são públicas; o resto não, para quem não entrou', async () => {
    for (const b of [banco(null), estranho()]) {
      await deixa(ler(b, C.config));
      await deixa(ler(b, C.agenda));
      await deixa(ler(b, C.arcanos));
      for (const c of [C.elenco, C.jogadores, C.todosIndicados, C.todosVotos, C.todasIndicacoes, C.palco, C.revelados, C.presencas, C.reacoes, C.leituras, C.midia('x'), C.citados, C.citadosDe('sol'), C.cenas, C.cenasDe('torre')])
        await nega(ler(b, c));
    }
  });
  it('jogador lê o que é da mesa', async () => {
    for (const c of [C.elenco, C.citados, C.citadosDe('sol'), C.jogadores, C.jogador('caju'), C.palco, C.revelados, C.presencas, C.reacoes, C.midia('x')]) await deixa(ler(bia(), c));
  });
});

describe('a agenda vale no segundo', () => {
  const esperar = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
  it('indicações abrem e fecham sozinhas', async () => {
    const boa = (id: string) => por(bia(), C.indicacao('bia', 'sol', id), { texto: 'Na hora', em: AGORA });
    const t = Date.now();
    await semRegras({ [C.agenda]: { indicacoesAbrem: t + 1200, indicacoesFecham: t + 2800 } });
    await nega(boa('antes'));
    await esperar(t + 1400 - Date.now());
    await deixa(boa('durante'));
    await esperar(t + 3000 - Date.now());
    await nega(boa('depois'));
  });
  it('sem agenda, ou com o que não é número, tudo continua fechado', async () => {
    const tenta = async () => {
      await nega(por(bia(), C.indicacao('bia', 'sol', 'x'), { texto: 'Cedo', em: AGORA }));
      await nega(por(bia(), C.voto('bia', 'sol'), { primeira: 'sol-1', em: AGORA }));
      await nega(ler(bia(), C.todosIndicados));
    };
    for (const agenda of [null, ...MARCOS.map((m) => ({ [m]: 'ontem' })), ...MARCOS.map((m) => ({ [m]: Date.now() + DIA }))]) {
      await semRegras({ [C.agenda]: agenda });
      await tenta();
    }
  });
  it('data que falta no meio não reabre a fase anterior', async () => {
    await semRegras({ [C.agenda]: { indicacoesAbrem: 1, votacaoAbre: 2 } });
    await nega(por(bia(), C.indicacao('bia', 'sol', 'x'), { texto: 'Tarde', em: AGORA }));
    await deixa(por(bia(), C.voto('bia', 'sol'), { primeira: 'sol-1', em: AGORA }));
    await semRegras({ [C.agenda]: { votacaoAbre: 1, cerimoniaFecha: 2 } });
    await nega(por(bia(), C.voto('bia', 'sol'), { primeira: 'sol-1', em: AGORA }));
    await deixa(ler(bia(), C.todosIndicados));
  });
  it('a versão das regras se lê, e só a de agora', async () => {
    await deixa(ler(mestre(), C.versaoDasRegras));
    await nega(ler(mestre(), 'versao/3'));
    await nega(ler(mestre(), 'versao'));
  });
});

describe('admins', () => {
  it('ninguém vira admin, nem o próprio mestre nomeia outro', async () => {
    await nega(por(bia(), C.admin('demo-bia'), true));
    await nega(por(estranho(), C.admin('desconhecido'), true));
    await nega(por(mestre(), C.admin('demo-bia'), true));
    await nega(por(mestre(), C.admin('demo-mestre'), null));
    await nega(ler(bia(), 'admins'));
    await nega(ler(bia(), C.admin('demo-mestre')));
    await deixa(ler(bia(), C.admin('demo-bia')));
  });
  it('admins com valor diferente de true não manda nada', async () => {
    await semRegras({ [C.admin('demo-bia')]: 'true', [C.admin('demo-caju')]: false });
    await nega(ler(bia(), C.todosVotos));
    await nega(por(banco('demo-caju'), C.agenda, { cerimoniaFecha: 1 }));
  });
});

describe('convites', () => {
  it('lê só pelo código exato, já autenticado', async () => {
    await deixa(ler(estranho(), C.convite('BIA2027')));
    await deixa(ler(estranho(), C.convite('NAOEXISTE1')));
    await nega(ler(banco(null), C.convite('BIA2027')));
  });
  it('não lista, nem com consulta', async () => {
    for (const b of [estranho(), bia()]) {
      await nega(ler(b, C.convites));
      await nega(b.ref(C.convites).orderByKey().limitToFirst(1).get());
      await nega(b.ref(C.convites).orderByChild('jogadorId').equalTo('caju').get());
    }
    await deixa(ler(mestre(), C.convites));
  });
  it('só o mestre cria, e no formato certo', async () => {
    await nega(por(bia(), C.convite('ABCDEFGH'), { jogadorId: 'caju' }));
    await deixa(por(mestre(), C.convite('ABCDEFGH'), { jogadorId: 'caju' }));
    await nega(por(mestre(), C.convite('ABCDEFGH'), { jogadorId: 'caju', extra: 1 }));
    await nega(por(mestre(), C.convite('curto'), { jogadorId: 'caju' }));
  });
});

describe('sessão', () => {
  const sessao = (jogadorId: string, codigo: string, em: unknown = AGORA) => ({ jogadorId, codigo, em });
  it('nasce de convite válido', async () => {
    await deixa(por(estranho(), C.sessao('desconhecido'), sessao('bia', 'BIA2027')));
    await deixa(ler(estranho(), C.jogadores));
  });
  it('não nasce de convite falso, trocado, sem código ou com campo extra', async () => {
    const c = C.sessao('desconhecido');
    await nega(por(estranho(), c, sessao('bia', 'NAOEXISTE1')));
    await nega(por(estranho(), c, sessao('caju', 'BIA2027')));
    await nega(por(estranho(), c, { jogadorId: 'bia', em: AGORA }));
    await nega(por(estranho(), c, { codigo: 'NAOEXISTE1', em: AGORA }));
    await nega(por(estranho(), c, { ...sessao('bia', 'BIA2027'), mestre: true }));
    await nega(por(estranho(), c, sessao('bia', 'BIA2027', Date.now() + DIA)));
    await nega(por(estranho(), c, sessao('bia', 'BIA2027/jogadorId')));
    await nega(por(banco(null), c, sessao('bia', 'BIA2027')));
  });
  it('não se cria convite e sessão no mesmo golpe', async () => {
    await nega(gravar(estranho(), { [C.convite('FALSO1234')]: { jogadorId: 'bia' }, [C.sessao('desconhecido')]: sessao('bia', 'FALSO1234') }));
  });
  it('não se sequestra: nem ler, nem gravar, nem apontar a própria para outro', async () => {
    await nega(ler(bia(), C.sessao('demo-caju')));
    await nega(ler(bia(), `${C.edicao}/sessoes`));
    await nega(por(bia(), C.sessao('demo-caju'), sessao('bia', 'BIA2027')));
    await nega(por(bia(), C.sessao('demo-caju'), null));
    await nega(por(bia(), `${C.sessao('demo-bia')}/jogadorId`, 'caju'));
    await deixa(ler(bia(), C.sessao('demo-bia')));
    await deixa(ler(mestre(), C.sessao('demo-bia')));
  });
  it('convite revogado corta leitura e escrita na hora', async () => {
    const b = bia();
    await deixa(ler(b, C.elenco));
    await gravar(mestre(), { [C.convite('BIA2027')]: null, [C.convite('NOVOCODIGO')]: { jogadorId: 'bia' } });
    for (const c of [C.elenco, C.jogadores, C.todosIndicados, C.votosDe('bia'), C.indicacoesDe('bia'), C.palco]) await nega(ler(b, c));
    await nega(por(b, C.voto('bia', 'sol'), { primeira: 'sol-1', em: AGORA }));
    await nega(por(b, `${C.jogador('bia')}/sigilo`, 3));
    await deixa(por(b, C.sessao('demo-bia'), sessao('bia', 'NOVOCODIGO')));
    await deixa(ler(b, C.elenco));
  });
  it('convite que passou a apontar para outro não vale para a sessão antiga', async () => {
    await semRegras({ [C.convite('BIA2027')]: { jogadorId: 'caju' } });
    await nega(ler(bia(), C.elenco));
    await nega(ler(bia(), C.votosDe('caju')));
  });
  it('jogador apagado perde o acesso mesmo com o convite esquecido lá', async () => {
    await semRegras({ [C.jogador('bia')]: null });
    for (const c of [C.elenco, C.votosDe('bia'), C.indicacoesDe('bia'), C.palco]) await nega(ler(bia(), c));
    await nega(por(bia(), `${C.jogador('bia')}/sigilo`, 1));
    await nega(por(bia(), C.voto('bia', 'sol'), { primeira: 'sol-1', em: AGORA }));
  });
});

describe('jogadores', () => {
  it('cada um muda só o próprio sigilo, de 0 a 11', async () => {
    const meu = `${C.jogador('bia')}/sigilo`;
    await deixa(por(bia(), meu, 0));
    await deixa(por(bia(), meu, 11));
    for (const ruim of [12, -1, 1.5, '3', null, true]) await nega(por(bia(), meu, ruim));
    await nega(por(bia(), `${C.jogador('caju')}/sigilo`, 3));
    await nega(por(bia(), `${C.jogador('bia')}/nome`, 'Rainha'));
    await nega(por(bia(), `${C.jogador('bia')}/extra`, 1));
    await nega(por(bia(), C.jogador('bia'), { nome: 'Bia', sigilo: 1, criadoEm: AGORA }));
    await nega(por(bia(), `${C.jogador('bia')}/nobreza`, 'Imperatriz Bia'));
    await nega(por(bia(), C.jogador('novo'), { nome: 'Novo', sigilo: 1, criadoEm: AGORA }));
  });
  it('o mestre cria e edita, sem mexer na data', async () => {
    await deixa(por(mestre(), C.jogador('novo'), { nome: 'Novo', sigilo: 1, criadoEm: AGORA }));
    await deixa(por(mestre(), `${C.jogador('novo')}/nome`, 'Outro'));
    await nega(por(mestre(), `${C.jogador('novo')}/criadoEm`, 5));
    await nega(por(mestre(), `${C.jogador('novo')}/nome`, 'x'.repeat(41)));
    await nega(por(mestre(), `${C.jogador('novo')}/nome`, null));
    await nega(por(mestre(), `${C.jogador('novo')}/extra`, 1));
  });
});

describe('indicações', () => {
  const minha = C.indicacao('bia', 'sol', 'i1');
  const boa = { texto: 'A geladeira', quem: 'Tonho', campanhaId: 'camp-neon', motivo: 'gelo', elencoIds: { 'pers-tonho': true }, em: AGORA };
  const criadaEm = async () => ((await ler(bia(), `${minha}/em`)) as { val(): number }).val();
  it('o dono grava, edita e apaga na fase de indicações', async () => {
    await fase('indicacoes');
    await deixa(por(bia(), minha, boa));
    await deixa(por(bia(), minha, { texto: 'Só o texto', em: await criadaEm(), editadaEm: AGORA }));
    await deixa(por(bia(), minha, null));
    await deixa(ler(bia(), C.indicacoesDe('bia')));
  });
  it('editar guarda a data original e marca a edição', async () => {
    await fase('indicacoes');
    await nega(por(bia(), minha, { ...boa, editadaEm: AGORA }));
    await deixa(por(bia(), minha, boa));
    const em = await criadaEm();
    await nega(por(bia(), minha, { ...boa, editadaEm: AGORA }));
    await nega(por(bia(), minha, { ...boa, em }));
    await nega(por(bia(), minha, { ...boa, em, editadaEm: em - DIA }));
    await nega(por(bia(), `${minha}/texto`, 'troca sem marcar'));
    await deixa(por(bia(), minha, { ...boa, texto: 'Outra', em, editadaEm: AGORA }));
    expect(await criadaEm()).toBe(em);
  });
  it('sem teto: dá para somar várias na mesma categoria, dias depois', async () => {
    await fase('indicacoes');
    for (let i = 0; i < 12; i++) await deixa(por(bia(), C.indicacao('bia', 'sol', `volta-${i}`), boa));
  });
  it('fora da fase, ninguém grava nem apaga', async () => {
    for (const f of FASES.filter((x) => x !== 'indicacoes')) {
      await fase(f);
      await nega(por(bia(), minha, boa));
      await nega(por(bia(), C.indicacao('bia', 'morte', 'bia-15'), null));
    }
    await semRegras({ [C.config]: null });
    await nega(por(bia(), minha, boa));
  });
  it('as dos outros não se leem nem se escrevem', async () => {
    await fase('indicacoes');
    await nega(ler(bia(), C.todasIndicacoes));
    await nega(ler(bia(), C.indicacoesDe('caju')));
    await nega(por(bia(), C.indicacao('caju', 'sol', 'i1'), boa));
    await nega(por(bia(), C.indicacao('caju', 'sol', 'caju-22'), null));
    await deixa(ler(mestre(), C.todasIndicacoes));
  });
  it('recusa campo extra, texto gigante, arcano inventado, elenco falso e carimbo mentiroso', async () => {
    await fase('indicacoes');
    const b = bia();
    await deixa(por(b, C.indicacao('bia', 'sol', 'cheia'), { ...boa, texto: 'x'.repeat(LIMITES.texto), quem: 'x'.repeat(LIMITES.quem), motivo: 'x'.repeat(LIMITES.motivo) }));
    await nega(por(b, minha, { ...boa, texto: 'x'.repeat(LIMITES.texto + 1) }));
    await nega(por(b, minha, { ...boa, quem: 'x'.repeat(LIMITES.quem + 1) }));
    await nega(por(b, minha, { ...boa, motivo: 'x'.repeat(LIMITES.motivo + 1) }));
    await nega(por(b, minha, { ...boa, texto: '' }));
    await nega(por(b, minha, { ...boa, texto: 42 }));
    await nega(por(b, minha, { ...boa, texto: { a: 'aninhado' } }));
    await nega(por(b, minha, { ...boa, jogadorId: 'caju' }));
    await nega(por(b, minha, { ...boa, campanhaId: 'x'.repeat(41) }));
    await nega(por(b, minha, { ...boa, quem: '' }));
    await nega(por(b, minha, { quem: 'sem texto', em: AGORA }));
    await nega(por(b, minha, { texto: 'sem data' }));
    await nega(por(b, minha, { ...boa, em: Date.now() + DIA }));
    await nega(por(b, minha, { ...boa, em: 1 }));
    for (const solto of ['x'.repeat(5000), 7, true]) await nega(por(b, minha, { ...boa, elencoIds: solto }));
    await nega(por(b, minha, { ...boa, elencoIds: { inventado: true } }));
    await nega(por(b, minha, { ...boa, elencoIds: { 'pers-tonho': 'x'.repeat(9999) } }));
    await nega(por(b, C.indicacao('bia', 'inventado', 'i1'), boa));
    await nega(por(b, C.indicacao('bia', 'sol', 'x'.repeat(41)), boa));
    await nega(por(b, `${C.indicacoesDe('bia')}/sol`, 'texto solto'));
  });
  it('acrescentar campo por caminho profundo também é recusado', async () => {
    await fase('indicacoes');
    await deixa(por(bia(), minha, boa));
    await nega(por(bia(), `${minha}/extra`, 'x'));
    await nega(por(bia(), `${minha}/texto`, 'x'.repeat(5000)));
  });
  it('item apagado do elenco não trava a edição de quem já o citava', async () => {
    await fase('indicacoes');
    await deixa(por(bia(), minha, boa));
    await deixa(por(mestre(), C.itemElenco('pers-tonho'), null));
    await deixa(por(bia(), minha, { ...boa, texto: 'A geladeira do porto', em: await criadaEm(), editadaEm: AGORA }));
    await nega(por(bia(), C.indicacao('bia', 'sol', 'i2'), boa));
  });
  it('nome novo entra no Elenco por uma indicação, e só entra', async () => {
    const nome = C.itemElenco('nome-abc');
    const ze = { tipo: 'npc', nome: 'Zé do Bar', campanhaId: 'camp-sal', daMesa: true };
    for (const f of FASES.filter((x) => x !== 'indicacoes')) { await fase(f); await nega(por(bia(), nome, ze)); }
    await fase('indicacoes');
    for (const b of [estranho(), banco(null)]) await nega(por(b, nome, ze));
    for (const ruim of [
      { ...ze, tipo: 'campanha' }, { ...ze, tipo: 'grupo' }, { ...ze, tipo: 'jogador' }, { ...ze, campanhaId: 'inventada' }, { ...ze, campanhaId: 'pers-nix' }, { ...ze, campanhaId: undefined }, { ...ze, daMesa: undefined },
      { ...ze, daMesa: false }, { ...ze, midiaId: 'm' }, { ...ze, detalhe: 'x' }, { ...ze, jogador: 'x' }, { ...ze, nome: '' }, { ...ze, nome: 'x'.repeat(81) }, { ...ze, por: 'bia' },
    ]) await nega(por(bia(), nome, JSON.parse(JSON.stringify(ruim))));
    await deixa(por(bia(), nome, ze));
    await deixa(por(bia(), minha, { ...boa, elencoIds: { 'nome-abc': true } }));
    // Ninguém troca nem apaga o que já está lá, dos outros ou do mestre.
    for (const b of [bia(), banco('demo-caju')]) for (const v of [{ ...ze, nome: 'Outro' }, null]) for (const c of [nome, C.itemElenco('npc-neide')]) await nega(por(b, c, v));
    await nega(por(bia(), `${nome}/nome`, 'Outro'));
    await deixa(por(mestre(), nome, null));
  });
  it('a lista de nomes da categoria só cresce pela mão dos jogadores, nas indicações, e nunca diz quem', async () => {
    const la = C.citado('diabo', 'npc-neide');
    for (const f of FASES.filter((x) => x !== 'indicacoes')) { await fase(f); await nega(por(bia(), la, true)); }
    await fase('indicacoes');
    for (const b of [estranho(), banco(null)]) await nega(por(b, la, true));
    for (const ruim of ['bia', false, 1, { bia: true }]) await nega(por(bia(), la, ruim));
    await nega(por(bia(), C.citado('diabo', 'ninguem'), true));
    await nega(por(bia(), C.citado('inventado', 'npc-neide'), true));
    // Duas pessoas indicam o mesmo nome: a segunda não é recusada.
    for (const b of [bia(), banco('demo-caju')]) await deixa(por(b, la, true));
    for (const c of [la, C.citadosDe('diabo'), C.citados]) await nega(por(bia(), c, null));
    await deixa(por(mestre(), la, null));
    // Nome que saiu do Elenco: o mestre ainda tira da lista.
    await deixa(por(mestre(), la, true));
    await deixa(por(mestre(), C.itemElenco('npc-neide'), null));
    await deixa(por(mestre(), la, null));
  });
  it('a cena que a mesa vê leva só texto e campanha, e ninguém mexe na que já está lá', async () => {
    const la = C.cena('torre', 'cena-nova');
    const cena = { texto: 'A ponte caiu', campanhaId: 'camp-sal' };
    for (const f of FASES.filter((x) => x !== 'indicacoes')) { await fase(f); await nega(por(bia(), la, cena)); }
    await fase('indicacoes');
    for (const b of [estranho(), banco(null)]) await nega(por(b, la, cena));
    for (const ruim of ['texto', { texto: 'x' }, { ...cena, texto: '' }, { ...cena, texto: 'x'.repeat(281) }, { ...cena, campanhaId: 'npc-neide' }, { ...cena, campanhaId: 'inventada' }, { ...cena, por: 'bia' }, { ...cena, motivo: 'x' }])
      await nega(por(bia(), la, ruim));
    await nega(por(bia(), C.cena('inventado', 'cena-nova'), cena));
    await deixa(por(bia(), la, cena));
    for (const b of [bia(), banco('demo-caju')]) for (const v of [{ ...cena, texto: 'Outra' }, null]) await nega(por(b, la, v));
    await deixa(ler(banco('demo-caju'), C.cenasDe('torre')));
    await deixa(por(mestre(), la, null));
  });
  it('grupo é do mestre: só ele cadastra, e a carta do grupo recebe voto como as outras', async () => {
    const grupo = { tipo: 'grupo', nome: 'Os Sem-Bússola', campanhaId: 'camp-sal' };
    await fase('indicacoes');
    await nega(por(bia(), C.itemElenco('g-novo'), grupo));
    await deixa(por(mestre(), C.itemElenco('g-novo'), grupo));
    await deixa(por(mestre(), C.indicado('copas', 'g-novo'), { nome: grupo.nome, origem: 'A Coroa de Sal', ordem: 9 }));
    await nega(ler(bia(), C.indicadosDe('copas')));
    await fase('votacao');
    await deixa(ler(bia(), C.indicadosDe('copas')));
    await deixa(por(bia(), C.voto('bia', 'copas'), { primeira: 'g-novo', segunda: 'grupo-barril', em: AGORA }));
    await nega(por(bia(), C.voto('bia', 'copas'), { primeira: 'g-que-nao-existe', em: AGORA }));
  });
  it('categoria desligada não recebe', async () => {
    await fase('indicacoes');
    await deixa(por(mestre(), `${C.arcano('sol')}/ativo`, false));
    await nega(por(bia(), minha, boa));
  });
  it('o mestre apaga, mas não escreve em nome de ninguém', async () => {
    await deixa(por(mestre(), C.indicacao('caju', 'sol', 'caju-22'), null));
    await nega(por(mestre(), C.indicacao('caju', 'sol', 'plantada'), boa));
    await fase('indicacoes');
    await nega(por(mestre(), C.indicacao('caju', 'sol', 'plantada'), boa));
  });
});

describe('indicados', () => {
  it('invisíveis para jogadores até a votação', async () => {
    for (const f of FASES) {
      await fase(f);
      const visivel = !antesDaVotacao(f);
      for (const c of [C.todosIndicados, C.indicadosDe('sol'), C.indicado('sol', 'sol-1')]) await (visivel ? deixa : nega)(ler(bia(), c));
      await deixa(ler(mestre(), C.todosIndicados));
      await nega(ler(estranho(), C.todosIndicados));
    }
  });
  it('as imagens não se listam, só por id', async () => {
    await semRegras({ [C.midia('m1')]: 'data:image/webp;base64,AAAA' });
    await deixa(ler(bia(), C.midia('m1')));
    await nega(ler(bia(), `${C.edicao}/midias`));
    await nega(por(bia(), C.midia('m2'), 'data:image/webp;base64,AAAA'));
    await deixa(por(mestre(), C.midia('m2'), 'data:image/webp;base64,AAAA'));
    await nega(por(mestre(), C.midia('m2'), 'data:text/html;base64,AAAA'));
    await nega(por(mestre(), C.midia('m2'), `data:image/webp;base64,${'A'.repeat(LIMITES.midiaBytes)}`));
  });
  it('só o mestre escreve', async () => {
    const novo = { nome: 'Novo', ordem: 9 };
    await nega(por(bia(), C.indicado('sol', 'n'), novo));
    await nega(por(bia(), C.indicado('sol', 'sol-1'), null));
    await deixa(por(mestre(), C.indicado('sol', 'n'), novo));
    await nega(por(mestre(), C.indicado('sol', 'n'), { ...novo, votos: 99 }));
    await nega(por(mestre(), C.indicado('inventado', 'n'), novo));
  });
});

describe('votos', () => {
  const meu = C.voto('bia', 'sol');
  const voto = { primeira: 'sol-2', segunda: 'sol-1', em: AGORA };
  it('vota, troca e retira na votação', async () => {
    await deixa(por(bia(), meu, voto));
    await deixa(por(bia(), meu, { primeira: 'sol-1', segunda: 'sol-3', em: AGORA }));
    // Com um indicado só não há segunda; o site pede as duas quando existem.
    await deixa(por(bia(), meu, { primeira: 'sol-1', em: AGORA }));
    await deixa(por(bia(), meu, null));
    await deixa(ler(bia(), C.votosDe('bia')));
  });
  it('não vota por outro', async () => {
    await nega(por(bia(), C.voto('caju', 'sol'), voto));
    await nega(por(bia(), C.voto('caju', 'sol'), null));
    await nega(por(estranho(), meu, voto));
    await nega(por(banco(null), meu, voto));
    await nega(gravar(bia(), { [meu]: voto, [C.voto('caju', 'sol')]: voto }));
  });
  it('não vota nem retira voto fora da fase', async () => {
    for (const f of FASES.filter((x) => x !== 'votacao')) {
      await fase(f);
      await nega(por(bia(), meu, voto));
      await nega(por(bia(), meu, null));
    }
  });
  it('não vota em indicado de outro arcano, inexistente ou com caminho no lugar do id', async () => {
    for (const indicadoId of ['lua-1', 'fantasma', 'sol-1/nome', '../lua/lua-1', '', 7, { 'sol-1': true }]) {
      await nega(por(bia(), meu, { ...voto, primeira: indicadoId }));
      await nega(por(bia(), meu, { ...voto, segunda: indicadoId }));
    }
    await nega(por(bia(), meu, { ...voto, segunda: voto.primeira }));
    await nega(por(bia(), meu, { segunda: 'sol-1', em: AGORA }));
    await nega(por(bia(), C.voto('bia', 'inventado'), voto));
  });
  it('não vota com campos extras, sem data, no futuro ou no passado', async () => {
    await nega(por(bia(), meu, { ...voto, peso: 10 }));
    await nega(por(bia(), meu, { primeira: 'sol-1' }));
    await nega(por(bia(), meu, { ...voto, em: Date.now() + DIA }));
    await nega(por(bia(), meu, { ...voto, em: Date.now() - DIA }));
    await nega(por(bia(), meu, 'sol-1'));
  });
  it('não vota em categoria desligada', async () => {
    await semRegras({ [`${C.arcano('sol')}/ativo`]: false });
    await nega(por(bia(), meu, voto));
  });
  it('votos alheios são ilegíveis para jogador e para estranho', async () => {
    for (const c of [C.todosVotos, C.votosDe('caju'), C.voto('caju', 'sol'), `${C.voto('caju', 'sol')}/primeira`]) {
      await nega(ler(bia(), c));
      await nega(ler(estranho(), c));
    }
    await deixa(ler(mestre(), C.todosVotos));
  });
  it('o mestre solta votos, mas não vota por ninguém', async () => {
    await nega(por(mestre(), `${C.voto('caju', 'sol')}/segunda`, 'sol-4'));
    await deixa(por(mestre(), `${C.voto('caju', 'sol')}/segunda`, null));
    await nega(por(mestre(), `${C.voto('caju', 'sol')}/primeira`, null));
    await nega(por(bia(), `${C.voto('caju', 'sol')}/segunda`, null));
    await deixa(por(mestre(), C.voto('caju', 'sol'), null));
    await nega(por(mestre(), C.voto('caju', 'sol'), voto));
  });
});

describe('cerimônia', () => {
  const palco = { cena: { tipo: 'revelacao', arcanoId: 'sol' }, seq: 1, desde: AGORA };
  const revelado = { vencedores: { 'sol-1': true }, placar: { 'sol-1': 4.5, 'sol-2': 1 }, primeiras: { 'sol-1': 4, 'sol-2': 1 }, em: AGORA };
  it('só o mestre dirige e revela', async () => {
    await fase('cerimonia');
    await nega(por(bia(), C.palco, palco));
    await nega(por(bia(), C.revelado('sol'), revelado));
    await deixa(gravar(mestre(), { [C.palco]: palco, [C.revelado('sol')]: revelado }));
    await nega(por(bia(), C.palco, null));
    await nega(por(mestre(), C.revelado('sol'), { ...revelado, vencedores: { 'lua-1': true } }));
    await nega(por(mestre(), C.palco, { ...palco, desde: Date.now() + DIA }));
  });
  it('antes da revelação o vencedor não está em lugar nenhum que o jogador leia', async () => {
    await fase('cerimonia');
    await semRegras({ [`${C.leitura('l1')}`]: { json: '{}', em: 1 } });
    await deixa(ler(bia(), C.revelado('sol')));
    const desempate = { vencedores: { 'lua-1': true }, entre: { 'lua-1': true, 'lua-2': true }, em: Date.now() };
    await deixa(por(mestre(), `${C.leituras}/desempates/lua`, desempate));
    await nega(por(mestre(), `${C.leituras}/desempates/lua`, { ...desempate, extra: 1 }));
    await nega(por(mestre(), `${C.leituras}/desempates/inventado`, desempate));
    await nega(por(bia(), `${C.leituras}/desempates/lua`, desempate));
    for (const c of [C.todosVotos, C.leituras, C.leitura('l1'), `${C.leituras}/desempates/lua`, C.todasIndicacoes]) await nega(ler(bia(), c));
  });
  it('presença é só a própria', async () => {
    await deixa(por(bia(), C.presenca('bia', 'c1'), AGORA));
    await nega(por(bia(), C.presenca('bia', 'c2'), Date.now() + DIA));
    // A carta do dia usa o mesmo lugar, de véspera, e grava por cima no dia seguinte.
    await deixa(por(bia(), C.cartaAberta('bia'), AGORA));
    await deixa(por(bia(), C.cartaAberta('bia'), AGORA));
    await nega(por(bia(), C.cartaAberta('caju'), AGORA));
    await nega(por(bia(), C.presenca('bia', 'c2'), { a: 1 }));
    await nega(por(bia(), C.presenca('bia', 'x'.repeat(41)), AGORA));
    await nega(por(mestre(), C.presenca('caju', 'c1'), AGORA));
    await nega(por(bia(), C.presenca('caju', 'c1'), AGORA));
    await semRegras({ [C.presenca('caju', 'c9')]: 1 });
    await nega(por(bia(), C.presenca('caju', 'c9'), null));
    await deixa(por(mestre(), C.presenca('caju', 'c9'), null));
  });
  it('quem perdeu o convite ainda consegue sair da lista de presentes', async () => {
    const b = bia();
    await deixa(por(b, C.presenca('bia', 'c1'), AGORA));
    await semRegras({ [C.convite('BIA2027')]: null });
    await nega(por(b, C.presenca('bia', 'c2'), AGORA));
    await deixa(por(b, C.presenca('bia', 'c1'), null));
  });
  it('reação: um segundo de intervalo, n de 1 a 20, sem truque de apagar', async () => {
    const r = C.reacao('bia');
    const boa = { tipo: 'faisca', n: 3, em: AGORA };
    for (const ruim of [{ ...boa, n: 0 }, { ...boa, n: 21 }, { ...boa, n: 1.5 }, { ...boa, tipo: 'bomba' }, { ...boa, em: Date.now() - DIA }, { ...boa, texto: 'oi' }, { tipo: 'dado', em: AGORA }])
      await nega(por(bia(), r, ruim));
    await deixa(por(bia(), r, boa));
    await nega(por(bia(), r, boa));
    await nega(por(bia(), r, null));
    await nega(por(bia(), C.reacao('caju'), boa));
    await new Promise((ok) => setTimeout(ok, 1100));
    await deixa(por(bia(), r, { ...boa, n: 20 }));
  });
});

describe('mestre', () => {
  it('configura dentro dos limites', async () => {
    const m = mestre();
    for (const f of FASES) await deixa(por(m, C.agenda, agendaDeExemplo(f, Date.now())));
    await deixa(por(m, C.agenda, null));
    await nega(por(m, C.agenda, { indicacoesAbrem: 'amanhã' }));
    await nega(por(m, C.agenda, { madrugada: 1 }));
    // A fase sai das datas: gravá-la não faria nada, e os prazos soltos viraram agenda.
    await nega(por(m, `${C.config}/fase`, 'votacao'));
    await nega(por(m, `${C.config}/prazos`, { votacao: 1 }));
    await nega(por(m, `${C.config}/maxIndicacoes`, -1));
    await nega(por(m, `${C.config}/extra`, 1));
    await nega(por(bia(), C.agenda, agendaDeExemplo('encerrado', Date.now())));
    await nega(por(bia(), `${C.arcano('sol')}/ativo`, false));
    await nega(por(bia(), C.itemElenco('x'), { tipo: 'npc', nome: 'X' }));
    await nega(por(bia(), C.leitura('x'), { json: '{}', em: 1 }));
  });
  it('cada campo do mestre tem tipo e tamanho', async () => {
    const m = mestre();
    const xs = (n: number) => 'x'.repeat(n);
    await semRegras({ [C.itemElenco('t')]: { tipo: 'npc', nome: 'T' }, [C.indicado('sol', 't')]: { nome: 'T', ordem: 1 } });
    await por(m, C.palco, { cena: { tipo: 'final' }, seq: 1, desde: AGORA });
    const arcano = C.arcano('sol');
    const elenco = C.itemElenco('t');
    const indicado = C.indicado('sol', 't');
    /** caminho, valores que passam, valores que não passam */
    const tabela: [string, unknown[], unknown[]][] = [
      [`${C.config}/titulo`, [xs(80)], [xs(81), '', 1]],
      [`${C.config}/maxIndicacoes`, [0, 50], [51, -1, 2.5, '3']],
      [`${C.config}/mostrarPlacar`, [false], ['sim', 1]],
      ...MARCOS.map((m): [string, unknown[], unknown[]] => [`${C.agenda}/${m}`, [Date.now()], ['amanhã', true]]),
      [`${C.agenda}/outro`, [], [1]],
      [`${arcano}/titulo`, [xs(120)], [xs(121), '']],
      [`${arcano}/subtitulo`, [xs(120), ''], [xs(121), 1]],
      [`${arcano}/pergunta`, [xs(240)], [xs(241), '']],
      [`${arcano}/convite`, [xs(240)], [xs(241), '']],
      [`${arcano}/alvo`, ['dupla', 'figura'], ['mesa']],
      [`${arcano}/ativo`, [false, true], ['não']],
      [`${arcano}/tintas`, [], ['#fff']],
      [`${elenco}/tipo`, ['campanha', 'jogador'], ['item', null]],
      [`${elenco}/nome`, [xs(80)], [xs(81), '', null]],
      [`${elenco}/detalhe`, [xs(240), null], [xs(241)]],
      [`${elenco}/campanhaId`, [xs(40)], [xs(41)]],
      [`${elenco}/jogador`, [xs(80)], [xs(81)]],
      [`${elenco}/midiaId`, [xs(40)], [xs(41)]],
      [`${elenco}/outro`, [], [1]],
      [C.itemElenco(xs(41)), [], [{ tipo: 'npc', nome: 'T' }]],
      [`${indicado}/nome`, [xs(80)], [xs(81), '', null]],
      [`${indicado}/detalhe`, [xs(240)], [xs(241)]],
      [`${indicado}/origem`, [xs(120)], [xs(121)]],
      [`${indicado}/midiaId`, [xs(40)], [xs(41)]],
      [`${indicado}/ordem`, [3], ['3', null]],
      [C.indicado('sol', xs(41)), [], [{ nome: 'T', ordem: 1 }]],
      [C.jogador(xs(41)), [], [{ nome: 'T', sigilo: 1, criadoEm: AGORA }]],
      [`${C.jogador('bia')}/nome`, [xs(40)], ['']],
      [`${C.jogador('bia')}/nobreza`, [xs(80), null], [xs(81), '', 1]],
      [`${C.convite('CODIGO1')}`, [], [{ jogadorId: xs(41) }, { extra: 1 }, 'bia']],
      [C.midia(xs(41)), [], ['data:image/png;base64,AA']],
      [`${C.palco}/seq`, [], ['1', null]],
      [`${C.palco}/outro`, [], [1]],
      [C.palco, [{ cena: { tipo: 'intervalo', mensagem: xs(240) }, seq: 1, desde: AGORA }], [
        { cena: { tipo: 'intervalo', mensagem: xs(241) }, seq: 1, desde: AGORA },
        { cena: { tipo: 'arcano', arcanoId: xs(41) }, seq: 1, desde: AGORA },
        { cena: { tipo: 'bagunca' }, seq: 1, desde: AGORA },
        { cena: { tipo: 'final', extra: 1 }, seq: 1, desde: AGORA },
        { cena: { arcanoId: 'sol' }, seq: 1, desde: AGORA },
        { seq: 1, desde: AGORA },
        { cena: { tipo: 'final' }, seq: 1 },
      ]],
      [C.revelado('sol'), [{ vencedores: { 'sol-1': true }, em: AGORA }], [
        { em: AGORA },
        { vencedores: { 'sol-1': true } },
        { vencedores: { 'sol-1': true }, em: 1 },
        { vencedores: { 'sol-1': 'sim' }, em: AGORA },
        { vencedores: { 'sol-1': true }, placar: { 'sol-1': -1 }, em: AGORA },
        { vencedores: { 'sol-1': true }, placar: { 'sol-1': 1.25 }, em: AGORA },
        { vencedores: { 'sol-1': true }, primeiras: { 'sol-1': 1.5 }, em: AGORA },
        { vencedores: { 'sol-1': true }, placar: { 'sol-1': 1001 }, em: AGORA },
        { vencedores: { 'sol-1': true }, extra: 1, em: AGORA },
      ]],
      [C.revelado('inventado'), [], [{ vencedores: { x: true }, em: AGORA }]],
      [C.leitura('l'), [{ json: '{}', em: 1 }], [{ json: '', em: 1 }, { json: '{}' }, { em: 1 }, { json: '{}', em: 'hoje' }, { json: '{}', em: 1, extra: 1 }, { json: xs(2_000_001), em: 1 }]],
      [C.leitura(xs(41)), [], [{ json: '{}', em: 1 }]],
    ];
    for (const [caminho, bons, ruins] of tabela) {
      for (const v of bons) await deixa(por(m, caminho, v));
      for (const v of ruins) await nega(por(m, caminho, v)).catch((e: Error) => { throw new Error(`${caminho} aceitou ${JSON.stringify(v).slice(0, 80)}: ${e.message}`); });
    }
  });
  it('quem não é mestre não escreve em nenhum nó do mestre', async () => {
    await fase('cerimonia');
    for (const b of [bia(), estranho(), banco(null)]) {
      for (const c of [C.config, C.arcanos, C.elenco, C.jogadores, C.convites, C.todasIndicacoes, C.indicacoesDe('bia'), C.todosIndicados, `${C.edicao}/midias`, C.midia('m1'), C.todosVotos, C.votosDe('bia'), C.palco, C.revelados, C.presencas, C.presencasDe('caju'), C.reacoes, C.leituras]) {
        await nega(por(b, c, null));
        await nega(por(b, c, { x: 1 }));
      }
    }
  });
  it('a lista de arcanos das regras acompanha src/dados/arcanos.ts', async () => {
    for (const a of ARCANOS) await deixa(por(mestre(), `${C.arcano(a.id)}/titulo`, a.titulo));
    await nega(por(mestre(), `${C.arcano('inventado')}/titulo`, 'x'));
  });
  it('a semente inteira da demonstração cabe nas regras', async () => {
    const ed = (semearDemo() as { edicoes: Record<string, Record<string, unknown>> }).edicoes['2027']!;
    await deixa(gravar(mestre(), { [C.config]: ed.config, [C.elenco]: ed.elenco, [C.convites]: ed.convites, [C.todosIndicados]: ed.indicados }));
  });
});
