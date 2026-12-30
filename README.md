# Conta Aqui

Assistente local para controlar e simular investimentos e preparar o Imposto de Renda da família.

- **Carteira:** renda fixa, fundos, previdência, cripto e ativos no exterior, com valor estimado de hoje, alertas e divisão do próximo aporte.
- **Simulador:** compara aplicações já sem imposto, calcula o aporte para uma meta e testa a carteira numa crise.
- **Imposto de Renda:** prepara a declaração anual (IRPF), como um contador faria.

O assistente segue regras fixas e não usa inteligência artificial. Veja `docs/plans/2026-12-25-investimentos-design.md`.

## Investimentos

1. **Cadastre cada investimento** na carteira, com o primeiro aporte. Cripto e exterior pedem a quantidade.
2. **Clique em "Atualizar cotações"** para buscar CDI, Selic, IPCA, poupança e dólar no Banco Central e o preço das criptos no CoinGecko.
3. **Informe à mão** o saldo de fundos e previdência e o preço em dólar dos ativos no exterior, na página de cada um.
4. **Defina metas** por tipo de investimento para receber a sugestão do próximo aporte.

Como o app calcula:

- **Renda fixa:** taxa contratada sobre o histórico do Banco Central. É o valor "na curva": numa venda antecipada, o preço de mercado pode ser outro. Um "Saldo informado" corrige a estimativa.
- **Prefixado e juro do IPCA+:** contam dias corridos sobre 365. Nos meses sem IPCA publicado, vale o ritmo dos últimos 12 meses.
- **Resgate:** sai do aporte mais antigo. Em cripto e exterior vale o custo médio.
- **Imposto:** estimado só na renda fixa (IOF e tabela regressiva, isento ou 5%). Fundos, previdência, cripto e exterior aparecem antes do imposto.
- **LCI, LCA, CRI e CRA:** o Congresso aprovou 5% para títulos emitidos a partir de 2027, mas em 25/12/2026 a publicação da lei não estava confirmada. Por isso o imposto é escolhido em cada título.
- **FGC:** o alerta soma produtos garantidos pelo nome da instituição. O app não sabe quais bancos são do mesmo conglomerado e trata a carteira como de um só CPF.

Ainda não há ações e fundos imobiliários brasileiros, nem envio da carteira para os bens da declaração.

## Imposto de Renda

A parte do IRPF organiza informes e recibos, calcula o imposto nos modelos completo e simplificado, aponta riscos de malha fina e gera um roteiro do que digitar em cada ficha do programa da Receita Federal.

O app orienta e calcula. Ele não envia nada à Receita: a entrega continua sendo feita no programa oficial do IRPF ou no site "Meu Imposto de Renda".

## Situação atual

A primeira versão está pronta, seguindo o plano em `docs/plans/2026-10-05-conta-aqui-implementacao.md`.

| Parte | Situação |
|---|---|
| Motor fiscal: cálculo, regras de 2025 e 2026, alertas, roteiro, formulários | Pronto e testado |
| Banco de dados, análise e backup | Pronto e testado |
| API do servidor, protegida para atender só este computador | Pronta e testada |
| Telas no navegador | Prontas, com teste ponta a ponta |
| Comparação com uma declaração real da família | A fazer, manual (tarefa 11 do plano) |

Antes de confiar nos números para entregar uma declaração, faça a comparação da tarefa 11: lance uma declaração que a família já entregou e confira se o app chega ao mesmo imposto.

## Requisitos

- macOS, Linux ou Windows com Node.js 26. O desenvolvimento usa o Node 26.0. Com Docker, o Node não é necessário.
- npm, que vem com o Node.
- Nada de banco de dados externo: o SQLite roda dentro do próprio app.

Para conferir a versão do Node:

```bash
node -v
```

## Instalação

```bash
cd "conta aqui"
npm install
```

O `npm install` também roda `nuxt prepare`, que gera a pasta `.nuxt` com as configurações de tipos. Se ela não aparecer, rode à mão:

```bash
npx nuxt prepare
```

## Testes

Os testes não usam os dados reais da família. Os do banco rodam num SQLite em memória.

```bash
npm test             # motor fiscal e banco (Vitest)
npm run test:watch   # o mesmo, rodando de novo a cada alteração
npm run typecheck    # tipos do app, do servidor, do motor e dos testes
```

Para rodar só uma parte:

```bash
npx vitest run tests/fiscal/calculo.test.ts
npx vitest run tests/server
```

O teste no navegador sobe o app com um banco separado, `data/e2e.sqlite`, apagado a cada execução. Pare o `npm run dev` antes de rodá-lo, porque o Nuxt não deixa dois servidores de desenvolvimento rodarem na mesma pasta:

```bash
npx playwright install chromium   # só na primeira vez
npm run test:e2e
```

Rode `npm test` e `npm run typecheck` antes de cada commit. O Vitest não confere tipos, então um erro de tipo pode passar nos testes.

## Uso no dia a dia

### Iniciar

```bash
npm run dev
```

Abra http://127.0.0.1:3000. O servidor só atende o próprio computador, nunca a rede.

Rode sempre a partir da pasta do projeto, porque as migrações do banco são lidas de `server/db/migracoes`.

Para uma versão otimizada, sem recarregamento automático:

```bash
npm run build
npm run start
```

### Com Docker

Dispensa instalar o Node. Com o Docker aberto, rode na pasta do projeto:

```bash
docker compose up -d --build   # inicia e, depois de mudar o código, atualiza
docker compose logs -f         # mostra as mensagens do app
docker compose down            # para o app, sem apagar os dados
```

Abra http://127.0.0.1:3000. O app volta sozinho quando o Docker abre, até você rodar `docker compose down`.

O contêiner usa a mesma pasta `data/` do `npm run dev`. **Não rode os dois ao mesmo tempo:** dois processos em sistemas diferentes no mesmo arquivo SQLite podem corromper o banco. Pelo mesmo motivo, pare o contêiner antes de restaurar um backup.

Se a porta 3000 estiver ocupada, escolha outra:

```bash
CONTA_AQUI_PORTA=3200 docker compose up -d
```

A porta é publicada só em 127.0.0.1. Não tire esse endereço do `compose.yaml`: sem ele, o Docker abre o app para a rede. No Linux, a pasta `data/` precisa pertencer ao usuário de UID 1000, que é o do contêiner.

### Passo a passo

1. **Cadastre as pessoas da família** na aba Imposto de Renda, inclusive quem vai ser dependente.
2. **Crie a declaração** de cada titular e do ano-calendário. Os bens do ano anterior entram sozinhos, com o saldo final do ano passado como saldo inicial.
3. **Adicione os dependentes** de cada declaração. Uma pessoa só pode estar em uma declaração por ano.
4. **Lance os documentos** pelos formulários guiados. As dicas apontam o quadro e a linha do informe de rendimentos. Valores aceitam o formato brasileiro, como `1.234,56` ou `5.000`.
5. **Atualize os bens e direitos** com o saldo em 31 de dezembro.
6. **Abra o resultado.** Ele mostra os alertas, a comparação entre os modelos completo e simplificado e o roteiro ficha por ficha.
7. **Preencha o programa da Receita** seguindo o roteiro e confira se o programa chegou aos mesmos valores do resumo.

## Seus dados

Tudo fica num arquivo no seu computador: `data/conta-aqui.sqlite`. A pasta `data/` está fora do Git, porque contém CPFs e rendimentos. Só o botão "Atualizar cotações" usa a internet, e ele envia apenas os códigos das taxas e das moedas, nunca quantidades, valores ou CPFs.

O servidor só escuta em 127.0.0.1 e recusa pedidos com outro endereço ou escritas vindas de outros sites. Assim, uma página maliciosa aberta no navegador não consegue ler nem alterar os dados.

- **Backup:** use o link "Baixar backup" no painel. Ele gera uma cópia com a data no nome. Guarde em local seguro.
- **Restaurar:** pare o app e apague `data/conta-aqui.sqlite-wal` e `data/conta-aqui.sqlite-shm`, se existirem. Depois copie o arquivo de backup para `data/conta-aqui.sqlite` e inicie de novo. Sem apagar esses dois arquivos, o SQLite pode misturar dados antigos com o backup.
- **Outro arquivo de banco:** a variável `CONTA_AQUI_DB` troca o caminho, como o teste no navegador faz.

```bash
CONTA_AQUI_DB=data/teste-manual.sqlite npm run dev
```

## O que o app cobre

**Rendimentos**

- Salário, aposentadoria e pró-labore, pelo informe de rendimentos.
- Trabalho autônomo e aluguel recebidos de pessoa física, com carnê-leão.
- Rendimentos isentos: lucros e dividendos, poupança, LCI, LCA, parcela isenta de aposentado e outros.
- Tributação exclusiva: aplicações financeiras, PLR e juros sobre capital próprio.
- Resultado mensal em bolsa: operações comuns, day-trade e fundos imobiliários.
- Venda de bens, com lembrete para apurar no programa GCAP da Receita.

**Deduções do modelo completo**

- Previdência oficial.
- PGBL até 12% dos rendimentos tributáveis, só para quem contribui para a previdência oficial ou é aposentado ou pensionista.
- Dependentes.
- Educação, com o limite anual por pessoa.
- Saúde, descontando reembolsos.
- Pensão alimentícia judicial.

**Regras por ano**

- **2025**, declaração entregue em 2026: conferido com a tabela publicada pela Receita.
- **2026**, declaração entregue em 2027: segue a Lei 15.270/2025, com redução do imposto para quem recebe até R$ 88.200 por ano, desconto simplificado de até R$ 17.640 e aviso de tributação mínima de altas rendas. Fica marcado como pendente até a Receita publicar o programa do IRPF 2027.

**Alertas de malha fina**

- **Bloqueantes:** CPF inválido, pessoa em duas declarações do mesmo ano, filho acima da idade limite, lançamento de quem não está na declaração, reembolso maior que o valor pago.
- **Avisos:** carnê-leão não pago, lucro em bolsa sem DARF, venda com ganho, PGBL que não pode ser deduzido, patrimônio crescendo mais que os recursos do ano, rendimentos de dependentes, renda dos pais dependentes, altas rendas.

## Limitações conhecidas

- O app não calcula a tributação mínima de altas rendas. Ele só avisa quando a renda pode passar do limite.
- O ganho de capital é só registrado. A apuração fica com o programa GCAP da Receita.
- A renda variável é informada mês a mês, a partir do relatório da corretora. O app não calcula DARF nem compensa prejuízos.
- O PGBL pago para dependente de até 16 anos sem renda própria ainda não é deduzido, embora a Receita aceite.
- Leitura automática de PDF e acompanhamento mensal ficaram para uma versão futura.

## Como o projeto é organizado

```
conta aqui/
├── shared/investimentos/ motor da carteira, do simulador e do assistente, também puro
├── shared/fiscal/        motor fiscal em TypeScript puro, sem Nuxt nem banco
│   └── regras/           um arquivo de regras por ano-calendário
├── server/
│   ├── api/              rotas da API, finas
│   ├── db/               esquema do banco, cliente e migrações
│   ├── middleware/       proteção para atender só este computador
│   ├── repositorio/      leitura e gravação, testáveis sem o servidor
│   └── utils/            banco único e tratamento de erros das rotas
├── app/                  telas Vue
├── tests/
│   ├── fiscal/           testes do motor fiscal
│   ├── investimentos/    testes da carteira e do simulador
│   ├── server/           testes do banco, com SQLite em memória
│   └── e2e/              teste no navegador (Playwright)
└── docs/plans/           design e plano de implementação
```

**Tecnologias:** Nuxt 4, Vue 3, SQLite com better-sqlite3, Drizzle ORM, Zod 4, Vitest e Playwright.

**Convenções:**

- **Dinheiro é sempre inteiro em centavos.** `reais(1234.56)` vira `123456`. Toda multiplicação por taxa passa por `percentual`, que faz a conta em inteiros para não errar centavos.
- **O motor fiscal não depende de Nuxt nem do banco.** Ele recebe uma declaração e devolve cálculo, alertas e roteiro.
- **Código, mensagens e testes em português.**

## Atualizar as regras de um ano novo

1. Copie o arquivo do ano mais recente em `shared/fiscal/regras/` para o novo ano.
2. Atualize os valores com as regras publicadas pela Receita e liste as fontes no campo `fontes`.
3. Registre o novo arquivo em `shared/fiscal/regras/index.ts`.
4. Rode `npm test`. O teste de continuidade da tabela pega erros de digitação de 1 centavo.
5. Só depois de conferir tudo, mude `pendenteVerificacao` para `false`.

## Documentação

- `docs/plans/2026-10-05-conta-aqui-design.md`: o design aprovado, com objetivo, escopo e decisões.
- `docs/plans/2026-10-05-conta-aqui-implementacao.md`: o plano de implementação, tarefa por tarefa, com o código de cada uma.

## Aviso

O Conta Aqui organiza e calcula, mas não substitui a conferência final no programa oficial da Receita Federal nem a orientação de um contador em casos complexos. Guarde os comprovantes por 5 anos.
# conta_aqui
