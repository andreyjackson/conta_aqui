# Conta Aqui: design

Data: 2026-10-05
Status: validado

## Objetivo

App que atua como um contador pessoal para a declaração anual do Imposto de Renda Pessoa Física (IRPF), seguindo a legislação brasileira. Ele organiza documentos, calcula o imposto, compara os modelos simplificado e completo, aponta riscos de malha fina e gera um roteiro do que digitar em cada ficha do programa oficial da Receita.

O app orienta e calcula. O envio da declaração continua sendo feito no programa oficial ou no site "Meu Imposto de Renda".

## Decisões

| Tema | Decisão |
|---|---|
| Público | O usuário e a família, com várias declarações e dependentes compartilhados |
| Rendas cobertas | Salário e aposentadoria, autônomo e carnê-leão, MEI e PJ, investimentos, aluguel e ganho de capital |
| Papel do app | Organizar, calcular e orientar. Sem acompanhamento mensal na primeira versão |
| Plataforma | Web local: roda no computador e abre no navegador |
| Entrada de dados | Formulários guiados agora. Leitura de PDF por IA numa versão futura |
| Stack | Nuxt 3, SQLite com better-sqlite3, Drizzle ORM, Zod e Vitest |

## Arquitetura

Um único projeto Nuxt 3 iniciado com um comando. Os dados ficam num arquivo SQLite local. Backup é a cópia desse arquivo.

Três camadas:

- **Telas**: páginas Vue para cadastrar pessoas, lançar documentos e ver resultados.
- **API interna**: rotas de servidor do Nuxt que leem e gravam no banco. Nada exposto fora da máquina.
- **Motor fiscal**: módulo TypeScript puro, sem dependência de Nuxt ou banco. Recebe uma declaração e devolve imposto, comparação de modelos, alertas e roteiro.

As regras de cada ano-calendário ficam em arquivos de dados separados: tabela progressiva, desconto simplificado, limites de dedução, valor por dependente, isenções e critérios de obrigatoriedade. Um ano novo exige só um arquivo novo de regras.

### Escopo da primeira versão

- Várias pessoas da família, cada uma com declaração anual e dependentes vinculados.
- Rendimentos: salário, aposentadoria, autônomo com carnê-leão, pró-labore, lucros e dividendos de MEI ou PJ, aluguel, investimentos e ganho de capital.
- Deduções: saúde, educação, dependentes, previdência oficial e privada, pensão alimentícia.
- Bens e direitos com saldo do ano anterior e do ano atual.

### Fora de escopo por enquanto

- Leitura automática de PDF por IA.
- Acompanhamento mensal, DARF mensal de renda variável e alertas de prazo.
- Envio da declaração à Receita.
- Acesso remoto ou contas de login.

## Modelo de dados

- **Pessoa**: nome, CPF, data de nascimento, indicadores de doença grave e de idade acima de 65 anos.
- **Declaração**: pessoa e ano-calendário, com status rascunho, revisada ou entregue.
- **Dependente**: vínculo entre pessoa e declaração, com parentesco. O mesmo dependente não pode aparecer em duas declarações do mesmo ano.
- **Fonte pagadora**: empresa, INSS, banco ou pessoa física, com CNPJ ou CPF. Reaproveitada entre anos e familiares.
- **Lançamento**: tabela central. Cada informe, recibo ou rendimento vira um lançamento com tipo, valores, fonte pagadora e beneficiário. Campos específicos ficam numa coluna JSON validada por um esquema Zod por tipo.
- **Bem ou direito**: código da Receita, descrição e saldos em 31 de dezembro dos dois anos. Ao criar a declaração seguinte, o saldo atual vira o saldo anterior.

## Componentes de tela

- **Painel da família**: cada pessoa, status da declaração e valor previsto a pagar ou restituir.
- **Formulários guiados**: um por tipo de documento, na ordem do informe em papel, com dicas de onde achar cada valor.
- **Resultado**: comparação dos modelos, alertas e roteiro de preenchimento por ficha.

Novos tipos de documento entram com um esquema e um formulário, sem nova tabela.

## Fluxo de cálculo

1. A API carrega a declaração com dependentes, lançamentos e bens.
2. Cada lançamento é validado pelo esquema do seu tipo. Erros apontam o formulário a corrigir.
3. O motor carrega as regras do ano e agrupa rendimentos em tributáveis, isentos, de tributação exclusiva e de renda variável.
4. Calcula o imposto no modelo simplificado, com o desconto padrão do ano, e no completo, com as deduções legais dentro dos limites. Subtrai imposto retido e carnê-leão pago.
5. Recomenda o modelo mais vantajoso e mostra a diferença em reais.
6. Gera o roteiro: para cada ficha do programa oficial, o que digitar, campo por campo, na ordem de exibição.

Renda variável: o usuário informa o resultado mensal do relatório da corretora. O app preenche a ficha de renda variável, mas não calcula DARF mensal.

## Alertas e tratamento de erros

**Bloqueantes**

- Mesmo dependente em duas declarações do mesmo ano.
- CPF ou CNPJ inválido.
- Despesa médica sem CPF ou CNPJ do prestador.

**Avisos**

- Aluguel recebido de pessoa física sem carnê-leão pago.
- Variação patrimonial maior que a renda declarada.
- Rendimentos de dependente não informados.

## Atenção legal: reforma do IR

A reforma do IR aprovada em 2025 muda as regras a partir do ano-calendário 2026, com efeito na declaração de 2027. Ela amplia a faixa de isenção, cria a tributação mínima para altas rendas e passa a tributar parte dos lucros e dividendos. O formato do arquivo de regras precisa suportar essas novidades. Todos os valores devem ser conferidos na legislação e nas instruções oficiais da Receita antes da implementação.

## Testes

- **Testes por regra** no Vitest: faixas da tabela, teto do desconto simplificado, limite de educação, isenção de aposentadoria acima de 65 anos e demais regras.
- **Casos de referência por ano**: declarações completas com resultado conferido no programa oficial. O motor deve bater centavo por centavo.
- **Casos da família**: após a primeira entrega real, as declarações viram casos de referência com dados pessoais trocados por fictícios.
- **Validação de dados**: esquemas Zod testados com documentos válidos e inválidos.
- **Ponta a ponta**: um teste Playwright que cadastra uma pessoa, lança um informe e confere o resultado.

## Segurança e confiabilidade

- O arquivo do banco fica fora do Git.
- O servidor escuta apenas no endereço local.
- Um botão de exportar gera uma cópia datada do banco para backup.
- Aviso fixo no app: ele orienta, mas não substitui a conferência final no programa da Receita.
