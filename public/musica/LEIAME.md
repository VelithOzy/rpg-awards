# Suas próprias músicas

O site já tem música: ela é composta na hora pelo navegador, muda com a fase do evento e não pesa nada para baixar. Se preferir uma faixa sua em algum momento da noite, siga os três passos.

1. **Ponha o arquivo nesta pasta** (`public/musica/`). Use `.mp3` ou `.m4a`, que tocam em qualquer celular. O `.ogg` não toca em iPhones mais antigos.
2. **Diga onde ele entra**, no arquivo `src/som/faixas.ts`:

   ```ts
   export const FAIXAS = {
     crepusculo: 'taverna.mp3',
     triunfo: 'vitoria.mp3',
   };
   ```

   Mantenha o resto da linha como está; mude só o que fica entre as chaves.
3. **Publique o site** como sempre.

| Nome | Quando toca |
|---|---|
| `vespera` | antes de abrir as indicações |
| `crepusculo` | indicações |
| `meianoite` | votação |
| `lobo` | apuração |
| `aurora` | cerimônia, entre uma revelação e outra |
| `suspense` | cerimônia, antes de revelar o vencedor |
| `triunfo` | cerimônia, depois de revelar |
| `dia` | salão dos vencedores |

Bom saber:

- O que não estiver na lista continua com a música do site. Se o arquivo não abrir, ela volta sozinha.
- A faixa repete enquanto a fase durar, e o fim se mistura ao começo por 5 segundos. Prefira músicas sem começo ou final bruscos, com 2 minutos ou mais.
- Tamanho: até uns 5 MB por faixa (cerca de 4 minutos a 160 kbps). Cada pessoa baixa a faixa da fase em que está.
- O volume é reduzido para ficar perto do da música do site, porque gravações prontas costumam ser bem mais altas. Se ainda assim ficar diferente, ajuste o volume do arquivo.
- Os efeitos (carta, lacre, sino) continuam. Eles são afinados na nota da música original da fase, então podem soar um pouco fora do tom da sua faixa.
- O suspense tem duração livre: quem revela é o mestre. Escolha para ele algo que aguente repetir.
- O site e o repositório são públicos. Use só músicas suas ou com licença que permita publicar.
