# Colocar no ar, do zero

Este guia leva o site da demonstração até o endereço público, com o banco de dados de verdade. Não precisa saber programar. Siga na ordem: alguns passos dependem do anterior.

Você vai usar dois serviços gratuitos:

- **GitHub Pages** hospeda as páginas, em `https://velithozy.github.io/rpg-awards/`.
- **Firebase** guarda jogadores, votos e a cerimônia ao vivo.

Os nomes de menu estão em inglês, como na documentação do Firebase. Se o seu console estiver em português, eles aparecem traduzidos no mesmo lugar.

## O que o plano grátis cobre

O Firebase começa no plano **Spark**, que não pede cartão. Limites conferidos em dezembro de 2026 na [página de preços](https://firebase.google.com/pricing):

| Recurso | Limite grátis | O que isso quer dizer aqui |
|---|---|---|
| Conexões ao mesmo tempo | 100 | Cada aba aberta conta uma. Vinte pessoas com celular e computador usam 40. |
| Espaço no banco | 1 GB | Textos quase não ocupam. Cada retrato tem no máximo 90 KB. |
| Dados baixados | 10 GB por mês | Um grupo de 20 pessoas fica muito abaixo disso. |
| Pessoas ativas no mês | 50 mil | Sobra. |

Se um limite estourar, nada é cobrado: o serviço para até o mês virar. Você só sai do plano grátis se escolher mudar.

## 1. Criar o projeto

1. Entre em [console.firebase.google.com](https://console.firebase.google.com/) com a conta Google que será a do mestre.
2. Crie um projeto. O nome pode ser `rpg-awards`. O Firebase monta um identificador único, parecido com `rpg-awards-4f2a1`; guarde esse identificador.
3. O assistente oferece o Gemini e o Google Analytics. O site não usa nenhum dos dois, pode desligar.

## 2. Ligar a entrada de jogadores e do mestre

1. No menu lateral, abra **Security > Authentication** e comece a configuração.
2. Na aba **Sign-in method**, ative **Anonymous** e salve. É assim que o link do convite funciona sem senha.
3. Na mesma aba, ative **Google**. O Firebase pede um e-mail de suporte; escolha o seu e salve. É assim que o mestre entra.
4. Na aba **Settings**, abra **Authorized domains** e adicione `velithozy.github.io`. Escreva só isso, sem `https://` e sem `/rpg-awards`.

Vai testar no próprio computador com o banco de verdade? Adicione também `localhost`. Projetos novos não trazem esse domínio liberado. Tire quando terminar.

## 3. Criar o banco de dados

1. No menu lateral, abra **Databases & Storage > Realtime Database**. Cuidado para não entrar em *Firestore*, que é outro banco.
2. Clique em **Create database**.
3. Escolha o local. O Firebase oferece Estados Unidos, Bélgica e Cingapura; dos três, os **Estados Unidos (`us-central1`)** ficam mais perto do Brasil. O local não pode ser trocado depois.
4. Escolha o modo bloqueado (**Locked mode**). O modo de teste deixa qualquer pessoa ler e apagar tudo.

No alto da tela aparece o endereço do banco, parecido com `https://rpg-awards-4f2a1-default-rtdb.firebaseio.com`. Copie: é o `DATABASE_URL` do passo 5.

## 4. Publicar as regras de segurança

As regras são o que impede um curioso de ler os votos ou votar duas vezes. **Sem elas o site não funciona**, porque o banco nasce bloqueado.

1. Abra o arquivo [`database.rules.json`](../database.rules.json) deste repositório e copie tudo.
2. No Firebase, dentro do Realtime Database, abra a aba **Rules**.
3. Apague o que estiver lá, cole o conteúdo e clique em **Publish**.

Sempre que esse arquivo mudar no repositório, repita este passo: publicar o site não publica as regras.

<details>
<summary>Prefere o terminal?</summary>

```bash
npx firebase-tools login
npx firebase-tools deploy --only database --project SEU-IDENTIFICADOR
```

</details>

## 5. Pegar os cinco valores do projeto

Faça este passo **depois** de criar o banco, para o endereço dele já vir junto.

1. Na página inicial do projeto, clique no ícone de Web (`</>`) para registrar um aplicativo. O apelido pode ser `site`. Não precisa marcar o Firebase Hosting.
2. Aparece um trecho de código com `firebaseConfig`. Cada linha corresponde a uma variável do site:

| No Firebase | No site |
|---|---|
| `apiKey` | `VITE_FIREBASE_API_KEY` |
| `authDomain` | `VITE_FIREBASE_AUTH_DOMAIN` |
| `databaseURL` | `VITE_FIREBASE_DATABASE_URL` |
| `projectId` | `VITE_FIREBASE_PROJECT_ID` |
| `appId` | `VITE_FIREBASE_APP_ID` |

Se `databaseURL` não aparecer, use o endereço que você copiou no passo 3. Para ver o trecho de novo, abra as configurações do projeto (**Project settings**) e procure o cartão **Your apps**.

Esses valores não são segredo. Eles vão dentro do site e qualquer visitante consegue vê-los. Quem protege os dados são as regras do passo 4.

## 6. Contar os valores ao GitHub

**Pela página:** no repositório, abra **Settings > Secrets and variables > Actions**, vá na aba **Variables** e use **New repository variable** para criar as cinco. Use a aba *Variables*, não a *Secrets*: a publicação só lê a primeira.

**Pelo terminal**, com o [GitHub CLI](https://cli.github.com/):

```bash
gh variable set VITE_FIREBASE_API_KEY      --repo VelithOzy/rpg-awards --body "..."
gh variable set VITE_FIREBASE_AUTH_DOMAIN  --repo VelithOzy/rpg-awards --body "..."
gh variable set VITE_FIREBASE_DATABASE_URL --repo VelithOzy/rpg-awards --body "..."
gh variable set VITE_FIREBASE_PROJECT_ID   --repo VelithOzy/rpg-awards --body "..."
gh variable set VITE_FIREBASE_APP_ID       --repo VelithOzy/rpg-awards --body "..."
```

## 7. Ligar o GitHub Pages e publicar

1. No repositório, abra **Settings > Pages**. Em **Source**, escolha **GitHub Actions**.
2. Abra a aba **Actions**, escolha **Publicar** e clique em **Run workflow**. Depois disso, cada envio para `main` publica sozinho.
3. Espere o sinal verde e abra `https://velithozy.github.io/rpg-awards/`.

Mudou uma variável do passo 6? Rode **Publicar** de novo. Os valores entram no site na hora em que ele é construído.

## 8. Virar mestre

Ninguém vira mestre pelo site, de propósito. Quem nomeia é o dono do Firebase:

1. Abra `https://velithozy.github.io/rpg-awards/#/mestre` e entre com o Google.
2. O Firebase agora conhece a sua conta. Para achar o código dela, abra **Security > Authentication**, aba **Users**, e copie o **User UID** da sua linha. Se a própria página do mestre já mostrar o código, copie de lá.
3. Em **Realtime Database**, aba **Data**, passe o mouse sobre a raiz do banco, clique em **+** e crie:
   - chave `admins`; dentro dela, clique em **+** de novo;
   - chave igual ao seu UID, valor `true`.

   O resultado precisa ficar assim, com `true` sem aspas:

   ```json
   { "admins": { "o-seu-uid": true } }
   ```

4. Volte à aba do site. A mesa do mestre abre sozinha em poucos segundos; se não abrir, recarregue.

Para dividir a mesa com outra pessoa, repita com o UID dela.

## 9. Preparar a edição

Um banco vazio já conta como véspera, então não é preciso criar nada à mão. Pela mesa do mestre:

1. Confira o título. Salvar cria a configuração. O limite de indicações por categoria já vem desligado, porque o período dura semanas; ligue só se fizer falta.
2. Cadastre o elenco, **começando pelas campanhas**: toda indicação vem de uma delas, e elas já concorrem em Melhor campanha. Em Elenco, "Colar uma lista" aceita uma por linha. Personagens e NPCs não precisam ser cadastrados: cada nome novo que alguém indica entra no Elenco sozinho, e os outros passam a achá-lo na busca daquela categoria, sem saber quem indicou.
3. Cadastre os jogadores. Cada um ganha um link pessoal; mande em conversa particular.
4. Preencha o **Calendário**, em Visão geral: quando as indicações abrem e fecham, quando a votação começa e termina, quando a cerimônia começa e termina. Duas ou três semanas de indicações dão tempo de acontecer mais uma sessão, e uns dias entre fechar as indicações e abrir a votação dão tempo de montar as cartas.
5. Daí em diante o site muda de fase sozinho, na hora marcada, para todos ao mesmo tempo. Dá para mudar qualquer data depois ou adiantar uma virada pelo botão "Avançar agora".

Peça a todos que **guardem o link**. Ele vale do começo ao fim e abre em qualquer aparelho. No iPhone, o Safari pode apagar os dados de sites sem visita há mais de uma semana; quem ficar esse tempo longe só precisa abrir o link de novo, e tudo o que escreveu estará lá.

## 10. Testar antes de convidar

- [ ] Crie um jogador chamado Teste e abra o link dele numa janela anônima. A carta com o nome aparece.
- [ ] Com as indicações abertas, envie uma. Ela aparece na mesa do mestre na hora.
- [ ] Avance até a votação e vote como Teste. Cada categoria pede duas cartas: a primeira vale 1 ponto e a segunda vale meio ponto.
- [ ] Troque o convite do Teste na mesa. A janela anônima sai na hora.
- [ ] Ensaie a cerimônia e depois zere.
- [ ] Apague o jogador Teste. Vai junto tudo o que ele mandou.

## Se algo der errado

| O que aparece | O que fazer |
|---|---|
| O site abre em demonstração | As variáveis do passo 6 não chegaram. Confira os nomes, veja se estão em *Variables* e rode **Publicar** de novo. |
| "Faltam variáveis do Firebase" | A mensagem no console do navegador diz quais. Cadastre e publique de novo. |
| "Este endereço não está autorizado" | Falta o domínio do passo 2, item 4. |
| "A entrada por convite está desligada" | Falta ativar **Anonymous**, no passo 2. |
| "O banco recusou esta ação" | As regras do passo 4 não foram publicadas, a fase mudou, ou o convite foi trocado. |
| A mesa do mestre pede para publicar as regras | O site novo precisa das regras novas. O aviso copia o texto e abre a página certa do Firebase: cole por cima do que está lá e publique. |
| O mestre entra, mas a mesa não abre | Confira o UID em `admins` e se o valor é `true`, sem aspas. |
| O navegador bloqueou a janela do Google | Permita pop-ups para o site e toque de novo. |

## Cuidar dos dados

- **Cópia de segurança:** em **Realtime Database**, aba **Data**, o menu de três pontos exporta tudo num arquivo JSON. Faça uma antes da votação e outra depois da cerimônia.
- **Convite vazou:** troque o convite do jogador na mesa. O link antigo para de valer na hora, inclusive para quem já tinha entrado.
- **Quem vê os votos:** só o próprio jogador e o mestre. A mesa mostra totais, mas o dono do Firebase consegue abrir o banco e ver cada voto. Se isso importa para o grupo, avise.

## O que as regras garantem

As regras vivem em `database.rules.json` e são testadas contra o emulador oficial em `tests/regras/`. Em resumo:

- Tudo é negado, menos o que está escrito.
- Mestre é quem tem `admins/{uid}` igual a `true`. Nenhuma tela escreve ali.
- Entrar exige o código exato. Não há como listar convites.
- O acesso vale enquanto o código existir e apontar para o mesmo jogador.
- Cada um escreve só no próprio nome e só na fase certa. O voto traz a primeira e a segunda escolha, em cartas que existem naquela categoria e nunca na mesma.
- Nas indicações, um jogador pode acrescentar personagem ou NPC ao Elenco, só o nome e a campanha, e marcar em que categoria um nome já foi indicado, e mostrar a cena que indicou (texto e campanha), sem dizer por quem. Mudar ou apagar é só com o mestre.
- Indicados ficam escondidos até a votação, e o vencedor só chega ao banco na hora da revelação.

Uma coisa elas não conseguem fazer: contar. Por isso o banco aceita um voto só com a primeira escolha, que é o certo quando a categoria tem uma carta só; quem cobra a segunda é o site, e a mesa mostra quem ficou com voto pela metade. Do mesmo jeito, se o mestre ligar um limite de indicações por categoria, quem cobra é o site, não o banco. Alguém com conhecimento técnico poderia mandar indicações a mais em nome próprio. Isso não infla o resultado, porque o relatório conta pessoas distintas, e a pessoa ou você podem apagá-las.

## Rodar com os emuladores

Para mexer no código sem tocar no banco de verdade (precisa de Java 25 ou mais novo):

```bash
npm run test:rules
```

Para abrir o site contra os emuladores, crie `.env.local` com quaisquer valores nas cinco variáveis e `VITE_FIREBASE_EMULADOR=1`. Use `demo-rpg-awards` como `PROJECT_ID` e `https://demo-rpg-awards-default-rtdb.firebaseio.com` como `DATABASE_URL`. Depois:

```bash
npx firebase-tools emulators:start --project demo-rpg-awards
npm run dev
```
