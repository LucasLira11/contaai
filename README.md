# ContaAI

App web pessoal: você tira a foto do prato e ele estima calorias e macros (proteína, carboidrato, gordura), com faixa mínimo–máximo. Usa o Gemini pela cota gratuita, roda na Vercel (plano Hobby) e guarda o histórico só no seu navegador. Custo: zero.

## 1. Chave grátis do Gemini

1. Acesse <https://aistudio.google.com/apikey> com sua conta Google.
2. Clique em **Create API key** e copie a chave.
3. **Não ative faturamento** no projeto. Sem faturamento, a chave fica no free tier e nunca gera cobrança (ao estourar a cota você recebe erro 429, e o app mostra "cota esgotada").

O modelo padrão é `gemini-3.5-flash-lite` (Flash-Lite com visão, no free tier). Para usar outro, defina `GEMINI_MODEL` (ex.: `gemini-3.6-flash`, se estiver no free tier da sua conta). Os limites de cada modelo aparecem em AI Studio → *Rate limits*. A cota diária renova à meia-noite do horário do Pacífico.

> Observação: no free tier, o Google pode usar o conteúdo enviado para melhorar os produtos dele. Não mande fotos que você não queira compartilhar.

## 2. Rodar local

Requer Node 20 ou mais novo.

```bash
npm install
```

```bash
cp .env.example .env.local
```

Edite `.env.local` e preencha `GEMINI_API_KEY` e `APP_PASSCODE` (um código longo que só você sabe).

```bash
npm run dev
```

Abra <http://localhost:3000>. Na primeira vez a tela pede o código (`APP_PASSCODE`); ele fica salvo no navegador.

Testes e build:

```bash
npm test
```

```bash
npm run build
```

## 3. Deploy na Vercel

1. Crie uma conta grátis em <https://vercel.com> (plano Hobby) usando o GitHub.
2. **Add New → Project**, importe o repositório `contaai`. O framework (Next.js) é detectado sozinho.
3. Antes de clicar em Deploy, abra **Environment Variables** e adicione:
   - `GEMINI_API_KEY`: a chave do passo 1
   - `APP_PASSCODE`: seu código de acesso
   - `GEMINI_MODEL`: opcional (padrão `gemini-3.5-flash-lite`)
4. Clique em **Deploy**. Se mudar uma variável depois, faça **Redeploy** para ela valer.

Sem `APP_PASSCODE` a rota recusa tudo: ninguém consegue gastar sua cota pela URL pública.

## 4. Instalar no celular

- **Android (Chrome):** abra a URL da Vercel, menu ⋮ → **Instalar app** (ou "Adicionar à tela inicial").
- **iPhone (Safari):** abra a URL, botão Compartilhar → **Adicionar à Tela de Início**.

## Como funciona

- A foto é reduzida no navegador assim que é escolhida (máx. 1024 px, JPEG, até ~900 KB), então fotos enormes da galeria (48 MP, 20+ MB) funcionam. Fotos HEIC são convertidas no próprio aparelho quando o navegador não as abre (Chrome no Android).
- `POST /api/analyze` confere o header `x-passcode`, valida tipo (JPEG/PNG/WebP, pela assinatura do arquivo) e tamanho (máx. 4 MB) e chama o Gemini com saída estruturada (JSON schema). A chave nunca vai para o navegador.
- Ao editar a porção de um item, kcal e macros são recalculados proporcionalmente, sem nova chamada.
- Se o app errar um alimento (ex.: confundir frango com peixe), use **Algo errado? Corrigir**: ele reanalisa a mesma foto com a sua correção (gasta 1 análise da cota). Escrever o alimento no campo de texto antes de analisar também evita o erro.
- "Câmera" abre a câmera direto; "Galeria" abre as fotos salvas.
- O contador "X de Y análises hoje" (topo da tela) conta cada análise e correção feitas neste aparelho e zera junto com a cota do Gemini (meia-noite do Pacífico, 5h em Brasília). Fica amarelo a partir de 80% e vermelho quando a cota acaba. Toque em **limite** para colocar o número de pedidos por dia (RPD) do seu modelo, que aparece em AI Studio → Rate limits. O número oficial é sempre o do AI Studio.
- O histórico (últimos 30 dias, com miniatura) fica no `localStorage` do aparelho. Limpar os dados do navegador apaga o histórico.

## Estrutura

```
app/page.tsx                 página única (estado e orquestração)
app/api/analyze/route.ts     rota que chama o Gemini
components/                  UploadCard, ResultadoPrato, ItemEditavel, HistoricoDia, PasscodeGate
lib/nutricao.ts              cálculos puros (recalcular, somar, faixa)
lib/validacao.ts             validação do JSON do modelo e do tipo de imagem
lib/historico.ts             histórico tipado em localStorage
lib/imagem.ts                redimensionamento via canvas
lib/gemini.ts                prompt, schema e chamada ao Gemini (só servidor)
lib/__tests__/               testes (Vitest)
```
