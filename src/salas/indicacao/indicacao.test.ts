import { describe, expect, it } from 'vitest';
import { ARCANOS } from '@/dados/arcanos';
import { semearDemo } from '@/dados/demo';
import type { Indicacao, ItemElenco } from '@/nucleo/tipos';
import { acharCitados, palpitar } from '../caderno/palpites';
import { batizar, comAMesa, daCategoria, deduzirCampanha, emBranco, juntarNomes, mesmaCoisa, nomesNovos, oQueFalta, paraNova, reabrir, reconhecer, semIdDaMesa, semSumidos } from './modelo';
import { haQuanto, nomeDoDia } from './quando';
import { falaDe } from './falas';

const ed = (semearDemo() as any).edicoes['2027'];
const elenco: ItemElenco[] = Object.entries<any>(ed.elenco).map(([id, v]) => ({ ...v, id }));
const item = (id: string) => elenco.find((i) => i.id === id)!;
const escolha = (id: string) => ({ id, nome: item(id).nome, tipo: item(id).tipo });

describe('formulário', () => {
  it('guarda id e campanha de quem veio do Elenco', () => {
    const n = paraNova({ ...emBranco(), pontas: [escolha('npc-neide'), null] }, 'um', elenco);
    expect(n).toEqual({ texto: 'Dona Neide do Pastel', campanhaId: 'camp-neon', elencoIds: { 'npc-neide': true } });
  });
  it('a campanha indicada é a própria campanha', () => {
    expect(paraNova({ ...emBranco(), pontas: [escolha('camp-sal'), null] }, 'um', elenco).campanhaId).toBe('camp-sal');
  });
  it('não deduz campanha de gente de mesas diferentes, nem por cima da escolha à mão', () => {
    expect(deduzirCampanha([escolha('pers-nix'), escolha('pers-vex')], elenco)).toBe('');
    const e = { ...emBranco(), texto: 'x y', gente: [escolha('pers-nix')], campanhaTocada: true, campanhaId: '' };
    expect(paraNova(e, 'momento', elenco).campanhaId).toBeUndefined();
  });
  it('dupla junta as duas pontas', () => {
    const e = { ...emBranco(), pontas: [escolha('pers-brisa'), { nome: 'o mastro' }] as any };
    expect(paraNova(e, 'dupla', elenco)).toMatchObject({ texto: 'Brisa Marenco e o mastro', elencoIds: { 'pers-brisa': true } });
    expect(oQueFalta({ ...e, pontas: [e.pontas[0], null] }, 'dupla', elenco)?.campo).toBe('ponta1');
  });
  it('toda indicação precisa de uma campanha que existe', () => {
    const cena = { ...emBranco(), texto: 'o plano deu errado' };
    expect(oQueFalta(cena, 'momento', elenco)?.campo).toBe('campanha');
    expect(oQueFalta({ ...cena, gente: [escolha('pers-nix')] }, 'momento', elenco)).toBeNull();
    expect(oQueFalta({ ...cena, campanhaTocada: true, campanhaId: 'camp-sal' }, 'momento', elenco)).toBeNull();
    expect(oQueFalta({ ...cena, campanhaTocada: true, campanhaId: 'sumiu' }, 'momento', elenco)?.campo).toBe('campanha');
    // Jogador não é de uma campanha só: também precisa dizer.
    expect(oQueFalta({ ...emBranco(), pontas: [escolha('jog-caju'), null] }, 'um', elenco)?.campo).toBe('campanha');
    // Campanha apagada do Elenco, com o personagem dela ainda lá.
    const orfaos = elenco.filter((i) => i.tipo !== 'campanha' || i.id === 'camp-neon');
    expect(oQueFalta({ ...cena, gente: [escolha('pers-nix')] }, 'momento', orfaos)?.campo).toBe('campanha');
    expect(oQueFalta(cena, 'momento', [])).toBeNull();
  });
  it('jogador que o mestre não repetiu no Elenco aparece na busca e é gravado só pelo nome', () => {
    const mesa = [{ id: 'j1', nome: 'Bia Valadares' }, { id: 'j2', nome: 'Zeca' }];
    const de = (...a: Parameters<typeof comAMesa>) => comAMesa(...a).filter((i) => i.tipo === 'jogador').map((i) => i.nome);
    expect(de([], mesa)).toEqual(['Bia Valadares', 'Zeca']);
    expect(de([{ id: 'e1', tipo: 'jogador', nome: 'bia valadares' }], mesa)).toEqual(['bia valadares', 'Zeca']);
    expect(de([], mesa, [{ nome: 'Zeca' }, null])).toEqual(['Bia Valadares']);
    // O banco recusa em `elencoIds` um id que não esteja no Elenco.
    const e = semIdDaMesa(comAMesa([], mesa)[1]!);
    expect(paraNova({ ...emBranco(), pontas: [e, null] }, 'um', elenco)).toEqual({ texto: 'Zeca' });
    expect(semIdDaMesa(escolha('npc-neide'))).toEqual(escolha('npc-neide'));
  });
  it('nomes demais não passam do limite do banco nem cortam no meio', () => {
    const j = juntarNomes(Array.from({ length: 20 }, (_, i) => ({ nome: `Fulano de Tal ${i}` })));
    expect(j.length).toBeLessThanOrEqual(120);
    expect(j).toMatch(/Tal \d+$/);
  });
  it('reabrir e salvar sem mexer não muda nenhuma indicação da semente', () => {
    let n = 0;
    for (const porArcano of Object.values<any>(ed.indicacoes))
      for (const [arcanoId, m] of Object.entries<any>(porArcano))
        for (const i of Object.values<Indicacao>(m)) {
          const { escrita, forma } = reabrir(i, ARCANOS.find((a) => a.id === arcanoId)!.alvo, elenco);
          const volta = paraNova(escrita, forma, elenco);
          // Quem veio só por id ganha o nome em `quem`; o resto volta igual.
          expect(mesmaCoisa({ ...volta, quem: '' }, { ...i, quem: '' })).toBe(true);
          if (i.quem) expect(volta.quem).toContain(i.quem);
          n++;
        }
    expect(n).toBeGreaterThan(80);
  });
  it('id que saiu do Elenco continua na indicação', () => {
    const i = { texto: 'Fulano', elencoIds: { sumiu: true as const } };
    const { escrita, forma } = reabrir(i, 'npc', elenco);
    expect(paraNova(escrita, forma, elenco).elencoIds).toEqual({ sumiu: true });
  });
  it('quem o mestre tirou da lista volta a ser nome escrito à mão, e a indicação segue', () => {
    const e = { ...emBranco(), pontas: [escolha('npc-neide'), escolha('pers-nix')] as any, gente: [escolha('npc-neide')], campanhaId: 'camp-neon', campanhaTocada: true };
    const sem = elenco.filter((i) => i.id !== 'npc-neide');
    const solta = { nome: 'Dona Neide do Pastel', tipo: 'npc' };
    expect(semSumidos(e, sem)).toMatchObject({ pontas: [solta, escolha('pers-nix')], gente: [solta] });
    expect(paraNova(semSumidos(e, sem), 'dupla', sem).elencoIds).toEqual({ 'pers-nix': true });
    expect(nomesNovos(semSumidos(e, sem), 'dupla', 'dupla', sem)).toMatchObject([{ ponta: 0, novo: true, item: { nome: 'Dona Neide do Pastel' } }]);
    // Todo mundo lá, ou Elenco ainda chegando: nada muda.
    expect(semSumidos(e, elenco)).toBe(e);
    expect(semSumidos(e, [])).toBe(e);
  });
  it('todo arcano tem exemplo próprio', () => {
    expect(new Set(ARCANOS.map((a) => falaDe(a.id).exemplo)).size).toBe(ARCANOS.length);
  });
});

describe('nomes que nascem das indicações', () => {
  const com = (nome: string, extra = {}) => ({ ...emBranco(), pontas: [{ nome, ...extra }, null] as any, campanhaId: 'camp-sal', campanhaTocada: true });
  it('nome novo vira item do Elenco, com a campanha e o tipo da categoria', () => {
    const [n] = nomesNovos(com('Zé do Bar'), 'um', 'npc', elenco);
    expect(n).toMatchObject({ ponta: 0, novo: true, item: { tipo: 'npc', nome: 'Zé do Bar', campanhaId: 'camp-sal', daMesa: true } });
    expect(n!.item.id).toMatch(/^nome-[a-z0-9]{4,}$/);
  });
  it('o mesmo nome escrito de outro jeito é a mesma figura, e em outra campanha é outra', () => {
    const id = (nome: string, campanhaId = 'camp-sal') => nomesNovos({ ...com(nome), campanhaId }, 'um', 'npc', elenco)[0]!.item.id;
    expect(id('  zé  do BAR ')).toBe(id('Ze do Bar'));
    expect(id('Zé do Bar', 'camp-neon')).not.toBe(id('Zé do Bar'));
    expect(new Set(['Rei Aldo', 'Rei Aldo I', 'Rei Aldo II', 'Rei Aldo III', 'Rei Aldo X', 'Rei Aldo XX'].map((n) => id(n))).size).toBe(6);
    expect(id('Grommooo')).toBe(id('Gromo'));
  });
  it('quem já está no Elenco é reconhecido, seja do tipo que for', () => {
    const e = { ...com('dona neide do pastel'), campanhaId: 'camp-neon' };
    expect(nomesNovos(e, 'um', 'personagem', elenco)).toEqual([{ ponta: 0, novo: false, item: item('npc-neide') }]);
    expect(paraNova(batizar(e, nomesNovos(e, 'um', 'personagem', elenco)), 'um', elenco)).toEqual({ texto: 'Dona Neide do Pastel', campanhaId: 'camp-neon', elencoIds: { 'npc-neide': true } });
  });
  it('onde cabe personagem ou NPC, a pessoa diz qual é', () => {
    expect(oQueFalta(com('Zé do Bar'), 'um', elenco, 'figura')?.campo).toBe('tipo0');
    expect(oQueFalta(com('Zé do Bar', { tipo: 'npc' }), 'um', elenco, 'figura')).toBeNull();
    expect(oQueFalta(com('Zé do Bar'), 'um', elenco, 'npc')).toBeNull();
    const par = { ...com('Zé do Bar', { tipo: 'npc' }), pontas: [{ nome: 'Zé do Bar', tipo: 'npc' }, { nome: 'Rosa' }] as any };
    expect(oQueFalta(par, 'dupla', elenco, 'dupla')?.campo).toBe('tipo1');
  });
  it('jogador, cena, frase comprida e falta de campanha não viram nome', () => {
    expect(nomesNovos(com('Zeca', { tipo: 'jogador' }), 'um', 'jogador', elenco)).toEqual([]);
    expect(nomesNovos({ ...com('x'), texto: 'A ponte caiu' }, 'momento', 'momento', elenco)).toEqual([]);
    expect(nomesNovos(com('o cara que vendeu a mesma ponte duas vezes para a mesma pessoa no mesmo dia'), 'um', 'npc', elenco)).toEqual([]);
    expect(nomesNovos({ ...com('Zé do Bar'), campanhaId: '' }, 'um', 'npc', elenco)).toEqual([]);
    expect(oQueFalta(com('o cara que vendeu a mesma ponte duas vezes para a mesma pessoa no mesmo dia'), 'um', elenco, 'figura')).toBeNull();
  });
  it('um nome que veio da mesa só é citado por inteiro ou pelo nome próprio', () => {
    const mesa: ItemElenco[] = [{ id: 'n1', tipo: 'npc', nome: 'Guarda do pedágio', campanhaId: 'c', daMesa: true }, { id: 'n2', tipo: 'npc', nome: 'Aldo Ventura', campanhaId: 'c', daMesa: true }];
    expect(acharCitados('o guarda da torre dormiu', mesa)).toEqual([]);
    expect(acharCitados('o guarda do pedágio dormiu e o Aldo riu', mesa).map((i) => i.id)).toEqual(['n1', 'n2']);
    const rosa: ItemElenco[] = [{ id: 'n3', tipo: 'npc', nome: 'Rosa', campanhaId: 'c', daMesa: true }];
    expect(acharCitados('ele entrou no baile de vestido rosa', rosa)).toEqual([]);
    for (const f of ['ele tirou a Rosa para dançar', 'Rosa caiu da ponte']) expect(acharCitados(f, rosa).map((i) => i.id)).toEqual(['n3']);
  });
});

describe('a busca de cada categoria', () => {
  it('das figuras, só as já indicadas ali; jogadores e campanhas continuam', () => {
    const lista = daCategoria(elenco, new Set(['npc-neide']));
    expect(lista.filter((i) => i.tipo === 'npc' || i.tipo === 'personagem').map((i) => i.id)).toEqual(['npc-neide']);
    for (const tipo of ['jogador', 'campanha']) expect(lista.filter((i) => i.tipo === tipo)).toEqual(elenco.filter((i) => i.tipo === tipo));
  });
  it('na cena, o nome inteiro de quem o Elenco conhece vira essa figura; ambíguo ou desconhecido fica como texto', () => {
    expect(reconhecer({ nome: 'dona neide do PASTEL' }, elenco)).toEqual({ id: 'npc-neide', nome: 'Dona Neide do Pastel', tipo: 'npc' });
    expect(reconhecer({ nome: 'Neide' }, elenco)).toEqual({ nome: 'Neide' });
    expect(reconhecer({ nome: 'Dona Neide do Pastel' }, [...elenco, { ...item('npc-neide'), id: 'gemea' }])).toEqual({ nome: 'Dona Neide do Pastel' });
  });
});

describe('datas', () => {
  const agora = new Date(2026, 11, 23, 10, 0).getTime();
  it('fala como gente', () => {
    expect(haQuanto(agora - 20_000, agora)).toBe('agora mesmo');
    expect(haQuanto(agora - 5 * 60_000, agora)).toBe('há 5 minutos');
    expect(haQuanto(agora - 3_700_000, agora)).toBe('há 1 hora');
    expect(haQuanto(new Date(2026, 11, 22, 23).getTime(), agora)).toBe('ontem');
    expect(haQuanto(new Date(2026, 11, 18, 23).getTime(), agora)).toBe('há 5 dias');
    expect(nomeDoDia(new Date(2026, 11, 16).getTime(), agora)).toBe('Quarta, 16 de dezembro');
  });
});

describe('palpites', () => {
  const ativos = ARCANOS.filter((a) => a.ativo);
  const primeiros = (t: string, n = 4) => palpitar(t, ativos, elenco).arcanos.slice(0, n);
  it.each([
    ['o olavo morreu tropeçando na capa', 'morte'],
    ['o plano deu errado e a taverna explodiu', 'torre'],
    ['Lígia tiltou com o dado', 'lua'],
    ['a luta com o chefe na ponte', 'carro'],
    ['a luta mais difícil, quase morreu todo mundo', 'julgamento'],
    ['o mestre meteu uma regra sem noção', 'roda'],
    ['o mais anime de todos', 'mago'],
    ['Brisa e Corvina se beijaram', 'enamorados'],
    ['a sessão final da Coroa de Sal', 'mundo'],
    ['o vilão mandou flores', 'imperador'],
    ['a nix está muito apelona', 'estrela'],
  ])('%s', (texto, id) => expect(primeiros(texto)).toContain(id));
  it('sem texto não palpita', () => expect(primeiros('  ')).toEqual([]));
  it('acha gente do Elenco por um pedaço do nome, sem acento', () => {
    expect(acharCitados('a doutora sibila e o TONHO', elenco).map((i) => i.id)).toEqual(['pers-sibila', 'pers-tonho']);
    expect(acharCitados('mae-9 mandou lembranças', elenco).map((i) => i.id)).toEqual(['npc-mae9']);
    expect(acharCitados('o rei da festa', elenco)).toEqual([]);
  });
});
