# Kit de interface e carta

Veja tudo funcionando em `npm run dev` e `/vitrine.html` (`#leque?hora=dia`, `#kit`, `#horas`...). A vitrine não entra no build.

**Na raiz do app**, uma vez: `<Avisos />`. Ele serve `avisar()` e `confirmar()`.

## `@/ui`

| Peça | Uso |
|---|---|
| `Botao` | `variante` principal, secundaria (padrão), sutil, perigo; `tamanho` p, m, g; `icone`, `iconeFim`; `gravando`; `largo`. Uma principal por tela. Toca som sozinho. |
| `BotaoIcone` | `icone` e `rotulo` obrigatórios; `comFundo` sobre o céu; `perigo`; `dica` diz o lado. |
| `Campo`, `AreaTexto` | `valor`, `aoMudar(texto)`, `rotulo`, `ajuda`, `erro`, `opcional`; com `maxLength` o contador aparece perto do fim. |
| `Selecao` | `opcoes: {valor, rotulo, grupo?}[]`, `vazio` para a linha sem escolha. |
| `Interruptor` | `ligado`, `aoMudar(bool)`, `rotulo`, `ajuda`. |
| `BuscaElenco` | `itens` de `useElenco()`, `escolhas: {id?, nome, tipo?}[]`, `aoMudar`. `multipla`, `maximo`, `tipos`, `aceitaLivre`. Sem `id` é texto livre. |
| `Folha` | `aberta`, `aoFechar`, `titulo`, `rodape`; `tamanho` p, m, g; `posicao` centro ou lateral. Gaveta no celular. `data-foco-inicial` em quem deve receber o foco. `presa` impede fechar por fora. |
| `confirmar` | `if (await confirmar({ titulo, texto, acao, digitar? }))`. |
| `avisar` | `avisar({ tipo, texto, acao, chave })`. Mesmo verbo do botão: "Selar voto" vira "Voto selado". Devolve um id, para `mudarAviso` e `dispensarAviso`. |
| `Abas` | `abas: {id, rotulo, icone?, conta?}[]`, `atual`, `aoMudar`; `children` é o painel. |
| `Contagem` | `ate` em ms, `rotulo`, `aoAcabar`; `forma="linha"` cabe numa frase; `agora` para a hora do servidor. |
| `Sigilo` | `indice` 0 a 11 (`NOMES_DE_SIGILO`), `tamanho`. |
| `SigiloReacao` | `tipo` de `TipoReacao`. Para canvas: `new Path2D(CAMINHO_REACAO[tipo])` em 24x24, pintado com `'evenodd'`, cor em `COR_REACAO`. |
| `Icone` | `nome` (lista em `NOMES_DE_ICONE`), `tamanho`. Decorativo sem `rotulo`. |
| `Carregando` | `texto`, `tamanho`. |

A chapa com cantos em concha é a classe `ui-chapa`: mude `--chapa` (fundo), `--chapa-borda` e `--r`.

## `@/carta`

As props estão comentadas em `src/carta/contrato.ts`.

- `Carta`: a altura sai da largura. Abaixo de 118px mostra só gravura e número; abaixo de 225px, some a legenda. `vencedora` pinta raios que passam da carta: deixe folga em volta.
- `SegurarParaSelar`: segurar, ou toque curto e outro toque. Se `aoSelar` rejeitar, o botão avisa e volta.
- `LequeDeCartas`: ocupa o pai, então dê altura a ele. No celular deixe o pai ir de borda a borda. Para repetir a distribuição, troque a `key`.
- `EmbaralharMaco`: embaralha enquanto `ativo`, ou por `cortes`.
- `pedirGiroscopio()`: só no iPhone, dentro de um toque da pessoa.

```tsx
// Votação
<LequeDeCartas arcano={arcano} cartas={cartas} selecionada={id} aoSelecionar={setId} selada={meuVoto} aoAbrir={abrir} />
// Cerimônia
<LequeDeCartas key={palco.seq} arcano={arcano} cartas={cartas} interativo={false} vencedoras={vencedores} aoTerminar={fim} />
```

O desenho da moldura, do verso e do lacre sai de `src/carta/arte/gerar.mjs`.
