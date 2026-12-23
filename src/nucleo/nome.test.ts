import { describe, expect, it } from 'vitest';
import { anunciar, ehNome, idDoNome, soaComo } from './nome';

describe('nomes', () => {
  it('nome é curto; cena não é nome', () => {
    for (const n of ['Zé', 'Zé do Bar', 'Lorde Alaric, o Terceiro do Nome', 'R2-D2']) expect(ehNome(n)).toBe(true);
    for (const n of ['', '?!', 'x', 'o cara que vendeu a ponte duas vezes para o mesmo guarda']) expect(ehNome(n)).toBe(false);
  });
  it('o id depende do nome e da campanha, e cabe no banco', () => {
    expect(idDoNome('Zé do Bar', 'c1')).toBe(idDoNome(' ZE DO  BAR!', 'c1'));
    expect(idDoNome('Zé do Bar', 'c2')).not.toBe(idDoNome('Zé do Bar', 'c1'));
    expect(idDoNome('Zé do Mar', 'c1')).not.toBe(idDoNome('Zé do Bar', 'c1'));
    expect(idDoNome('x'.repeat(80), 'y'.repeat(40)).length).toBeLessThanOrEqual(40);
  });
  it('acha o nome escrito quase igual', () => {
    expect(soaComo('Estrad', 'Strahd von Zarovich')).toBe(true);
    expect(soaComo('baltasar', 'Seu Baltazar')).toBe(true);
    expect(soaComo('Zeh do bar', 'Zé do Bar')).toBe(true);
    expect(soaComo('Capitão Nemo', 'Capitão Olavo')).toBe(false);
    for (const [a, b] of [['Rosa', 'Nix'], ['Ana', 'Ane'], ['Guarda', 'Zé do Bar'], ['', 'Zé']]) expect(soaComo(a!, b!)).toBe(false);
  });
  it('anuncia o nome junto quando o título não o diz', () => {
    expect(anunciar({ nome: 'Caju' })).toBe('Caju');
    expect(anunciar({ nome: 'Caju', nobreza: 'Visconde Caju da Casa Dois Uns' })).toBe('Visconde Caju da Casa Dois Uns');
    expect(anunciar({ nome: 'Lígia Moreno', nobreza: 'Duquesa Ligia da Casa Penumbra' })).toBe('Duquesa Ligia da Casa Penumbra');
    expect(anunciar({ nome: 'Dudu', nobreza: 'Barão da Casa Pão de Queijo' })).toBe('Dudu, Barão da Casa Pão de Queijo');
    expect(anunciar({ nome: 'Nando da Silva', nobreza: 'Arquiduque da Casa Queda Livre' })).toBe('Nando da Silva, Arquiduque da Casa Queda Livre');
  });
});
