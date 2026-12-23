# RPG Awards 2027

A premiação anual dos RPGs de um grupo de amigos. Vinte e um prêmios, cada um numa carta do tarô, e uma noite que avança do entardecer ao amanhecer conforme o evento anda.

Cada pessoa entra por um link pessoal, sussurra indicações, vota segurando o lacre de cera e assiste à revelação ao vivo, na mesma hora que todo mundo.

**No ar:** <https://velithozy.github.io/rpg-awards/>

Na votação, cada pessoa escolhe duas cartas por categoria: a primeira vale 1 ponto e a segunda vale meio ponto. Vence quem somar mais pontos, e as segundas escolhas podem virar o resultado. Empate em pontos fica para o mestre decidir.

## Rodar no seu computador

Precisa do [Node.js](https://nodejs.org/) 24.

```bash
npm install
npm run dev
```

Sem configurar nada, o site sobe em **modo demonstração**: um grupo inventado, com um ano de campanhas, indicados e votos. Os dados ficam só no seu navegador e se sincronizam entre abas, então dá para abrir a mesa do mestre (`#/mestre`) numa aba e um jogador em outra.

Com o Firebase configurado, os jogadores só veem o prêmio de verdade. A demonstração continua na entrada do mestre (`#/mestre`), numa aba à parte, com botões para ver cada fase e quanto falta para a seguinte.

Convites da demonstração: `LIGIA2027`, `BIA2027`, `CAJU2027`, `DUDU2027`, `IRIS2027`, `NANDO2027`, `TOMAS2027`. Lígia votou em parte das categorias; Dudu ainda não fez nada. Na apuração há um empate, uma categoria sem votos e quatro que viram com as segundas escolhas.

| Comando | O que faz |
|---|---|
| `npm run dev` | Site com recarga automática |
| `npm run typecheck` | Confere os tipos |
| `npm test` | Testes de unidade |
| `npm run test:rules` | Regras do banco e a API inteira contra o emulador do Firebase (precisa de Java 25 ou mais novo) |
| `npm run build` | Gera o site em `dist/` |
| `npm run arte` | Refaz as imagens das cartas |

## Colocar no ar

O site é estático e fica no GitHub Pages. Os dados ficam no Firebase, dentro do plano grátis. O passo a passo, do projeto vazio ao primeiro convite, está em **[docs/FIREBASE.md](docs/FIREBASE.md)**.

Depois de configurado, cada envio para `main` confere tipos, testes e regras, constrói e publica. Pull requests passam pela mesma conferência, sem publicar.

## Por dentro

| Pasta | O que tem |
|---|---|
| `src/nucleo/` | Tipos, sessão, leituras (`dados.ts`) e gravações (`api.ts`). As telas não montam caminhos do banco. |
| `src/nucleo/armazem/` | O banco por trás de uma interface só: `demo` (navegador) ou `firebase`. |
| `src/dados/` | Os 22 arcanos, a constelação, a arte e a semente da demonstração. |
| `src/ceu/` | O céu em WebGL. |
| `src/som/` | Música e efeitos gerados na hora, com Web Audio. |
| `src/carta/` | A carta, em todas as telas. |
| `src/salas/` | Portal, abóbada, caderno, indicação, votação, cerimônia e salão. |
| `src/mestre/` | A mesa do mestre e o Oráculo. |
| `database.rules.json` | Quem pode ler e escrever o quê. |
| `tests/` | Testes de unidade e das regras. |

O conceito, as regras de gosto e o desenho dos dados estão em [docs/DESIGN.md](docs/DESIGN.md).

## Créditos

As cartas usam gravuras de Gustave Doré, em domínio público. As fontes são Grenze Gotisch, Alegreya e Alegreya Sans, sob licença SIL Open Font.
