# RPG Awards 2026: documento de design

Premiação anual dos RPGs de um grupo de amigos, com cara de Game Awards e alma de tarô. Site estático (GitHub Pages) + Firebase Realtime Database. Público: 5 a 20 jogadores brasileiros, no celular e no desktop. Todo texto de interface em português do Brasil.

## Decisão do dono: a pré-indicação é um PERÍODO, não um processo

**Esta seção vale mais que qualquer outro texto, inclusive o briefing que você recebeu.** Onde o briefing falar em "pular", "avançar", "concluir", "limite de indicações" ou "continuar de onde parei" na fase de indicações, vale o que está aqui.

As indicações ficam abertas por **duas ou três semanas**. A pessoa joga uma sessão, lembra de algo, abre o site no celular, anota e sai. Volta dias depois e anota mais. Não existe "terminar".

- **As indicações moram no verso da carta.** Numa categoria a pessoa anota várias seguidas, e a página nunca cresce nem a caixa sai do lugar: não há lista na página. O bilhete se dobra, voa até a estrela, a carta grande vira e o nome aparece à tinta no verso, com os outros, a mais nova primeiro ("há 5 dias"). O verso rola por dentro e tem editar e apagar; editar abre na própria caixa. Um botão na beira da carta vira de volta para a arte. Quem volta vê a arte um instante e a carta vira sozinha; se a pessoa virar, vale a vontade dela. No celular e em janela baixa, a carta pequena vira e mostra a conta, e um toque traz a carta grande para o meio da tela, já virando (`src/salas/indicacao/CartaDaSala.tsx`).
- **Caderno (`/caderno`, também acessível do mapa e das salas):** todas as minhas indicações do período, por categoria e por data, com edição ali mesmo e categorias ainda vazias como convite. É a tela de quem volta.
- **Anotar rápido:** do mapa ou do caderno, escrever primeiro e escolher a categoria depois, em menos de 15 segundos no celular. Depois de uma sessão, é por aqui que se entra.
- **Sem limite por padrão** (`config.maxIndicacoes: 0`). O mestre pode pôr um limite. O ranking conta pessoas distintas, então indicar muito não distorce.
- **Sem linguagem de conclusão:** nada de "faltam 7", "concluído", passo a passo, avanço automático ou cobrança. Depois de enviar, a pessoa continua na sala, vê a indicação nova no verso da carta e pode somar outra, ir a uma vizinha ou sair. Estrela com uma indicação acende; com mais, ganha brilho e pequenas companheiras (`useViagem().quantas(id)`). O dragão ainda surge conforme acendem, como prêmio, nunca como tarefa. O mapa com todas acesas continua convidando a somar.
- **O relógio cria expectativa, não cobrança.** Quanto falta para fechar está sempre à vista, com frases que mudam conforme a hora chega (`src/casca/espera.ts`). Longe, ele é pequeno e a frase é calma; só nas últimas horas cresce. Ver "O calendário".
- **Quem volta é reconhecido:** "Você já anotou 9 indicações. Aconteceu algo desde a última sessão?"
- **O Elenco nasce das indicações:** o mestre só cadastra as campanhas. Nome de personagem ou NPC escrito à mão entra no Elenco (`ItemElenco.daMesa`), com um id que sai do nome e da campanha: duas pessoas que escrevem o mesmo nome caem no mesmo item. Os outros passam a achá-lo e indicá-lo com um toque **na mesma categoria**: a busca só oferece personagens e NPCs já indicados ali (`citados/{arcano}/{id}`, pedido do grupo em 25/12/2026). Escrever um nome que já existe em outra categoria cai no mesmo item. Aparecem só o nome e a campanha, nunca quem indicou. A mesa do mestre, aberta, acerta a lista com as indicações (`useEspelhoDosCitados`). Nas cenas (`momento`), o que se oferece é a própria cena (ver a sala de indicação). Se as regras publicadas forem antigas, a indicação segue como texto.
- **O Oráculo roda várias vezes.** O mestre pode ler no meio do período. Ao reabrir uma leitura, as indicações novas entram em "a conferir" e dá para agrupar **só as novas**, sem perder juntadas, nomes e separações feitas à mão. Indicação editada depois da leitura é sinalizada; apagada sai do grupo.
- **O mestre acompanha o período:** indicações por dia, quem ainda não apareceu, últimas que chegaram, e uma mensagem pronta de lembrete para o grupo.

A votação também é um período com ida e volta (voto trocável até fechar), mas ali existe "faltam tantas", porque cada arcano pede um voto (primeira e segunda escolha).

## Decisão do dono: da mais boba à mais séria

As categorias vão da zoeira ao que importa, para o suspense crescer: Personagem mais anime abre, e Melhor NPC, vilão, personagem e campanha fecham. É **a mesma ordem em todo lugar** (mapa, caderno, votação, cerimônia, salão): `ORDEM` em `src/dados/arcanos.ts`. Na direção, o mestre ainda pode trocar a ordem da noite.

## Decisão do dono: campanhas fixas e de 2 a 6 cartas

As campanhas da edição são poucas e já estão definidas. O mestre as cadastra no Elenco antes de tudo, porque três regras partem delas (`src/nucleo/regras.ts`):

- **Toda indicação e todo indicado vêm de uma campanha.** Quem é do Elenco já traz a dele; nos outros casos o site pergunta, e não aceita sem resposta. Com o Elenco sem campanhas, não pergunta.
- **Melhor campanha não recebe indicação** (`alvo: 'campanha'`): todas concorrem. Cada uma é uma carta com o mesmo id, que a mesa do mestre mantém igual ao Elenco (`useEspelhoDasCampanhas`). Nas indicações, a estrela já vem acesa e a sala mostra as campanhas, sem formulário.
- **De 2 a 6 cartas por categoria na votação, nunca mais.** O Oráculo sugere até seis e avisa quando a última vaga está empatada. Fora disso o site avisa o mestre, mas não o impede de abrir a votação.

## Decisão do dono: primeira e segunda escolha

Cada pessoa dá **duas escolhas por categoria: a primeira vale 1 ponto, a segunda vale 0,5**. É para ficar mais competitivo: as segundas viram resultados.

- **Um voto, duas cartas.** As duas escolhas são gravadas juntas (`{ primeira, segunda, em }`) num só gesto de selar. Nunca iguais.
- **As duas são obrigatórias na tela** quando a categoria tem duas cartas ou mais. Com uma só, pede só a primeira. O banco não sabe contar cartas, então lá a segunda é opcional; `votoInteiro()` em `nucleo/dados.ts` diz se o voto está completo.
- **Quem vence é quem soma mais pontos.** Empate em pontos vai para o mestre decidir, com o número de primeiras escolhas à vista como ajuda. O site não desempata sozinho.
- **Se o mestre apagar uma carta já votada:** quem a tinha em primeiro vota de novo; quem a tinha em segundo só escolhe outra segunda. A categoria volta a ser pendente para eles, a sala diz o que houve, e a escolha que continua na mesa vale até a pessoa selar de novo.
- **Lacres:** ouro na primeira, prata na segunda. Cor nunca é o único sinal: sempre há "1ª" e "2ª".
- **Texto:** "1ª escolha, 1 ponto" e "2ª escolha, meio ponto". Placar com vírgula: "3,5 pontos" (`emPontos()`). "Pontos" são pontos, "votos" são pessoas; nunca misturar.

## Decisão do dono: as 21 categorias

Também vale mais que qualquer outro texto. As categorias são as do grupo, com o humor dele (`src/dados/arcanos.ts`). **Não reescreva, não suavize, não "corrija".**

- **22 categorias em 23 cartas.** São os 22 arcanos maiores mais o Três de Copas (`copas`, Melhor Grupo). `eremita` é a carta de reserva: começa com `ativo: false` e o mestre liga se quiser. Melhor Grupo e Melhor Campanha já vêm definidas do Elenco: ninguém indica nelas, só vota. Nada na interface pode contar 22 fixo: use `useArcanos()` (só as ativas). O dragão se completa quando todas as **ativas** acendem.
- **Título claro, piada embaixo.** O dono pediu menos nome-piada, para o grupo saber o que indicar. O `titulo` diz o que é ("Maior desastre") e o nome antigo virou o `subtitulo` ("Prêmio Titanic."). Nem toda categoria tem subtítulo. `Categoria Shiki` fica com o nome.
- **`convite` é a instrução:** em uma frase, o que vale indicar e quem pode (personagem jogável, NPC, os dois). Aparece sempre que a pessoa vai indicar, também no caderno. `pergunta` é a da votação.
- **Na cerimônia** o título entra, uma pausa, e o subtítulo cai como piada. Fora da carta, que só leva o título.
- **O contraste é a graça:** gravura de Doré, tipografia solene e "Morreu feião". A interface segura a cara séria; quem faz a piada é o texto. Nada de emoji, fonte engraçada ou som de desenho animado.
- **Alvo `figura`:** alguém da história, personagem de jogador ou NPC. A busca do Elenco oferece os dois tipos (`tipos={['personagem', 'npc']}`).

## Decisão do dono: a corte

A mesa é uma corte de brincadeira, e cada jogador tem um **título de nobreza** (`Jogador.nobreza`, opcional: "Duquesa Lígia da Casa Penumbra"). Alguns já trazem o nome dentro, outros não: ao chamar alguém, use `anunciar`, que junta o nome só quando falta.

- **Portal:** o título vem impresso na carta da pessoa, e a saudação usa o título.
- **Cerimônia:** na `antessala`, cada chegada é anunciada como por um arauto, com o título por extenso e o sigilo. É um dos momentos mais divertidos da noite: um por vez, com fila quando chegam vários juntos.
- **Resto do site:** listas e avisos usam `nome`, que é curto. Sem título, tudo funciona só com o nome.
- Quem edita é o mestre. **Nomes e títulos reais nunca entram no código, no repositório nem na demonstração:** vivem no banco, e a mesa inteira pode ser colada de uma vez em Jogadores.

## Ideia central: a noite que avança

O prêmio inteiro acontece **ao longo de uma única noite**. Cada fase do evento é uma hora do céu, igual para todo mundo, e o site muda de cor, música e clima quando chega a data marcada.

| Fase (`Fase`) | Hora (`Hora`) | O que se faz | Clima |
|---|---|---|---|
| `vespera` | `vespera` | esperar abrir | azul de fim de tarde, quieto |
| `indicacoes` | `crepusculo` | sussurrar indicações | ameixa, romã, damasco; quente e conspiratório |
| `montagem` | `noite` | esperar o mestre montar a votação | violeta fundo, as primeiras estrelas |
| `votacao` | `meianoite` | ler as cartas e votar | ultramar, lápis-lazúli, prata |
| `apuracao` | `lobo` | esperar o resultado | verde profundo, neblina, silêncio tenso |
| `cerimonia` | `aurora` | assistir à revelação ao vivo | petróleo virando brasa e ouro |
| `encerrado` | `dia` | visitar os vencedores | **amanhece**: o site fica claro pela primeira vez |

### O calendário

Seis datas viram a noite sozinhas (`config/agenda`, `src/nucleo/agenda.ts`): indicações abrem e fecham, votação começa e termina, cerimônia começa e termina. A fase não é gravada: sai das datas e da hora do servidor, igual para todos, e as regras do banco conferem as mesmas datas. O mestre pode adiantar uma virada; isso só reescreve a data. Data vazia espera por ele.

- **Travessia:** dentro da fase, o céu já anda em direção à hora seguinte (`caminhoDoCeu`), e corre no último minuto.
- **Frases por distância:** uma para cada fase e para cada faixa, de "semana que vem" a "últimos instantes". Quanto mais perto, mais curta.
- **Dez segundos finais** na tela de todos, em qualquer sala: é o prelúdio da virada. Quem está escrevendo, ou com um voto sem lacre, vê só um número pequeno no alto. O fim da cerimônia chega sem contagem.
- **A cerimônia não é cortada no meio:** se a hora de terminar chega com a revelação em curso, a mesa do mestre aberta estende o fim sozinha.

### As viradas

Cada troca de fase é uma cena de cerca de trinta segundos, com desenho e música próprios (`src/virada`, `src/som/virada`). O roteiro (`roteiro.ts`) é um só para os olhos e os ouvidos: marcas em segundos a partir do zero, com o andamento da peça. O céu de sempre fica por baixo e obedece à cena (`ceu.reger`); por cima, um canvas desenha o ato.

| Ato | Chega a | O que acontece |
|---|---|---|
| `acender` | crepúsculo | o sol cai e o dragão se acende da cauda ao olho, uma nota por estrela |
| `recolher` | noite | os sussurros sobem do chão, viram luz e se fecham num maço de cartas |
| `badalar` | meia-noite | doze badaladas; cada uma acende uma casa do zodíaco e dá cartas às estrelas |
| `selar` | hora do lobo | o fogo se fecha num lacre, o dragão se apaga, e no silêncio um lobo uiva |
| `romper` | aurora | a luz rompe a serra, o fogo corre o dragão e o olho se abre |
| `amanhecer` | dia | o sol sobe, o dragão voa em volta dele, chove ouro |
| `voltar` | qualquer uma, para trás | o céu se recolhe, sem festa |

- **O título é cantado:** cada sílaba acende numa nota do motivo do prêmio. As cinco notas soam em toda virada; a sexta, que resolve, só no amanhecer. A frase inteira já aparece apagada, para ninguém ler palavra pela metade.
- **O último quadro é o mapa:** o dragão do ato para onde o do mapa está, e a sala volta por baixo dele.
- **Quem perdeu vê depois:** aba escondida ou visita mais tarde abre a virada na chegada, com contagem se foi há pouco.
- **Ensaio** na mesa do mestre, em Visão geral: toca só naquele aparelho.
- **Bancada** (`bancada.html`, só em desenvolvimento): `virada.em('votacao', 4.2)` congela qualquer instante.

## O lugar: o Dragão

O hub é um mapa celeste com uma constelação de dragão de 23 estrelas. Cada estrela é uma categoria, e cada categoria é uma carta do tarô: os 22 arcanos maiores e o Três de Copas. Elas seguem o corpo do dragão da mais boba, na ponta da cauda, à mais séria, no olho (`lugar`). O número da carta (`numero`) é o do tarô e não diz a ordem. Indicar ou votar **acende** a estrela; estrelas acesas vizinhas ganham a linha que as liga; quanto mais estrelas, mais a gravura do dragão aparece atrás. Todas acesas revelam o dragão inteiro.

Entrar numa categoria é voar até a estrela; a carta nasce dela. Terminar e seguir é viajar pela linha até a próxima. De uma estrela a outra a câmera recua, viaja e chega; ela nunca pula.

**As estrelas são um instrumento.** Passar por uma toca uma nota do acorde que a música está tocando naquele instante (`som.estrela`, `src/som/musica/afinacao.ts`), mais aguda quanto mais alta ela estiver; clicar abre o acorde inteiro, e passar pelas linhas faz soar a corda. Nenhuma nota pode sair do acorde. Há um segredo para quem toca com atenção.

## O baralho

23 cartas próprias. Ilustrações: **gravuras de Gustave Doré** (domínio público), todas do mesmo artista para o baralho ser um só. Cada carta é impressa em **duas tintas** (`papel` e `tinta`, ver `src/dados/arcanos.ts`), como serigrafia, mais um `realce` metálico na moldura. O baralho é colorido; não é preto com dourado. Proporção 7:12.

A carta é o objeto memorável do site. É nela que a ousadia é gasta: inclina com o ponteiro, tem folha metálica que responde à luz, vira, embaralha, é selada. O resto fica quieto em volta.

## Tipografia

- **Grenze Gotisch** (`--fonte-titulo`): títulos, nomes de arcano, números. Só em 26px ou mais. Peso 400 a 500. Nunca em caixa alta.
- **Alegreya** (`--fonte-texto`): leitura, perguntas, descrições. Mínimo 17px no corpo.
- **Alegreya Sans** (`--fonte-ui`): botões, campos, rótulos, tabelas. Mínimo 15px.

Escala e cores: `src/estilo/tokens.css`. Use sempre os tokens semânticos; eles mudam com `data-hora` em `<html>`, inclusive para o modo claro do `dia`.

## Regras de gosto

- Proibido: rótulo em CAIXA ALTA espaçada acima de títulos; `→` em botões; metadados separados por `·`; travessão em texto de interface; monoespaçada decorativa; grade de cartões cinza arredondados iguais; brilho roxo neon genérico; emoji na interface (desenhe sigilos em SVG); palavra isolada em itálico/cor no título.
- Movimento: um momento orquestrado por tela, e resposta física ao toque (inclinar, virar, selar). Nada de fade-and-slide-up em cada bloco. Transições usam mola (`motion`), não `ease` linear.
- Texto: verbos simples, frase com inicial maiúscula só no começo, tom de quem mestra uma mesa. A mística está nas imagens e nos verbos (sussurrar, selar, revelar), nunca em frase confusa. O botão diz o que acontece e o aviso depois usa o mesmo verbo ("Selar voto" vira "Voto selado").
- Erro diz o que houve e como resolver. Tela vazia convida a agir.
- Áreas do mestre são ferramentas: densas, claras, rápidas, com o mesmo material visual e sem teatro.

## Piso de qualidade

- Celular primeiro (360px) até ultrawide. Alvos de toque de 44px. Sem rolagem horizontal. Usar `dvh` e `env(safe-area-inset-*)`.
- Teclado completo, foco visível, leitor de tela com nomes úteis; contraste AA no texto.
- Menos movimento: troca voos e viradas por fusões curtas, sem perder informação. O aparelho dá o palpite e a pessoa decide no balão do som (`src/ui/movimento.ts`). No React, `useMovimentoReduzido()`; no CSS, `:root[data-movimento='menos'] { … }`, nunca a consulta de mídia.
- 60fps em notebook com vídeo integrado: animar só `transform`/`opacity`; nada de `filter: blur` animado em áreas grandes; o céu tem qualidade adaptativa.
- Primeira pintura leve: JS inicial abaixo de 200KB gzip; Firebase, mestre, oráculo e cerimônia em `import()`. Imagens AVIF em vários tamanhos, com cor/miniatura embutida enquanto carregam e pré-carga da próxima.
- Som só depois do primeiro gesto, com controle sempre visível.

## Módulos

### 1. Portal (`/` e `/c/:codigo`)
Cada jogador recebe um link pessoal com código. Sem senha e sem conta. O link mostra a carta dele esperando na mesa; tocar vira a carta com o nome e entra. Sem link: campo para o código. A demonstração só se abre pela entrada do mestre (`/mestre`); nela, o portal deixa escolher quem ser.

### 2. Abóbada (`/ceu`)
O mapa do dragão, com arrastar, zoom, inércia e teclado. No centro da atenção, uma frase da fase e uma ação ("Continuar de onde parei"). Mostra o progresso como estrelas, nunca como barra. Na fase de indicações, a ação principal é "Anotar uma indicação" e a segunda é "Abrir meu caderno"; "Continuar em..." é só da votação.

**A carta do dia** (`src/sorte`): uma carta e um d20 por dia para cada jogador, com um presságio, e a sorte da mesa inteira. Sai do dia e de quem é, então é igual em qualquer aparelho. O dado de cada um só aparece para a mesa depois que a pessoa abre a carta; até lá fica um "?". É o motivo pequeno de voltar todo dia. Nada de agenda, notificação ou serviço de fora como gancho.

### 3. Sussurros: pré-indicação (`/arcano/:id` na fase `indicacoes`)
Sala de ida e volta (ver a decisão no topo): minhas indicações desta categoria à vista e espaço para somar outra. O formulário é uma conversa curta que muda com o `alvo` do arcano: escolher do **Elenco** com busca, ou escrever um nome novo, dizendo a campanha e, se a categoria aceitar os dois, se é personagem de jogador ou NPC. Campos: `texto` e `campanhaId` (obrigatórios) e `motivo`. Nas cenas (`momento`) é só isso: não se pergunta quem estava nem se sugere nome (pedido do grupo em 25/12/2026). A escolha rápida mostra as cenas já indicadas ali (`cenas/{arcano}/{id}`): texto e campanha, nunca quem nem o porquê. As de antes disso entraram também, por decisão do dono; a mesa do mestre acerta a lista; `quem` só vem de indicações antigas e da anotação rápida. O que vier do Elenco guarda `elencoIds`, para os dados empilharem. Enviar transforma o texto num bilhete que sobe e acende a estrela. Dá para editar e apagar enquanto o período durar.

### 4. Leitura: votação (`/arcano/:id` na fase `votacao`)
Os indicados são cartas distribuídas viradas para baixo que se revelam em sequência. Tocar traz a carta para perto, com detalhe. **Segurar para selar** imprime o lacre de cera. Primeira e segunda escolha por arcano (ver a decisão no topo), trocáveis até a fase fechar. Depois, viaja para a próxima estrela pendente.

### 5. Revelação: cerimônia ao vivo (`/cerimonia`)
Todos veem a mesma cena, comandada pelo mestre em `cerimonia/palco`. Cenas: `antessala` (quem já chegou, contagem), `abertura`, `arcano`, `indicados`, `suspense` (eclipse, batimento), `revelacao` (a carta vencedora vira), `intervalo`, `final` (dragão completo, amanhece). Quem chega no meio cai no estado atual, sem rever a animação. Jogadores mandam faíscas que aparecem para todos.

### 6. Salão (`/salao`)
Galeria dos vencedores, de dia. Cada vencedor pode ser baixado como imagem de carta.

### 7. Mesa do mestre (`/mestre/*`)
Fases, categorias, elenco, jogadores e convites, indicações, oráculo, indicados, apuração, direção da cerimônia, relatório.

### 8. Oráculo
Agrupa as indicações de texto livre que falam da mesma coisa. Três caminhos com o **mesmo formato de resultado**: (a) agrupamento local por semelhança, sempre disponível; (b) Claude pela API com a chave do mestre, que fica só na memória da aba; (c) copiar o pedido, colar em qualquer IA e colar a resposta de volta. Regra inviolável, conferida em código: **toda indicação aparece em exatamente um grupo**; o que a IA esquecer ou duplicar vai para "a conferir". A IA sugere, o mestre decide: juntar, separar, renomear, promover a indicado. O texto das indicações é dado, nunca instrução. O relatório é uma página bonita e imprimível, com ranking por número de **pessoas distintas**, fusões explicadas e dúvidas.

## Sigilo

- Votos: só o dono e o mestre leem. O painel do mestre mostra totais, não quem votou em quem.
- Indicados ficam ocultos para jogadores até `votacao`.
- O vencedor só chega ao banco no instante da revelação (`cerimonia/revelados`), então ninguém descobre abrindo o inspetor.

## Técnica

Vite, React 19, TypeScript, `motion`, `zustand`, `wouter` (rotas por hash, por causa do Pages), WebGL2 escrito à mão no céu, Web Audio generativo. Backend atrás de `Armazem` (`src/nucleo/armazem/tipos.ts`) com duas implementações: `demo` (localStorage + BroadcastChannel, funciona entre abas) e `firebase`. Sem variáveis `VITE_FIREBASE_*`, o site sobe em demonstração.

### Dados (Realtime Database)
`admins/{uid}: true` (só pelo console do Firebase) e, dentro de `edicoes/2027/`:

| Caminho | Quem lê | Quem escreve |
|---|---|---|
| `config` | todos | mestre |
| `arcanos/{id}` (sobrescritas) | todos | mestre |
| `elenco/{id}` | jogadores | mestre |
| `cenas/{arcano}/{id}` | jogadores | mestre, e jogadores durante as indicações (só acrescentam) |
| `citados/{arcano}/{id}` | jogadores | mestre, e jogadores durante as indicações (só acrescentam) |
| `jogadores/{id}` | jogadores | mestre; o dono muda só `sigilo` |
| `convites/{codigo}` | quem souber o código | mestre |
| `sessoes/{uid}` | dono, mestre | dono, com código válido |
| `indicacoes/{jogadorId}/{arcanoId}/{id}` | dono, mestre | dono em `indicacoes` |
| `indicados/{arcanoId}/{id}` | mestre; jogadores a partir de `votacao` | mestre |
| `midias/{id}` e `midias/{id}-p` (cheia e leve) | jogadores | mestre |
| `votos/{jogadorId}/{arcanoId}` | dono, mestre | dono em `votacao`, duas cartas existentes e diferentes |
| `cerimonia/palco`, `cerimonia/revelados` | jogadores | mestre |
| `cerimonia/presenca/{jogadorId}/{conexao}` | jogadores | dono |
| `cerimonia/reacoes/{jogadorId}` | jogadores | dono |
| `oraculo` (leituras; `desempates` e `roteiro` da noite) | mestre | mestre |

Sem vetores no banco: use objetos com chave.

### Imagens das cartas
O mestre enquadra a imagem na própria carta (`src/mestre/enquadrar.tsx`), uma a uma ou várias de uma vez. O navegador dele grava duas versões em WebP: a leve, de uns 240 px, que aparece primeiro e serve às miniaturas, e a cheia, de até 800 px e 140 mil caracteres. Uma imagem gravada nunca muda: trocar cria outro id, e por isso cada aparelho baixa uma vez e guarda no IndexedDB (`src/nucleo/midias.ts`).

Por padrão a imagem sai nas duas tintas do arcano. A que mantém as próprias cores leva `#cor` no fim do valor. A mesma figura em outra categoria, ou no Elenco, recebe a imagem junto, a não ser que já tenha outra. O arquivo original fica só no navegador do mestre, para refazer o recorte.
