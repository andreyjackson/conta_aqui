# Conta Aqui: Plano de Implementação

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Objetivo:** Construir o app local que organiza os documentos da família, calcula o IRPF nos modelos completo e simplificado, aponta riscos de malha fina e gera o roteiro de preenchimento do programa da Receita.

**Arquitetura:** Um projeto Nuxt 4 que roda no computador e grava num arquivo SQLite. O cálculo vive num motor fiscal em TypeScript puro, na pasta `shared/fiscal`, sem dependência de Nuxt nem de banco, com as regras de cada ano em arquivos de dados. O servidor do Nuxt expõe uma API fina sobre repositórios testáveis, e as telas Vue consomem essa API.

**Stack:** Nuxt 4.5, Vue 3.5, SQLite com better-sqlite3 13, Drizzle ORM 0.45 e drizzle-kit 0.31, Zod 4, Vitest 5, Playwright 1.63, TypeScript 5.9, Node.js 26.

**Design de origem:** `docs/plans/2026-10-05-conta-aqui-design.md`

---

## Antes de começar

Todo o código deste plano foi executado num protótipo antes de ser escrito aqui. No fim, o protótipo tinha 131 testes unitários passando, nenhum erro de tipos, 3 testes de navegador passando e o build de produção funcionando. Siga os arquivos exatamente como estão. Se um teste falhar de um jeito diferente do esperado, pare e investigue antes de seguir.

**Convenções do projeto:**

- **Dinheiro é sempre inteiro em centavos.** Nunca use número decimal para valores. `reais(1234.56)` vira `123456`.
- **Código e textos em português.** Nomes de funções, variáveis, mensagens e testes.
- **O motor fiscal não importa nada do Nuxt.** Ele usa imports relativos e roda direto no Vitest.
- **Erros de negócio usam `ErroNegocio`.** As rotas transformam esse erro na resposta HTTP certa.
- **Rode `npm run typecheck` antes de cada commit.** O Vitest não confere tipos, então um erro de tipo passa nos testes. O comando confere o app, o servidor, o motor e os testes.
- **Um commit por tarefa.**

**Skills relacionados:** @test-driven-development para o ciclo de cada tarefa, @requesting-code-review ao fim de cada fase e @finishing-a-development-branch no final.

**Desvios em relação ao design:**

- **Sem tabela de fontes pagadoras.** A fonte pagadora fica dentro de cada lançamento. O reaproveitamento entre anos ficou para depois, porque não é necessário para a primeira versão.
- **Tributação mínima de altas rendas não é calculada.** O app só avisa quando a renda passa do limite. Esse caso exige um contador.
- **Parcela isenta de aposentadoria e moléstia grave não são calculadas.** Os valores vêm prontos no informe do INSS ou da fonte pagadora e entram como rendimento isento.

**Estrutura final:**

```
conta aqui/
├── app/                      telas (Nuxt)
│   ├── app.vue
│   ├── assets/css/main.css
│   ├── components/FormularioLancamento.vue
│   ├── pages/index.vue
│   ├── pages/declaracoes/[id]/index.vue
│   ├── pages/declaracoes/[id]/resultado.vue
│   └── utils/{api,erros}.ts
├── server/
│   ├── api/...               rotas finas
│   ├── db/{schema,cliente}.ts e migracoes/
│   ├── repositorio/          regras de persistência, testáveis
│   └── utils/{banco,rota}.ts
├── shared/fiscal/            motor fiscal em TypeScript puro
│   └── regras/               um arquivo por ano-calendário
└── tests/{fiscal,server,e2e}/
```

---

## Fase 0: Projeto

### Tarefa 1: Repositório próprio e esqueleto do Nuxt

Hoje a pasta do projeto está dentro do repositório Git da pasta pessoal. O plano usa worktrees e branches, então o projeto ganha um repositório só dele.

**Arquivos:**
- Criar: `package.json`, `nuxt.config.ts`, `tsconfig.json`, `tsconfig.tests.json`, `vitest.config.ts`, `.gitignore`

**Passo 1: Criar o repositório**

```bash
cd "/Users/andreyjacksonaciolialencar/programing/conta aqui"
git init -b main
```

Esperado: `Initialized empty Git repository`.

**Passo 2: Criar os arquivos de configuração**

`package.json`:

```json
{
  "name": "conta-aqui",
  "private": true,
  "type": "module",
  "scripts": {
    "build": "nuxt build",
    "dev": "nuxt dev --host 127.0.0.1",
    "preview": "NITRO_HOST=127.0.0.1 nuxt preview",
    "start": "NITRO_HOST=127.0.0.1 node .output/server/index.mjs",
    "postinstall": "nuxt prepare",
    "test": "vitest run",
    "test:watch": "vitest",
    "test:e2e": "playwright test",
    "typecheck": "nuxi typecheck && tsc -p tsconfig.tests.json",
    "db:generate": "drizzle-kit generate"
  }
}
```

`nuxt.config.ts`:

```ts
export default defineNuxtConfig({
  compatibilityDate: '2026-10-01',
  devtools: { enabled: false },
  css: ['~/assets/css/main.css'],
  app: {
    head: {
      title: 'Conta Aqui',
      htmlAttrs: { lang: 'pt-BR' },
    },
  },
})
```

`tsconfig.json`:

```json
{
  "files": [],
  "references": [
    { "path": "./.nuxt/tsconfig.app.json" },
    { "path": "./.nuxt/tsconfig.server.json" },
    { "path": "./.nuxt/tsconfig.shared.json" },
    { "path": "./.nuxt/tsconfig.node.json" }
  ]
}
```

`tsconfig.tests.json`, que confere os tipos dos testes. As configurações geradas pelo Nuxt não incluem a pasta `tests`:

```json
{
  "extends": "./.nuxt/tsconfig.server.json",
  "compilerOptions": { "noEmit": true, "lib": ["ESNext", "DOM"] },
  "include": ["tests/fiscal/**/*.ts", "tests/server/**/*.ts", "tests/e2e/**/*.ts", "playwright.config.ts"]
}
```

`vitest.config.ts`:

```ts
import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
  },
})
```

`.gitignore`:

```
node_modules
.nuxt
.output
.data
data/
test-results/
playwright-report/
.DS_Store
*.sqlite
*.sqlite-wal
*.sqlite-shm
.env
.env.*
```

**Passo 3: Instalar as dependências**

```bash
npm install nuxt@^4.5.2 vue vue-router zod@^4 drizzle-orm@^0.45 better-sqlite3@^13
npm install -D vitest@^5 drizzle-kit@^0.31 @types/better-sqlite3 typescript@^5 vue-tsc @playwright/test
```

Use TypeScript 5. A versão 7 quebra o `vue-tsc`, que faz a checagem de tipos do Nuxt.

Instalar pacotes pelo nome não dispara o `postinstall`, então gere a pasta `.nuxt` à mão. Ela tem as configurações de tipos que o Vitest precisa:

```bash
npx nuxt prepare
```

Esperado: `Types generated in .nuxt`. O aviso de que `~/assets/css/main.css` não existe é normal até a Tarefa 18. Pelo mesmo motivo, `npm run dev` e `npm run build` só funcionam a partir dela.

**Passo 4: Conferir que o Vitest roda**

```bash
npx vitest run
```

Esperado: `No test files found`. Ainda não há testes.

**Passo 5: Commit**

```bash
git add package.json package-lock.json nuxt.config.ts tsconfig.json tsconfig.tests.json vitest.config.ts .gitignore docs
git commit -m "chore: cria projeto Nuxt do Conta Aqui"
```

---

## Fase 1: Motor fiscal

Tudo nesta fase fica em `shared/fiscal` e `tests/fiscal`. Nenhum arquivo importa Nuxt.

### Tarefa 2: Dinheiro em centavos

A função `percentual` faz a conta em inteiros. Em ponto flutuante, algumas multiplicações por taxas como 0,095575 caem em 0,4999... no lugar de 0,5 e o arredondamento erra um centavo. Toda multiplicação de dinheiro por taxa no motor passa por ela.

**Arquivos:**
- Criar: `shared/fiscal/dinheiro.ts`
- Teste: `tests/fiscal/dinheiro.test.ts`

**Passo 1: Escrever o teste**

```ts
import { describe, expect, it } from 'vitest'
import { descreverSaldo, formatarReais, percentual, reais, somar } from '../../shared/fiscal/dinheiro'

describe('dinheiro', () => {
  it('converte reais para centavos sem erro de ponto flutuante', () => {
    expect(reais(0.1 + 0.2)).toBe(30)
    expect(reais(1234.56)).toBe(123456)
  })

  it('aplica percentual arredondando para o centavo', () => {
    expect(percentual(reais(100), 0.2)).toBe(2000)
    expect(percentual(5, 0.5)).toBe(3)
  })

  it('arredonda empates sem erro de ponto flutuante', () => {
    // Em ponto flutuante, 8700000 x 0.095575 = 831502.4999...
    expect(percentual(8700000, 0.095575)).toBe(831503)
  })

  it('é simétrico para valores negativos e nunca devolve -0', () => {
    expect(percentual(-5, 0.5)).toBe(-3)
    expect(percentual(-1, 0.2)).toBe(0)
  })

  it('soma listas, inclusive vazias', () => {
    expect(somar([])).toBe(0)
    expect(somar([1, 2, 3])).toBe(6)
  })

  it('formata em reais no padrão brasileiro', () => {
    expect(formatarReais(123456)).toBe('R$\u00a01.234,56')
    expect(formatarReais(5)).toBe('R$\u00a00,05')
  })

  it('descreve o saldo, inclusive o zero', () => {
    expect(descreverSaldo(reais(150))).toBe('A pagar R$\u00a0150,00')
    expect(descreverSaldo(reais(-150))).toBe('A restituir R$\u00a0150,00')
    expect(descreverSaldo(0)).toBe('Nada a pagar nem a restituir')
  })
})
```

**Passo 2: Rodar e ver falhar**

Rode: `npx vitest run tests/fiscal/dinheiro.test.ts`
Esperado: FAIL, porque o arquivo `shared/fiscal/dinheiro.ts` não existe.

**Passo 3: Implementar**

```ts
/** Todo valor monetário do app é um inteiro em centavos. Nunca use float para dinheiro. */
export type Centavos = number

/** Converte reais (ex.: 1234.56) para centavos (123456). Use só em testes e na borda da UI. */
export function reais(valor: number): Centavos {
  return Math.round(valor * 100)
}

/** Casas decimais aceitas nas taxas. 0.095575 (Lei 15.270/2025) usa 6. */
const ESCALA_TAXA = 1_000_000

/**
 * Aplica uma taxa (ex.: 0.275) e arredonda para o centavo, com empates para longe do zero.
 * A conta é feita em inteiros: em ponto flutuante, 8700000 x 0.095575 dá 831502.4999...
 * e o arredondamento erraria um centavo.
 */
export function percentual(valor: Centavos, taxa: number): Centavos {
  const produto = valor * Math.round(taxa * ESCALA_TAXA)
  return Math.sign(produto) * Math.round(Math.abs(produto) / ESCALA_TAXA) + 0
}

export function somar(valores: Centavos[]): Centavos {
  return valores.reduce((total, v) => total + v, 0)
}

const formatador = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

/** 123456 -> "R$ 1.234,56" (o espaço é não separável, U+00A0). */
export function formatarReais(valor: Centavos): string {
  return formatador.format(valor / 100)
}

/** Saldo da declaração em palavras: positivo é imposto a pagar, negativo é restituição. */
export function descreverSaldo(saldo: Centavos): string {
  if (saldo === 0) return 'Nada a pagar nem a restituir'
  return `${saldo > 0 ? 'A pagar' : 'A restituir'} ${formatarReais(Math.abs(saldo))}`
}
```

**Passo 4: Rodar e ver passar**

Rode: `npx vitest run tests/fiscal/dinheiro.test.ts`
Esperado: PASS, 7 testes.

**Passo 5: Commit**

```bash
git add shared/fiscal/dinheiro.ts tests/fiscal/dinheiro.test.ts
git commit -m "feat(fiscal): valores monetários em centavos"
```

### Tarefa 3: Validação de CPF e CNPJ e dados de teste

Desde julho de 2026 a Receita emite CNPJ alfanumérico: 12 letras ou dígitos seguidos de 2 dígitos verificadores. O cálculo dos dígitos é o mesmo módulo 11, com cada caractere valendo seu código ASCII menos 48. O validador aceita os dois formatos. O CPF continua só numérico.

Os dados de teste ficam num arquivo compartilhado por todos os testes. Os CPFs são fictícios, mas têm dígitos verificadores válidos. O arquivo já declara tipos das tarefas 6 e seguintes com `import type`. O Vitest ignora esses imports, então os testes rodam antes de esses arquivos existirem.

**Arquivos:**
- Criar: `shared/fiscal/documentos.ts`
- Criar: `tests/fiscal/fixtures.ts`
- Teste: `tests/fiscal/documentos.test.ts`

**Passo 1: Criar os dados de teste**

`tests/fiscal/fixtures.ts`:

```ts
import { reais } from '../../shared/fiscal/dinheiro'
import type { DeclaracaoEntrada } from '../../shared/fiscal/entrada'
import type { LancamentoDo } from '../../shared/fiscal/lancamentos'

// CPFs e CNPJ fictícios, mas com dígitos verificadores válidos.
export const CPF_TITULAR = '52998224725'
export const CPF_FILHA = '11144477735'
export const CPF_FILHO = '12345678909'
export const CNPJ_EMPRESA = '11222333000181'

export function entradaBase(sobrescrever: Partial<DeclaracaoEntrada> = {}): DeclaracaoEntrada {
  return {
    anoCalendario: 2025,
    titular: { cpf: CPF_TITULAR, nome: 'Ana Teste', dataNascimento: '1985-03-10' },
    dependentes: [],
    lancamentos: [],
    bens: [],
    ...sobrescrever,
  }
}

export function salario(rendimentos: number, extras: Partial<LancamentoDo<'rendimento_pj'>> = {}): LancamentoDo<'rendimento_pj'> {
  return {
    tipo: 'rendimento_pj',
    beneficiarioCpf: CPF_TITULAR,
    fonte: { documento: CNPJ_EMPRESA, nome: 'Empresa Exemplo Ltda' },
    rendimentos: reais(rendimentos),
    previdenciaOficial: 0,
    impostoRetido: 0,
    decimoTerceiro: 0,
    impostoRetido13: 0,
    aposentadoria: false,
    ...extras,
  }
}

export function pagamento(
  natureza: LancamentoDo<'pagamento'>['natureza'],
  valor: number,
  extras: Partial<LancamentoDo<'pagamento'>> = {},
): LancamentoDo<'pagamento'> {
  return {
    tipo: 'pagamento',
    natureza,
    beneficiarioCpf: CPF_TITULAR,
    prestador: { documento: CNPJ_EMPRESA, nome: 'Prestador Exemplo' },
    valor: reais(valor),
    reembolso: 0,
    ...extras,
  }
}
```

**Passo 2: Escrever o teste**

```ts
import { describe, expect, it } from 'vitest'
import { cnpjValido, cpfValido, documentoValido, formatarDocumento } from '../../shared/fiscal/documentos'
import { CNPJ_EMPRESA, CPF_FILHA, CPF_FILHO, CPF_TITULAR } from './fixtures'

// Exemplo oficial de CNPJ alfanumérico divulgado pela Receita Federal.
const CNPJ_ALFANUMERICO = '12ABC34501DE35'

describe('documentos', () => {
  it('os dados de teste têm dígitos verificadores válidos', () => {
    for (const cpf of [CPF_TITULAR, CPF_FILHA, CPF_FILHO]) expect(cpfValido(cpf)).toBe(true)
    expect(cnpjValido(CNPJ_EMPRESA)).toBe(true)
  })

  it('aceita CPF válido, com ou sem máscara', () => {
    expect(cpfValido('529.982.247-25')).toBe(true)
  })

  it('recusa CPF com dígito errado, tamanho errado, repetido ou com lixo', () => {
    expect(cpfValido('52998224724')).toBe(false)
    expect(cpfValido('5299822472')).toBe(false)
    expect(cpfValido('11111111111')).toBe(false)
    expect(cpfValido('52998224725abc')).toBe(false)
    expect(cpfValido('')).toBe(false)
  })

  it('valida CNPJ numérico, inclusive com dígito verificador zero', () => {
    expect(cnpjValido('11.222.333/0001-81')).toBe(true)
    expect(cnpjValido('00000000000191')).toBe(true)
    expect(cnpjValido('11222333000180')).toBe(false)
    expect(cnpjValido('00000000000000')).toBe(false)
  })

  it('valida CNPJ alfanumérico, com ou sem máscara e em minúsculas', () => {
    expect(cnpjValido(CNPJ_ALFANUMERICO)).toBe(true)
    expect(cnpjValido('12.abc.345/01de-35')).toBe(true)
    expect(cnpjValido('12ABC34501DE36')).toBe(false)
    // Os dois dígitos verificadores continuam numéricos.
    expect(cnpjValido('12ABC34501DE3A')).toBe(false)
  })

  it('escolhe a validação pelo tamanho e recusa outros tamanhos', () => {
    expect(documentoValido(CPF_TITULAR)).toBe(true)
    expect(documentoValido(CNPJ_EMPRESA)).toBe(true)
    expect(documentoValido(CNPJ_ALFANUMERICO)).toBe(true)
    expect(documentoValido('123456789012')).toBe(false)
  })

  it('formata CPF e CNPJ e devolve outros valores como vieram', () => {
    expect(formatarDocumento(CPF_TITULAR)).toBe('529.982.247-25')
    expect(formatarDocumento(CNPJ_EMPRESA)).toBe('11.222.333/0001-81')
    expect(formatarDocumento('12abc34501de35')).toBe('12.ABC.345/01DE-35')
    expect(formatarDocumento('529.982.247-25')).toBe('529.982.247-25')
    expect(formatarDocumento('123')).toBe('123')
  })
})
```

**Passo 3: Rodar e ver falhar**

Rode: `npx vitest run tests/fiscal/documentos.test.ts`
Esperado: FAIL, porque `shared/fiscal/documentos.ts` não existe.

**Passo 4: Implementar**

```ts
/**
 * Tira a máscara (pontos, traços, barras e espaços) e põe letras em maiúsculas.
 * Qualquer outro caractere continua lá, para a validação recusar.
 */
export function normalizarDocumento(valor: string): string {
  return valor.replace(/[.\-/\s]/g, '').toUpperCase()
}

/** Módulo 11 da Receita. Cada caractere vale seu código ASCII menos 48: dígitos valem 0 a 9, letras de A=17 a Z=42. */
function digitoVerificador(base: string, pesos: number[]): number {
  const soma = [...base].reduce((total, c, i) => total + (c.charCodeAt(0) - 48) * pesos[i]!, 0)
  const resto = soma % 11
  return resto < 2 ? 0 : 11 - resto
}

export function cpfValido(valor: string): boolean {
  const cpf = normalizarDocumento(valor)
  if (!/^\d{11}$/.test(cpf) || /^(\d)\1{10}$/.test(cpf)) return false
  const d1 = digitoVerificador(cpf.slice(0, 9), [10, 9, 8, 7, 6, 5, 4, 3, 2])
  const d2 = digitoVerificador(cpf.slice(0, 10), [11, 10, 9, 8, 7, 6, 5, 4, 3, 2])
  return cpf.endsWith(`${d1}${d2}`)
}

/** Aceita o CNPJ numérico e o alfanumérico (emitido desde julho de 2026): 12 letras ou dígitos e 2 dígitos verificadores. */
export function cnpjValido(valor: string): boolean {
  const cnpj = normalizarDocumento(valor)
  if (!/^[0-9A-Z]{12}\d{2}$/.test(cnpj) || /^(.)\1{13}$/.test(cnpj)) return false
  const d1 = digitoVerificador(cnpj.slice(0, 12), [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2])
  const d2 = digitoVerificador(cnpj.slice(0, 13), [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2])
  return cnpj.endsWith(`${d1}${d2}`)
}

export function documentoValido(valor: string): boolean {
  const documento = normalizarDocumento(valor)
  if (documento.length === 11) return cpfValido(documento)
  if (documento.length === 14) return cnpjValido(documento)
  return false
}

/** "52998224725" -> "529.982.247-25"; "12abc34501de35" -> "12.ABC.345/01DE-35". Outros valores voltam como vieram. */
export function formatarDocumento(valor: string): string {
  const d = normalizarDocumento(valor)
  if (/^\d{11}$/.test(d)) return d.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4')
  if (/^[0-9A-Z]{12}\d{2}$/.test(d)) return d.replace(/(.{2})(.{3})(.{3})(.{4})(.{2})/, '$1.$2.$3/$4-$5')
  return valor
}
```

**Passo 5: Rodar e ver passar**

Rode: `npx vitest run tests/fiscal/documentos.test.ts`
Esperado: PASS, 7 testes.

**Passo 6: Commit**

```bash
git add shared/fiscal/documentos.ts tests/fiscal/fixtures.ts tests/fiscal/documentos.test.ts
git commit -m "feat(fiscal): validação e formatação de CPF e CNPJ"
```

### Tarefa 4: Regras por ano-calendário

Cada ano tem um arquivo de dados. O teste de continuidade confere se a parcela a deduzir de cada faixa bate com a faixa anterior, com tolerância de 1 centavo. Outro teste confere se a fórmula da redução de 2026 chega a zero no limite superior. Os dois pegam erro de digitação nos números.

Os valores foram conferidos em 2026-10-05 nas tabelas publicadas pela Receita e nas Leis 15.191/2025 e 15.270/2025. Os links estão no campo `fontes` de cada arquivo.

- **2025** está conferido e começa com `pendenteVerificacao: false`.
- **2026** usa a tabela anual oficial, o novo limite do desconto simplificado de R$ 17.640,00 e a redução da Lei 15.270/2025. A redução vai até R$ 2.694,15 para quem recebe até R$ 60 mil. O arquivo fica com `pendenteVerificacao: true` até a Receita publicar o programa do IRPF 2027.

**Arquivos:**
- Criar: `shared/fiscal/regras/tipos.ts`, `shared/fiscal/regras/2025.ts`, `shared/fiscal/regras/2026.ts`, `shared/fiscal/regras/index.ts`
- Teste: `tests/fiscal/regras.test.ts`

**Passo 1: Escrever o teste**

```ts
import { describe, expect, it } from 'vitest'
import { percentual } from '../../shared/fiscal/dinheiro'
import { anosSuportados, obterRegras } from '../../shared/fiscal/regras'

describe('regras por ano', () => {
  it.each(anosSuportados)('o ano %i aponta para o arquivo do próprio ano', (ano) => {
    expect(obterRegras(ano).anoCalendario).toBe(ano)
  })

  it('falha com mensagem clara para ano sem regras', () => {
    expect(() => obterRegras(2019)).toThrow('Sem regras para o ano-calendário 2019')
  })

  // Pega erro de digitação: a parcela a deduzir de cada faixa tem que deixar a tabela contínua.
  // A tolerância de 1 centavo cobre só o arredondamento dos valores oficiais terminados em meio centavo.
  it.each(anosSuportados)('tabela de %i é crescente, contínua e termina sem limite', (ano) => {
    const tabela = obterRegras(ano).tabelaAnual
    expect(tabela[0]!.deducao).toBe(0)
    expect(tabela.at(-1)!.ate).toBeNull()
    for (let i = 1; i < tabela.length; i++) {
      const anterior = tabela[i - 1]!
      const atual = tabela[i]!
      if (atual.ate !== null) expect(atual.ate).toBeGreaterThan(anterior.ate!)
      const esperada = anterior.deducao + (atual.aliquota - anterior.aliquota) * anterior.ate!
      expect(Math.abs(atual.deducao - esperada)).toBeLessThanOrEqual(1)
    }
  })

  // Pega erro de digitação nos números da Lei 15.270/2025: a fórmula chega a zero no limite superior.
  it('a redução de 2026 termina em zero no limite superior', () => {
    const r = obterRegras(2026).reducao!
    expect(Math.abs(r.constante - percentual(r.ate, r.fator))).toBeLessThanOrEqual(2)
    expect(r.reducaoMaxima).toBeLessThanOrEqual(r.constante - percentual(r.zeraAte, r.fator))
  })
})
```

**Passo 2: Rodar e ver falhar**

Rode: `npx vitest run tests/fiscal/regras.test.ts`
Esperado: FAIL, porque `shared/fiscal/regras` não existe.

**Passo 3: Implementar os tipos**

`shared/fiscal/regras/tipos.ts`:

```ts
import type { Centavos } from '../dinheiro'

export interface FaixaIR {
  /** Limite superior da faixa, em centavos. null = sem limite (última faixa). */
  ate: Centavos | null
  aliquota: number
  /** Parcela a deduzir da faixa, em centavos. */
  deducao: Centavos
}

/**
 * Redução do imposto anual criada pela Lei 15.270/2025 (vale a partir do ano-calendário 2026).
 * A faixa é escolhida pelos rendimentos tributáveis brutos, antes das deduções.
 * Até `zeraAte`: redução de até `reducaoMaxima`.
 * Entre `zeraAte` e `ate`: redução = constante - fator x rendimentos tributáveis, com o produto
 * arredondado ao centavo por `percentual`.
 * Acima de `ate`: sem redução. Em todos os casos a redução fica limitada ao imposto da tabela.
 */
export interface ReducaoAnual {
  zeraAte: Centavos
  reducaoMaxima: Centavos
  ate: Centavos
  constante: Centavos
  fator: number
}

export interface RegrasAno {
  anoCalendario: number
  /** true enquanto alguém não conferir TODOS os valores com as fontes oficiais. */
  pendenteVerificacao: boolean
  tabelaAnual: FaixaIR[]
  descontoSimplificado: { percentual: number; limite: Centavos }
  deducaoPorDependente: Centavos
  limiteEducacaoPorPessoa: Centavos
  /** Limite de dedução do PGBL sobre os rendimentos tributáveis (0.12 = 12%). */
  percentualPgbl: number
  reducao: ReducaoAnual | null
  /**
   * Renda total anual acima da qual existe a tributação mínima de altas rendas (Lei 15.270/2025).
   * Serve só para avisar: o app não calcula esse imposto. null = não existe no ano.
   */
  limiteAltasRendas: Centavos | null
  fontes: string[]
}
```

**Passo 4: Criar as regras de 2025 e 2026**

`shared/fiscal/regras/2025.ts`:

```ts
import type { RegrasAno } from './tipos'

/**
 * Ano-calendário 2025, declaração entregue em 2026.
 * A tabela mensal mudou em maio de 2025, por isso a faixa isenta anual é
 * 4 meses x R$ 2.259,20 + 8 meses x R$ 2.428,80 = R$ 28.467,20.
 * Valores conferidos com a tabela publicada pela Receita em 2026-10-05.
 */
export const regras2025: RegrasAno = {
  anoCalendario: 2025,
  pendenteVerificacao: false,
  tabelaAnual: [
    { ate: 2846720, aliquota: 0, deducao: 0 },
    { ate: 3391980, aliquota: 0.075, deducao: 213504 },
    { ate: 4501260, aliquota: 0.15, deducao: 467903 },
    { ate: 5597616, aliquota: 0.225, deducao: 805497 },
    { ate: null, aliquota: 0.275, deducao: 1085378 },
  ],
  descontoSimplificado: { percentual: 0.2, limite: 1675434 },
  deducaoPorDependente: 227508,
  limiteEducacaoPorPessoa: 356150,
  percentualPgbl: 0.12,
  reducao: null,
  limiteAltasRendas: null,
  fontes: [
    'https://www.gov.br/receitafederal/pt-br/assuntos/meu-imposto-de-renda/tabelas/2025',
    'Lei 9.250/1995, art. 10, IX (limite do desconto simplificado até o ano-calendário 2025)',
    'Lei 9.532/1997, art. 11 (PGBL até 12%)',
  ],
}
```

`shared/fiscal/regras/2026.ts`:

```ts
import type { RegrasAno } from './tipos'

/**
 * Ano-calendário 2026, declaração entregue em 2027.
 * Primeiro ano da reforma da Lei 15.270/2025: redução do imposto anual,
 * novo limite do desconto simplificado e tributação mínima de altas rendas.
 * Valores conferidos com a tabela de 2026 da Receita e com a lei em 2026-10-05.
 * Fica pendente até a Receita publicar o programa do IRPF 2027.
 */
export const regras2026: RegrasAno = {
  anoCalendario: 2026,
  pendenteVerificacao: true,
  tabelaAnual: [
    { ate: 2914560, aliquota: 0, deducao: 0 },
    { ate: 3391980, aliquota: 0.075, deducao: 218592 },
    { ate: 4501260, aliquota: 0.15, deducao: 472991 },
    { ate: 5597616, aliquota: 0.225, deducao: 810585 },
    { ate: null, aliquota: 0.275, deducao: 1090466 },
  ],
  descontoSimplificado: { percentual: 0.2, limite: 1764000 },
  deducaoPorDependente: 227508,
  limiteEducacaoPorPessoa: 356150,
  percentualPgbl: 0.12,
  reducao: { zeraAte: 6000000, reducaoMaxima: 269415, ate: 8820000, constante: 842973, fator: 0.095575 },
  limiteAltasRendas: 60000000,
  fontes: [
    'https://www.gov.br/receitafederal/pt-br/assuntos/meu-imposto-de-renda/tabelas/2026',
    'Lei 15.270/2025 (redução anual, desconto simplificado de R$ 17.640,00 e altas rendas)',
    'Lei 15.191/2025 (tabela mensal mantida a partir de janeiro de 2026)',
  ],
}
```

**Passo 5: Criar o índice**

`shared/fiscal/regras/index.ts`:

```ts
import { regras2025 } from './2025'
import { regras2026 } from './2026'
import type { RegrasAno } from './tipos'

export type { RegrasAno, FaixaIR, ReducaoAnual } from './tipos'

const porAno: Record<number, RegrasAno> = {
  2025: regras2025,
  2026: regras2026,
}

export const anosSuportados = Object.keys(porAno)
  .map(Number)
  .sort((a, b) => a - b)

export function obterRegras(anoCalendario: number): RegrasAno {
  const regras = porAno[anoCalendario]
  if (!regras) {
    throw new Error(`Sem regras para o ano-calendário ${anoCalendario}. Anos suportados: ${anosSuportados.join(', ')}`)
  }
  return regras
}
```

**Passo 6: Rodar e ver passar**

Rode: `npx vitest run tests/fiscal/regras.test.ts`
Esperado: PASS, 6 testes.

**Passo 7: Commit**

```bash
git add shared/fiscal/regras tests/fiscal/regras.test.ts
git commit -m "feat(fiscal): regras dos anos-calendário 2025 e 2026"
```

### Tarefa 5: Tabela progressiva

**Arquivos:**
- Criar: `shared/fiscal/tabela.ts`
- Teste: `tests/fiscal/tabela.test.ts`

**Passo 1: Escrever o teste**

```ts
import { describe, expect, it } from 'vitest'
import { reais } from '../../shared/fiscal/dinheiro'
import { obterRegras } from '../../shared/fiscal/regras'
import { impostoPelaTabela } from '../../shared/fiscal/tabela'

const tabela2025 = obterRegras(2025).tabelaAnual

describe('impostoPelaTabela', () => {
  it('não cobra imposto até o limite da faixa isenta', () => {
    expect(impostoPelaTabela(reais(28467.2), tabela2025)).toBe(0)
    expect(impostoPelaTabela(0, tabela2025)).toBe(0)
    expect(impostoPelaTabela(-500, tabela2025)).toBe(0)
  })

  it('aplica alíquota e parcela a deduzir da faixa', () => {
    // 30.000 x 7,5% - 2.135,04
    expect(impostoPelaTabela(reais(30000), tabela2025)).toBe(reais(114.96))
    // 60.000 x 27,5% - 10.853,78
    expect(impostoPelaTabela(reais(60000), tabela2025)).toBe(reais(5646.22))
  })
})
```

**Passo 2: Rodar e ver falhar**

Rode: `npx vitest run tests/fiscal/tabela.test.ts`
Esperado: FAIL, porque `shared/fiscal/tabela.ts` não existe.

**Passo 3: Implementar**

```ts
import { percentual, type Centavos } from './dinheiro'
import type { FaixaIR } from './regras/tipos'

/** Imposto pela tabela progressiva: base x alíquota - parcela a deduzir. */
export function impostoPelaTabela(base: Centavos, tabela: FaixaIR[]): Centavos {
  if (base <= 0) return 0
  const faixa = tabela.find((f) => f.ate === null || base <= f.ate)
  if (!faixa) throw new Error('Tabela progressiva sem faixa final (ate: null)')
  return Math.max(0, percentual(base, faixa.aliquota) - faixa.deducao)
}
```

**Passo 4: Rodar e ver passar**

Rode: `npx vitest run tests/fiscal/tabela.test.ts`
Esperado: PASS, 2 testes.

**Passo 5: Commit**

```bash
git add shared/fiscal/tabela.ts tests/fiscal/tabela.test.ts
git commit -m "feat(fiscal): imposto pela tabela progressiva"
```

### Tarefa 6: Esquemas de lançamento e entrada do motor

Cada informe ou recibo vira um lançamento. O tipo do lançamento define os campos, e o Zod valida tudo. O arquivo liga as mensagens padrão do Zod em português do Brasil, valida datas que existem no calendário e limita o tamanho dos textos. A entrada do motor junta titular, dependentes, lançamentos e bens.

**Arquivos:**
- Criar: `shared/fiscal/lancamentos.ts`, `shared/fiscal/entrada.ts`
- Teste: `tests/fiscal/lancamentos.test.ts`

**Passo 1: Escrever o teste**

```ts
import { describe, expect, it } from 'vitest'
import { reais } from '../../shared/fiscal/dinheiro'
import { doTipo, esquemaData, lancamento, type Lancamento } from '../../shared/fiscal/lancamentos'
import { CNPJ_EMPRESA, CPF_FILHA, CPF_TITULAR, pagamento, salario } from './fixtures'

const fonte = { documento: CNPJ_EMPRESA, nome: 'Fonte Exemplo' }

// Um exemplo válido de cada tipo de lançamento.
const amostras: Lancamento[] = [
  salario(50000),
  {
    tipo: 'rendimento_pf', natureza: 'aluguel', beneficiarioCpf: CPF_TITULAR,
    pagador: { documento: CPF_FILHA, nome: 'Inquilina' },
    valor: reais(12000), despesasAluguel: reais(1000), previdenciaOficial: 0, carneLeaoPago: 0,
  },
  { tipo: 'rendimento_isento', natureza: 'lucros_dividendos', beneficiarioCpf: CPF_TITULAR, fonte, valor: reais(1000) },
  { tipo: 'rendimento_exclusivo', natureza: 'plr', beneficiarioCpf: CPF_TITULAR, fonte, valor: reais(1000), impostoRetido: reais(75) },
  pagamento('medico', 300),
  { tipo: 'renda_variavel', mes: 3, mercado: 'comum', resultado: reais(-500), impostoPago: 0 },
  {
    tipo: 'ganho_capital', descricao: 'Venda do carro', dataAlienacao: '2025-05-10',
    valorAlienacao: reais(80000), custoAquisicao: reais(60000), impostoPago: 0,
  },
]

describe('esquemas de lançamento', () => {
  it.each(amostras.map((a) => [a.tipo, a] as const))('aceita um exemplo válido de %s', (_, amostra) => {
    expect(lancamento.safeParse(amostra).success).toBe(true)
  })

  it('recusa CPF inválido, valor negativo e centavos quebrados', () => {
    expect(lancamento.safeParse(salario(50000, { beneficiarioCpf: '11111111111' })).success).toBe(false)
    expect(lancamento.safeParse(salario(50000, { impostoRetido: -1 })).success).toBe(false)
    expect(lancamento.safeParse(salario(50000, { impostoRetido: 10.5 })).success).toBe(false)
  })

  it('aceita fonte pagadora com CNPJ alfanumérico', () => {
    const comCnpjNovo = salario(50000, { fonte: { documento: '12ABC34501DE35', nome: 'Empresa Nova' } })
    expect(lancamento.safeParse(comCnpjNovo).success).toBe(true)
  })

  it('recusa nome longo demais', () => {
    const resultado = lancamento.safeParse(salario(50000, { fonte: { documento: CNPJ_EMPRESA, nome: 'x'.repeat(151) } }))
    expect(resultado.error?.issues[0]?.message).toBe('Use no máximo 150 caracteres')
  })

  it('recusa tipo desconhecido com mensagem em português', () => {
    const resultado = lancamento.safeParse({ tipo: 'outra_coisa' })
    expect(resultado.success).toBe(false)
    expect(resultado.error?.issues[0]?.message).toMatch(/inválid/i)
  })

  it('filtra lançamentos por tipo', () => {
    const lista = [salario(1000), pagamento('medico', 100), salario(2000)]
    expect(doTipo(lista, 'rendimento_pj')).toHaveLength(2)
    expect(doTipo(lista, 'ganho_capital')).toEqual([])
  })
})

describe('esquemaData', () => {
  it('aceita datas que existem', () => {
    expect(esquemaData.safeParse('2024-02-29').success).toBe(true)
  })

  it('recusa datas inexistentes sem lançar exceção', () => {
    expect(esquemaData.safeParse('2025-02-30').success).toBe(false)
    expect(esquemaData.safeParse('2025-13-45').success).toBe(false)
    expect(esquemaData.safeParse('2025-99-99').success).toBe(false)
    expect(esquemaData.safeParse('10/05/2025').error?.issues[0]?.message).toBe('Data no formato AAAA-MM-DD')
  })
})
```

**Passo 2: Rodar e ver falhar**

Rode: `npx vitest run tests/fiscal/lancamentos.test.ts`
Esperado: FAIL, porque `shared/fiscal/lancamentos.ts` não existe.

**Passo 3: Implementar os esquemas**

`shared/fiscal/lancamentos.ts`:

```ts
import { z } from 'zod'
import { cpfValido, documentoValido } from './documentos'

// Mensagens padrão do Zod em português do Brasil, para os campos sem mensagem própria.
z.config(z.locales.ptBR())

const centavos = z.number().int('Use centavos inteiros').nonnegative('O valor não pode ser negativo')
export const esquemaCpf = z.string().regex(/^\d{11}$/, 'CPF com 11 dígitos, só números').refine(cpfValido, 'CPF inválido')
const documento = z
  .string()
  .regex(/^(\d{11}|[0-9A-Z]{12}\d{2})$/, 'CPF (11 dígitos) ou CNPJ (14 caracteres), sem pontuação')
  .refine(documentoValido, 'CPF ou CNPJ inválido')

/** Data AAAA-MM-DD que existe no calendário (recusa 2025-02-30). */
export const esquemaData = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Data no formato AAAA-MM-DD')
  .refine((s) => {
    const data = new Date(`${s}T00:00:00Z`)
    return !Number.isNaN(data.getTime()) && data.toISOString().startsWith(s)
  }, 'Data inexistente')

const texto = (maximo: number, mensagem: string) =>
  z.string().trim().min(1, mensagem).max(maximo, `Use no máximo ${maximo} caracteres`)

const parte = z.object({ documento, nome: texto(150, 'Informe o nome') })

export const rendimentoPJ = z.object({
  tipo: z.literal('rendimento_pj'),
  beneficiarioCpf: esquemaCpf,
  fonte: parte,
  rendimentos: centavos,
  previdenciaOficial: centavos,
  impostoRetido: centavos,
  decimoTerceiro: centavos,
  impostoRetido13: centavos,
  /** Informe de aposentadoria ou pensão (INSS ou regime próprio). Libera a dedução do PGBL sem contribuição oficial. */
  aposentadoria: z.boolean(),
})

export const rendimentoPF = z.object({
  tipo: z.literal('rendimento_pf'),
  natureza: z.enum(['trabalho', 'aluguel', 'outros']),
  beneficiarioCpf: esquemaCpf,
  pagador: parte,
  valor: centavos,
  /** IPTU, condomínio e taxa de administração pagos pelo locador. Só para aluguel. */
  despesasAluguel: centavos,
  previdenciaOficial: centavos,
  carneLeaoPago: centavos,
})

export const rendimentoIsento = z.object({
  tipo: z.literal('rendimento_isento'),
  natureza: z.enum(['lucros_dividendos', 'poupanca_lci_lca', 'aposentadoria_65', 'doenca_grave', 'indenizacoes_fgts', 'outros']),
  beneficiarioCpf: esquemaCpf,
  fonte: parte,
  valor: centavos,
})

export const rendimentoExclusivo = z.object({
  tipo: z.literal('rendimento_exclusivo'),
  natureza: z.enum(['aplicacoes_financeiras', 'plr', 'jcp', 'outros']),
  beneficiarioCpf: esquemaCpf,
  fonte: parte,
  valor: centavos,
  impostoRetido: centavos,
})

export const naturezasSaude = [
  'medico',
  'dentista',
  'psicologo',
  'fisioterapeuta',
  'hospital_clinica_laboratorio',
  'plano_saude',
  'outros_saude',
] as const

export const pagamento = z.object({
  tipo: z.literal('pagamento'),
  natureza: z.enum([...naturezasSaude, 'instrucao', 'previdencia_privada_pgbl', 'pensao_alimenticia']),
  beneficiarioCpf: esquemaCpf,
  prestador: parte,
  valor: centavos,
  reembolso: centavos,
})

/** Sempre do titular. O ano vem da declaração. */
export const rendaVariavel = z.object({
  tipo: z.literal('renda_variavel'),
  mes: z.number().int().min(1, 'Mês de 1 a 12').max(12, 'Mês de 1 a 12'),
  mercado: z.enum(['comum', 'day_trade', 'fii']),
  /** Lucro (positivo) ou prejuízo (negativo) do mês, do relatório da corretora. */
  resultado: z.number().int('Use centavos inteiros'),
  impostoPago: centavos,
})

/** Sempre do titular. A apuração detalhada fica com o programa GCAP da Receita. */
export const ganhoCapital = z.object({
  tipo: z.literal('ganho_capital'),
  descricao: texto(200, 'Descreva o que foi vendido'),
  dataAlienacao: esquemaData,
  valorAlienacao: centavos,
  custoAquisicao: centavos,
  impostoPago: centavos,
})

export const lancamento = z.discriminatedUnion('tipo', [
  rendimentoPJ,
  rendimentoPF,
  rendimentoIsento,
  rendimentoExclusivo,
  pagamento,
  rendaVariavel,
  ganhoCapital,
])

export type Lancamento = z.infer<typeof lancamento>
export type TipoLancamento = Lancamento['tipo']
export type LancamentoDo<T extends TipoLancamento> = Extract<Lancamento, { tipo: T }>

export function doTipo<T extends TipoLancamento>(lancamentos: Lancamento[], tipo: T): LancamentoDo<T>[] {
  return lancamentos.filter((l): l is LancamentoDo<T> => l.tipo === tipo)
}
```

**Passo 4: Implementar a entrada do motor**

`shared/fiscal/entrada.ts`:

```ts
import type { Centavos } from './dinheiro'
import type { Lancamento } from './lancamentos'

export type Parentesco =
  | 'conjuge'
  | 'filho_ate_21'
  | 'filho_universitario_ate_24'
  | 'filho_incapaz'
  | 'pais_avos'
  | 'outro'

export interface PessoaEntrada {
  cpf: string
  nome: string
  /** AAAA-MM-DD */
  dataNascimento: string
}

export interface DependenteEntrada extends PessoaEntrada {
  parentesco: Parentesco
}

export interface BemEntrada {
  grupo: string
  codigo: string
  descricao: string
  saldoAnterior: Centavos
  saldoAtual: Centavos
}

/** Tudo o que o motor precisa para analisar uma declaração. Não depende de banco nem de Nuxt. */
export interface DeclaracaoEntrada {
  anoCalendario: number
  titular: PessoaEntrada
  dependentes: DependenteEntrada[]
  lancamentos: Lancamento[]
  bens: BemEntrada[]
}
```

**Passo 5: Rodar e ver passar**

Rode: `npx vitest run tests/fiscal/lancamentos.test.ts`
Esperado: PASS, 14 testes.

**Passo 6: Commit**

```bash
git add shared/fiscal/lancamentos.ts shared/fiscal/entrada.ts tests/fiscal/lancamentos.test.ts
git commit -m "feat(fiscal): esquemas de lançamento e entrada do motor"
```

### Tarefa 7: Cálculo dos modelos completo e simplificado

Esta é a peça central. Os testes têm valores conferidos à mão, com a conta escrita nos comentários.

O PGBL só é dedutível para quem contribui para a previdência oficial ou é aposentado ou pensionista (Lei 9.532/1997, art. 11). A condição vale pessoa a pessoa. Por isso o informe de rendimentos tem o campo `aposentadoria`.

**Arquivos:**
- Criar: `shared/fiscal/calculo.ts`
- Teste: `tests/fiscal/calculo.test.ts`

**Passo 1: Escrever o teste**

```ts
import { describe, expect, it } from 'vitest'
import { calcularDeclaracao, calcularReducao } from '../../shared/fiscal/calculo'
import { reais } from '../../shared/fiscal/dinheiro'
import { obterRegras } from '../../shared/fiscal/regras'
import { CPF_FILHA, CPF_FILHO, CPF_TITULAR, entradaBase, pagamento, salario } from './fixtures'

const regras2025 = obterRegras(2025)
const regras2026 = obterRegras(2026)

describe('calcularDeclaracao', () => {
  it('família com dois filhos: completo vence o simplificado', () => {
    const entrada = entradaBase({
      dependentes: [
        { cpf: CPF_FILHA, nome: 'Bia', dataNascimento: '2012-01-01', parentesco: 'filho_ate_21' },
        { cpf: CPF_FILHO, nome: 'Caio', dataNascimento: '2015-01-01', parentesco: 'filho_ate_21' },
      ],
      lancamentos: [
        salario(100000, { previdenciaOficial: reais(9000), impostoRetido: reais(12000) }),
        pagamento('medico', 5000),
        pagamento('instrucao', 5000, { beneficiarioCpf: CPF_FILHA }),
        pagamento('instrucao', 5000, { beneficiarioCpf: CPF_FILHO }),
      ],
    })

    const r = calcularDeclaracao(entrada, regras2025)

    expect(r.totais.tributaveis).toBe(reais(100000))
    expect(r.deducoes).toEqual({
      previdenciaOficial: reais(9000),
      previdenciaPrivada: 0,
      dependentes: reais(4550.16),
      educacao: reais(7123),
      saude: reais(5000),
      pensaoAlimenticia: 0,
      total: reais(25673.16),
    })
    expect(r.completo.impostoDevido).toBe(reais(9586.1))
    expect(r.simplificado.desconto).toBe(reais(16754.34))
    expect(r.simplificado.impostoDevido).toBe(reais(12038.78))
    expect(r.recomendado).toBe('completo')
    expect(r.economia).toBe(reais(2452.68))
    expect(r.completo.saldo).toBe(reais(-2413.9))
  })

  it('sem deduções, recomenda o simplificado', () => {
    const r = calcularDeclaracao(entradaBase({ lancamentos: [salario(50000)] }), regras2025)
    expect(r.recomendado).toBe('simplificado')
  })

  it('educação respeita o limite por pessoa, somando os pagamentos dela', () => {
    const entrada = entradaBase({
      lancamentos: [salario(80000), pagamento('instrucao', 3000), pagamento('instrucao', 3000)],
    })
    expect(calcularDeclaracao(entrada, regras2025).deducoes.educacao).toBe(reais(3561.5))
  })

  it('saúde desconta o reembolso', () => {
    const entrada = entradaBase({ lancamentos: [salario(80000), pagamento('plano_saude', 6000, { reembolso: reais(1000) })] })
    expect(calcularDeclaracao(entrada, regras2025).deducoes.saude).toBe(reais(5000))
  })

  it('PGBL limitado a 12% dos tributáveis', () => {
    const entrada = entradaBase({
      lancamentos: [salario(100000, { previdenciaOficial: reais(9000) }), pagamento('previdencia_privada_pgbl', 20000)],
    })
    expect(calcularDeclaracao(entrada, regras2025).deducoes.previdenciaPrivada).toBe(reais(12000))
  })

  it('PGBL exige previdência oficial da própria pessoa, não de outro membro da família', () => {
    const entrada = entradaBase({
      dependentes: [{ cpf: CPF_FILHA, nome: 'Bia', dataNascimento: '2005-01-01', parentesco: 'filho_universitario_ate_24' }],
      lancamentos: [
        salario(100000),
        salario(20000, { beneficiarioCpf: CPF_FILHA, previdenciaOficial: reais(1000) }),
        pagamento('previdencia_privada_pgbl', 5000),
      ],
    })
    expect(calcularDeclaracao(entrada, regras2025).deducoes.previdenciaPrivada).toBe(0)
  })

  it('aposentado deduz PGBL sem contribuir para a previdência oficial', () => {
    const entrada = entradaBase({
      lancamentos: [salario(100000, { aposentadoria: true }), pagamento('previdencia_privada_pgbl', 5000)],
    })
    expect(calcularDeclaracao(entrada, regras2025).deducoes.previdenciaPrivada).toBe(reais(5000))
  })

  it('aposentado só com renda isenta também deduz PGBL', () => {
    const entrada = entradaBase({
      lancamentos: [
        {
          tipo: 'rendimento_isento',
          natureza: 'aposentadoria_65',
          beneficiarioCpf: CPF_TITULAR,
          fonte: { documento: '11222333000181', nome: 'INSS' },
          valor: reais(30000),
        },
        {
          tipo: 'rendimento_pf',
          natureza: 'aluguel',
          beneficiarioCpf: CPF_TITULAR,
          pagador: { documento: CPF_FILHA, nome: 'Inquilina' },
          valor: reais(60000),
          despesasAluguel: 0,
          previdenciaOficial: 0,
          carneLeaoPago: 0,
        },
        pagamento('previdencia_privada_pgbl', 3000),
      ],
    })
    expect(calcularDeclaracao(entrada, regras2025).deducoes.previdenciaPrivada).toBe(reais(3000))
  })

  it('aluguel de pessoa física entra líquido das despesas do locador e soma o carnê-leão pago', () => {
    const entrada = entradaBase({
      lancamentos: [{
        tipo: 'rendimento_pf',
        natureza: 'aluguel',
        beneficiarioCpf: CPF_TITULAR,
        pagador: { documento: CPF_FILHA, nome: 'Inquilina' },
        valor: reais(24000),
        despesasAluguel: reais(3000),
        previdenciaOficial: 0,
        carneLeaoPago: reais(500),
      }],
    })
    const r = calcularDeclaracao(entrada, regras2025)
    expect(r.totais.tributaveis).toBe(reais(21000))
    expect(r.totais.impostoPago).toBe(reais(500))
  })

  it('13º e aplicações vão para exclusivos, sem contar o IRRF deles como imposto pago', () => {
    const entrada = entradaBase({
      lancamentos: [
        salario(60000, { decimoTerceiro: reais(5000), impostoRetido13: reais(300) }),
        {
          tipo: 'rendimento_exclusivo',
          natureza: 'aplicacoes_financeiras',
          beneficiarioCpf: CPF_TITULAR,
          fonte: { documento: '11222333000181', nome: 'Banco' },
          valor: reais(2000),
          impostoRetido: reais(300),
        },
        {
          tipo: 'rendimento_isento',
          natureza: 'lucros_dividendos',
          beneficiarioCpf: CPF_TITULAR,
          fonte: { documento: '11222333000181', nome: 'Minha Empresa' },
          valor: reais(40000),
        },
      ],
    })
    const r = calcularDeclaracao(entrada, regras2025)
    expect(r.totais).toEqual({ tributaveis: reais(60000), isentos: reais(40000), exclusivos: reais(7000), impostoPago: 0 })
  })

  it('soma rendimentos e imposto retido dos dependentes', () => {
    const entrada = entradaBase({
      dependentes: [{ cpf: CPF_FILHA, nome: 'Bia', dataNascimento: '2005-01-01', parentesco: 'filho_universitario_ate_24' }],
      lancamentos: [
        salario(60000, { impostoRetido: reais(2000) }),
        salario(20000, { beneficiarioCpf: CPF_FILHA, impostoRetido: reais(100) }),
      ],
    })
    expect(calcularDeclaracao(entrada, regras2025).totais).toMatchObject({ tributaveis: reais(80000), impostoPago: reais(2100) })
  })

  it('pensão alimentícia só entra no modelo completo', () => {
    const entrada = entradaBase({ lancamentos: [salario(100000), pagamento('pensao_alimenticia', 30000)] })
    const r = calcularDeclaracao(entrada, regras2025)
    expect(r.deducoes.pensaoAlimenticia).toBe(reais(30000))
    expect(r.simplificado.desconto).toBe(reais(16754.34))
    expect(r.recomendado).toBe('completo')
  })

  it('deduções maiores que a renda zeram a base e devolvem todo o imposto pago', () => {
    const entrada = entradaBase({
      lancamentos: [salario(30000, { impostoRetido: reais(500) }), pagamento('hospital_clinica_laboratorio', 50000)],
    })
    const r = calcularDeclaracao(entrada, regras2025)
    expect(r.completo.baseCalculo).toBe(0)
    expect(r.completo.saldo).toBe(reais(-500))
  })
})

describe('redução da Lei 15.270/2025 (2026)', () => {
  it('não existe em 2025', () => {
    expect(calcularReducao(reais(50000), reais(1000), regras2025)).toBe(0)
  })

  it('zera o imposto do simplificado até R$ 60 mil de tributáveis', () => {
    const r = calcularDeclaracao(entradaBase({ anoCalendario: 2026, lancamentos: [salario(60000)] }), regras2026)
    // base 48.000 x 22,5% - 8.105,85 = 2.694,15, exatamente a redução máxima
    expect(r.simplificado.impostoTabela).toBe(reais(2694.15))
    expect(r.simplificado.impostoDevido).toBe(0)
  })

  it('até R$ 60 mil a redução é limitada a R$ 2.694,15', () => {
    // completo sem deduções: 60.000 x 27,5% - 10.904,66 = 5.595,34
    const r = calcularDeclaracao(entradaBase({ anoCalendario: 2026, lancamentos: [salario(60000)] }), regras2026)
    expect(r.completo.impostoTabela).toBe(reais(5595.34))
    expect(r.completo.reducao).toBe(reais(2694.15))
    expect(r.completo.impostoDevido).toBe(reais(2901.19))
    expect(calcularReducao(reais(50000), reais(100), regras2026)).toBe(reais(100))
  })

  it('reduz parcialmente entre R$ 60 mil e R$ 88,2 mil', () => {
    const r = calcularDeclaracao(entradaBase({ anoCalendario: 2026, lancamentos: [salario(70000)] }), regras2026)
    // base 56.000 x 27,5% - 10.904,66 = 4.495,34; redução 8.429,73 - 70.000 x 0,095575 = 1.739,48
    expect(r.simplificado.impostoTabela).toBe(reais(4495.34))
    expect(r.simplificado.reducao).toBe(reais(1739.48))
    expect(r.simplificado.impostoDevido).toBe(reais(2755.86))
  })

  it('calcula a redução sem erro de arredondamento', () => {
    // 87.000 x 0,095575 = 8.315,025, arredondado para 8.315,03 antes de subtrair: 8.429,73 - 8.315,03 = 114,70.
    // Confirmar com o programa do IRPF 2027 se a Receita arredonda o produto ou o resultado.
    expect(calcularReducao(reais(87000), reais(5000), regras2026)).toBe(reais(114.7))
  })

  it('segue a fórmula da lei logo acima de R$ 60 mil', () => {
    // 8.429,73 - 60.000,01 x 0,095575 = 2.695,23, um pouco acima da redução máxima até R$ 60 mil
    const r = calcularDeclaracao(entradaBase({ anoCalendario: 2026, lancamentos: [salario(60000.01)] }), regras2026)
    expect(r.completo.reducao).toBe(reais(2695.23))
  })

  it('não reduz acima de R$ 88,2 mil e usa o novo limite do simplificado', () => {
    const r = calcularDeclaracao(entradaBase({ anoCalendario: 2026, lancamentos: [salario(100000)] }), regras2026)
    expect(r.simplificado.reducao).toBe(0)
    expect(r.simplificado.desconto).toBe(reais(17640))
  })
})
```

**Passo 2: Rodar e ver falhar**

Rode: `npx vitest run tests/fiscal/calculo.test.ts`
Esperado: FAIL, porque `shared/fiscal/calculo.ts` não existe.

**Passo 3: Implementar**

```ts
import { percentual, somar, type Centavos } from './dinheiro'
import type { DeclaracaoEntrada } from './entrada'
import { doTipo, naturezasSaude, type Lancamento, type LancamentoDo } from './lancamentos'
import type { RegrasAno } from './regras/tipos'
import { impostoPelaTabela } from './tabela'

export interface ResultadoModelo {
  baseCalculo: Centavos
  impostoTabela: Centavos
  reducao: Centavos
  impostoDevido: Centavos
  /** impostoDevido - impostoPago. Positivo = a pagar. Negativo = a restituir. */
  saldo: Centavos
}

export interface Deducoes {
  previdenciaOficial: Centavos
  previdenciaPrivada: Centavos
  dependentes: Centavos
  educacao: Centavos
  saude: Centavos
  pensaoAlimenticia: Centavos
  total: Centavos
}

export interface ResultadoCalculo {
  totais: {
    tributaveis: Centavos
    isentos: Centavos
    exclusivos: Centavos
    impostoPago: Centavos
  }
  deducoes: Deducoes
  completo: ResultadoModelo
  simplificado: ResultadoModelo & { desconto: Centavos }
  recomendado: 'completo' | 'simplificado'
  /** Quanto o modelo recomendado economiza em relação ao outro. */
  economia: Centavos
}

function liquido(p: LancamentoDo<'pagamento'>): Centavos {
  return Math.max(0, p.valor - p.reembolso)
}

/**
 * PGBL só é dedutível para quem contribui para a previdência oficial ou é aposentado ou pensionista
 * (Lei 9.532/1997, art. 11). A condição vale para cada pessoa, não para a família.
 * A aposentadoria aparece como informe marcado ou como parcela isenta de aposentado.
 * TODO: a Receita também aceita PGBL pago para dependente de até 16 anos sem renda própria.
 */
export function pgblDedutivelPara(lancamentos: Lancamento[], cpf: string): boolean {
  return lancamentos.some(
    (l) =>
      'beneficiarioCpf' in l &&
      l.beneficiarioCpf === cpf &&
      ((l.tipo === 'rendimento_pj' && (l.previdenciaOficial > 0 || l.aposentadoria)) ||
        (l.tipo === 'rendimento_pf' && l.previdenciaOficial > 0) ||
        (l.tipo === 'rendimento_isento' && (l.natureza === 'aposentadoria_65' || l.natureza === 'doenca_grave'))),
  )
}

export function calcularReducao(tributaveis: Centavos, imposto: Centavos, regras: RegrasAno): Centavos {
  const r = regras.reducao
  if (!r || imposto <= 0) return 0
  if (tributaveis <= r.zeraAte) return Math.min(imposto, r.reducaoMaxima)
  if (tributaveis > r.ate) return 0
  const reducao = r.constante - percentual(tributaveis, r.fator)
  return Math.min(imposto, Math.max(0, reducao))
}

function modelo(base: Centavos, tributaveis: Centavos, impostoPago: Centavos, regras: RegrasAno): ResultadoModelo {
  const baseCalculo = Math.max(0, base)
  const impostoTabela = impostoPelaTabela(baseCalculo, regras.tabelaAnual)
  const reducao = calcularReducao(tributaveis, impostoTabela, regras)
  const impostoDevido = impostoTabela - reducao
  return { baseCalculo, impostoTabela, reducao, impostoDevido, saldo: impostoDevido - impostoPago }
}

export function calcularDeducoes(entrada: DeclaracaoEntrada, tributaveis: Centavos, regras: RegrasAno): Deducoes {
  const { lancamentos } = entrada
  const pj = doTipo(lancamentos, 'rendimento_pj')
  const pf = doTipo(lancamentos, 'rendimento_pf')
  const pagamentos = doTipo(lancamentos, 'pagamento')
  const daNatureza = (...naturezas: LancamentoDo<'pagamento'>['natureza'][]) =>
    pagamentos.filter((p) => naturezas.includes(p.natureza))

  const previdenciaOficial = somar([...pj.map((l) => l.previdenciaOficial), ...pf.map((l) => l.previdenciaOficial)])

  // PGBL de quem tem direito, somado, até 12% dos tributáveis da declaração.
  const pgbl = somar(
    daNatureza('previdencia_privada_pgbl')
      .filter((p) => pgblDedutivelPara(lancamentos, p.beneficiarioCpf))
      .map(liquido),
  )
  const previdenciaPrivada = Math.min(pgbl, percentual(tributaveis, regras.percentualPgbl))

  const dependentes = entrada.dependentes.length * regras.deducaoPorDependente

  // Educação tem limite por pessoa (titular e cada dependente).
  const educacaoPorPessoa = new Map<string, Centavos>()
  for (const p of daNatureza('instrucao')) {
    educacaoPorPessoa.set(p.beneficiarioCpf, (educacaoPorPessoa.get(p.beneficiarioCpf) ?? 0) + liquido(p))
  }
  const educacao = somar([...educacaoPorPessoa.values()].map((v) => Math.min(v, regras.limiteEducacaoPorPessoa)))

  const saude = somar(daNatureza(...naturezasSaude).map(liquido))
  const pensaoAlimenticia = somar(daNatureza('pensao_alimenticia').map(liquido))

  const total = previdenciaOficial + previdenciaPrivada + dependentes + educacao + saude + pensaoAlimenticia
  return { previdenciaOficial, previdenciaPrivada, dependentes, educacao, saude, pensaoAlimenticia, total }
}

export function calcularDeclaracao(entrada: DeclaracaoEntrada, regras: RegrasAno): ResultadoCalculo {
  const { lancamentos } = entrada
  const pj = doTipo(lancamentos, 'rendimento_pj')
  const pf = doTipo(lancamentos, 'rendimento_pf')

  const tributaveis = somar([
    ...pj.map((l) => l.rendimentos),
    ...pf.map((l) => Math.max(0, l.valor - (l.natureza === 'aluguel' ? l.despesasAluguel : 0))),
  ])
  const isentos = somar(doTipo(lancamentos, 'rendimento_isento').map((l) => l.valor))
  const exclusivos = somar([
    ...pj.map((l) => l.decimoTerceiro),
    ...doTipo(lancamentos, 'rendimento_exclusivo').map((l) => l.valor),
  ])
  const impostoPago = somar([...pj.map((l) => l.impostoRetido), ...pf.map((l) => l.carneLeaoPago)])

  const deducoes = calcularDeducoes(entrada, tributaveis, regras)
  const completo = modelo(tributaveis - deducoes.total, tributaveis, impostoPago, regras)

  const desconto = Math.min(
    percentual(tributaveis, regras.descontoSimplificado.percentual),
    regras.descontoSimplificado.limite,
  )
  const simplificado = { ...modelo(tributaveis - desconto, tributaveis, impostoPago, regras), desconto }

  const recomendado = completo.impostoDevido < simplificado.impostoDevido ? 'completo' : 'simplificado'
  const economia = Math.abs(completo.impostoDevido - simplificado.impostoDevido)

  return {
    totais: { tributaveis, isentos, exclusivos, impostoPago },
    deducoes,
    completo,
    simplificado,
    recomendado,
    economia,
  }
}
```

**Passo 4: Rodar e ver passar**

Rode: `npx vitest run tests/fiscal/calculo.test.ts`
Esperado: PASS, 20 testes.

**Passo 5: Commit**

```bash
git add shared/fiscal/calculo.ts tests/fiscal/calculo.test.ts
git commit -m "feat(fiscal): cálculo dos modelos completo e simplificado"
```

### Tarefa 8: Alertas de malha fina

Bloqueantes impedem a entrega. Avisos pedem conferência.

O aviso de variação patrimonial compara o crescimento dos bens com os recursos do ano: rendimentos e ganhos líquidos, menos imposto pago, previdência oficial e pagamentos informados. Alertas repetidos aparecem uma vez só.

**Arquivos:**
- Criar: `shared/fiscal/alertas.ts`
- Teste: `tests/fiscal/alertas.test.ts`

**Passo 1: Escrever o teste**

```ts
import { describe, expect, it } from 'vitest'
import { gerarAlertas, idadeEm31Dez } from '../../shared/fiscal/alertas'
import { calcularDeclaracao } from '../../shared/fiscal/calculo'
import { reais } from '../../shared/fiscal/dinheiro'
import type { DeclaracaoEntrada } from '../../shared/fiscal/entrada'
import type { LancamentoDo } from '../../shared/fiscal/lancamentos'
import { obterRegras } from '../../shared/fiscal/regras'
import { CPF_FILHA, CPF_FILHO, CPF_TITULAR, entradaBase, pagamento, salario } from './fixtures'

function alertas(entrada: DeclaracaoEntrada, cpfsEmOutrasDeclaracoes: string[] = []) {
  const regras = { ...obterRegras(entrada.anoCalendario), pendenteVerificacao: false }
  const calculo = calcularDeclaracao(entrada, regras)
  return gerarAlertas(entrada, calculo, regras, { cpfsEmOutrasDeclaracoes })
}

function codigos(entrada: DeclaracaoEntrada, cpfsEmOutrasDeclaracoes: string[] = []) {
  return alertas(entrada, cpfsEmOutrasDeclaracoes).map((a) => `${a.nivel}:${a.codigo}`)
}

const filha = { cpf: CPF_FILHA, nome: 'Bia', dataNascimento: '2012-01-01', parentesco: 'filho_ate_21' as const }

function bolsa(mes: number, mercado: LancamentoDo<'renda_variavel'>['mercado'], resultado: number): LancamentoDo<'renda_variavel'> {
  return { tipo: 'renda_variavel', mes, mercado, resultado: reais(resultado), impostoPago: 0 }
}

describe('gerarAlertas', () => {
  it('declaração simples e correta não gera alertas', () => {
    expect(codigos(entradaBase({ lancamentos: [salario(60000)] }))).toEqual([])
  })

  it('avisa quando as regras do ano não foram conferidas', () => {
    const entrada = entradaBase({ anoCalendario: 2026 })
    const regras = obterRegras(2026)
    const lista = gerarAlertas(entrada, calcularDeclaracao(entrada, regras), regras, { cpfsEmOutrasDeclaracoes: [] })
    expect(lista.map((a) => a.codigo)).toContain('regras-nao-conferidas')
  })

  it('bloqueia dependente que já está em outra declaração do ano', () => {
    expect(codigos(entradaBase({ dependentes: [filha] }), [CPF_FILHA])).toContain('bloqueante:cpf-duplicado')
  })

  it('bloqueia filho acima da idade limite e aceita quem está no limite', () => {
    const velho = entradaBase({
      dependentes: [{ cpf: CPF_FILHO, nome: 'Caio', dataNascimento: '2000-06-01', parentesco: 'filho_ate_21' }],
    })
    expect(codigos(velho)).toContain('bloqueante:idade-dependente')

    const noLimite = entradaBase({
      dependentes: [{ cpf: CPF_FILHO, nome: 'Caio', dataNascimento: '2001-06-01', parentesco: 'filho_universitario_ate_24' }],
    })
    expect(codigos(noLimite)).not.toContain('bloqueante:idade-dependente')
  })

  it('lembra de informar rendimentos de dependente sem nenhum rendimento lançado', () => {
    expect(codigos(entradaBase({ dependentes: [filha] }))).toContain('aviso:renda-dependente')

    const comRenda = entradaBase({ dependentes: [filha], lancamentos: [salario(6000, { beneficiarioCpf: CPF_FILHA })] })
    expect(codigos(comRenda)).not.toContain('aviso:renda-dependente')
  })

  it('mostra o limite de renda dos pais em reais', () => {
    const entrada = entradaBase({
      dependentes: [{ cpf: CPF_FILHO, nome: 'Seu José', dataNascimento: '1950-01-01', parentesco: 'pais_avos' }],
    })
    const aviso = alertas(entrada).find((a) => a.codigo === 'renda-pais')!
    expect(aviso.mensagem).toContain('R$ 28.467,20')
  })

  it('bloqueia lançamento de quem não está na declaração, uma vez só', () => {
    const entrada = entradaBase({
      lancamentos: [pagamento('medico', 100, { beneficiarioCpf: CPF_FILHO }), pagamento('medico', 200, { beneficiarioCpf: CPF_FILHO })],
    })
    expect(codigos(entrada).filter((c) => c === 'bloqueante:beneficiario-fora')).toHaveLength(1)
  })

  it('bloqueia reembolso maior que o valor pago', () => {
    const entrada = entradaBase({ lancamentos: [pagamento('plano_saude', 100, { reembolso: reais(150) })] })
    expect(codigos(entrada)).toContain('bloqueante:reembolso-maior')
  })

  it('avisa PGBL sem previdência oficial, mas não para aposentado', () => {
    const entrada = entradaBase({ lancamentos: [salario(100000), pagamento('previdencia_privada_pgbl', 1000)] })
    expect(codigos(entrada)).toContain('aviso:pgbl-sem-oficial')

    const aposentado = entradaBase({
      lancamentos: [salario(100000, { aposentadoria: true }), pagamento('previdencia_privada_pgbl', 1000)],
    })
    expect(codigos(aposentado)).not.toContain('aviso:pgbl-sem-oficial')
  })

  it('avisa carnê-leão não pago', () => {
    const entrada = entradaBase({
      lancamentos: [{
        tipo: 'rendimento_pf', natureza: 'aluguel', beneficiarioCpf: CPF_TITULAR,
        pagador: { documento: CPF_FILHA, nome: 'Inquilina' },
        valor: reais(12000), despesasAluguel: 0, previdenciaOficial: 0, carneLeaoPago: 0,
      }],
    })
    expect(codigos(entrada)).toContain('aviso:carne-leao')
  })

  it('avisa GCAP só quando a venda teve ganho', () => {
    const venda = (valorAlienacao: number): LancamentoDo<'ganho_capital'> => ({
      tipo: 'ganho_capital', descricao: 'Venda do carro', dataAlienacao: '2025-05-10',
      valorAlienacao: reais(valorAlienacao), custoAquisicao: reais(60000), impostoPago: 0,
    })
    expect(codigos(entradaBase({ lancamentos: [salario(60000), venda(80000)] }))).toContain('aviso:gcap')
    expect(codigos(entradaBase({ lancamentos: [salario(60000), venda(40000)] }))).not.toContain('aviso:gcap')
  })

  it('avisa lucro em bolsa sem DARF, com mensagem cuidadosa para operações comuns', () => {
    const lista = alertas(entradaBase({ lancamentos: [salario(60000), bolsa(3, 'comum', 5000), bolsa(4, 'day_trade', 3000)] }))
    const mensagens = lista.filter((a) => a.codigo === 'darf-renda-variavel').map((a) => a.mensagem)
    expect(mensagens).toHaveLength(2)
    expect(mensagens[0]).toContain('até R$ 20 mil')
    expect(mensagens[1]).toContain('prejuízos anteriores')
  })

  describe('variação patrimonial', () => {
    it('avisa quando o patrimônio cresce mais que a renda', () => {
      const entrada = entradaBase({
        lancamentos: [salario(50000)],
        bens: [{ grupo: '01', codigo: '11', descricao: 'Apartamento', saldoAnterior: 0, saldoAtual: reais(300000) }],
      })
      expect(codigos(entrada)).toContain('aviso:variacao-patrimonial')
    })

    it('conta ganhos em bolsa como renda, sem alarme falso para investidor', () => {
      const entrada = entradaBase({
        lancamentos: [salario(60000), bolsa(6, 'comum', 50000)],
        bens: [{ grupo: '03', codigo: '01', descricao: 'Ações', saldoAnterior: reais(100000), saldoAtual: reais(200000) }],
      })
      expect(codigos(entrada)).not.toContain('aviso:variacao-patrimonial')
    })

    it('desconta imposto pago, INSS e despesas informadas', () => {
      const entrada = entradaBase({
        lancamentos: [
          salario(100000, { previdenciaOficial: reais(10000), impostoRetido: reais(12000) }),
          pagamento('hospital_clinica_laboratorio', 50000),
        ],
        bens: [{ grupo: '06', codigo: '01', descricao: 'Conta corrente', saldoAnterior: 0, saldoAtual: reais(60000) }],
      })
      expect(codigos(entrada)).toContain('aviso:variacao-patrimonial')
    })
  })

  it('avisa renda acima do limite de altas rendas só a partir de 2026', () => {
    expect(codigos(entradaBase({ anoCalendario: 2026, lancamentos: [salario(700000)] }))).toContain('aviso:altas-rendas')
    expect(codigos(entradaBase({ lancamentos: [salario(700000)] }))).not.toContain('aviso:altas-rendas')
  })

  it('calcula a idade em 31 de dezembro', () => {
    expect(idadeEm31Dez('2004-12-31', 2025)).toBe(21)
  })
})
```

**Passo 2: Rodar e ver falhar**

Rode: `npx vitest run tests/fiscal/alertas.test.ts`
Esperado: FAIL, porque `shared/fiscal/alertas.ts` não existe.

**Passo 3: Implementar**

```ts
import { pgblDedutivelPara, type ResultadoCalculo } from './calculo'
import { formatarReais, somar, type Centavos } from './dinheiro'
import { cpfValido } from './documentos'
import type { DeclaracaoEntrada, Parentesco } from './entrada'
import { doTipo } from './lancamentos'
import type { RegrasAno } from './regras/tipos'

export interface Alerta {
  nivel: 'bloqueante' | 'aviso'
  codigo: string
  mensagem: string
}

export interface ContextoAlertas {
  /** CPFs que já aparecem, como titular ou dependente, em OUTRA declaração do mesmo ano. */
  cpfsEmOutrasDeclaracoes: string[]
}

/** Idade completa em 31 de dezembro do ano-calendário. */
export function idadeEm31Dez(dataNascimento: string, ano: number): number {
  return ano - Number(dataNascimento.slice(0, 4))
}

const LIMITE_IDADE: Partial<Record<Parentesco, number>> = { filho_ate_21: 21, filho_universitario_ate_24: 24 }

const MERCADO = { comum: 'operações comuns', day_trade: 'day trade', fii: 'fundos imobiliários' } as const

/**
 * Dinheiro que entrou e ficou disponível no ano, para comparar com o crescimento do patrimônio.
 * Soma rendimentos e ganhos líquidos. Tira o imposto pago, a previdência oficial e os pagamentos informados.
 */
export function recursosDoAno(entrada: DeclaracaoEntrada, calculo: ResultadoCalculo): Centavos {
  const l = entrada.lancamentos
  const { tributaveis, isentos, exclusivos, impostoPago } = calculo.totais
  const entradas =
    tributaveis +
    isentos +
    exclusivos +
    somar(doTipo(l, 'renda_variavel').map((x) => x.resultado - x.impostoPago)) +
    somar(doTipo(l, 'ganho_capital').map((x) => x.valorAlienacao - x.custoAquisicao - x.impostoPago))
  const saidas =
    impostoPago +
    calculo.deducoes.previdenciaOficial +
    somar(doTipo(l, 'rendimento_pj').map((x) => x.impostoRetido13)) +
    somar(doTipo(l, 'pagamento').map((x) => Math.max(0, x.valor - x.reembolso)))
  return entradas - saidas
}

export function gerarAlertas(
  entrada: DeclaracaoEntrada,
  calculo: ResultadoCalculo,
  regras: RegrasAno,
  contexto: ContextoAlertas,
): Alerta[] {
  const alertas: Alerta[] = []
  const bloqueia = (codigo: string, mensagem: string) => alertas.push({ nivel: 'bloqueante', codigo, mensagem })
  const avisa = (codigo: string, mensagem: string) => alertas.push({ nivel: 'aviso', codigo, mensagem })
  const ano = entrada.anoCalendario
  const nomes = new Map([entrada.titular, ...entrada.dependentes].map((p) => [p.cpf, p.nome]))

  if (regras.pendenteVerificacao) {
    avisa('regras-nao-conferidas', `Os valores das regras de ${ano} ainda não foram conferidos com as fontes oficiais da Receita.`)
  }

  if (!cpfValido(entrada.titular.cpf)) bloqueia('cpf-titular', `CPF do titular ${entrada.titular.nome} é inválido.`)

  const cpfsDaDeclaracao = new Set([entrada.titular.cpf, ...entrada.dependentes.map((d) => d.cpf)])
  for (const cpf of cpfsDaDeclaracao) {
    if (contexto.cpfsEmOutrasDeclaracoes.includes(cpf)) {
      bloqueia('cpf-duplicado', `O CPF ${cpf} já aparece em outra declaração de ${ano}. Uma pessoa só pode estar em uma declaração.`)
    }
  }

  const limiteIsencao = regras.tabelaAnual[0]!.ate!
  for (const d of entrada.dependentes) {
    if (!cpfValido(d.cpf)) bloqueia('cpf-dependente', `CPF do dependente ${d.nome} é inválido.`)
    const limite = LIMITE_IDADE[d.parentesco]
    const idade = idadeEm31Dez(d.dataNascimento, ano)
    if (limite !== undefined && idade > limite) {
      bloqueia('idade-dependente', `${d.nome} tem ${idade} anos em 31/12/${ano}, acima do limite de ${limite} anos para esse tipo de dependente.`)
    }
    if (d.parentesco === 'pais_avos') {
      avisa(
        'renda-pais',
        `${d.nome} só pode ser dependente se recebeu até ${formatarReais(limiteIsencao)} em ${ano}, somando rendimentos tributáveis ou não, inclusive aposentadoria. Confira.`,
      )
    }
    const temRendimento = entrada.lancamentos.some(
      (l) => l.tipo.startsWith('rendimento_') && 'beneficiarioCpf' in l && l.beneficiarioCpf === d.cpf,
    )
    if (!temRendimento) {
      avisa(
        'renda-dependente',
        `Se ${d.nome} teve algum rendimento em ${ano} (salário, estágio, pensão ou aplicações), ele precisa entrar nesta declaração.`,
      )
    }
  }

  for (const l of entrada.lancamentos) {
    if ('beneficiarioCpf' in l && !cpfsDaDeclaracao.has(l.beneficiarioCpf)) {
      bloqueia('beneficiario-fora', `Há um lançamento para o CPF ${l.beneficiarioCpf}, que não é titular nem dependente desta declaração.`)
    }
    if (l.tipo === 'pagamento' && l.reembolso > l.valor) {
      bloqueia('reembolso-maior', `O reembolso do pagamento a ${l.prestador.nome} é maior que o valor pago.`)
    }
    if (l.tipo === 'pagamento' && l.natureza === 'previdencia_privada_pgbl' && !pgblDedutivelPara(entrada.lancamentos, l.beneficiarioCpf)) {
      avisa(
        'pgbl-sem-oficial',
        `O PGBL de ${nomes.get(l.beneficiarioCpf) ?? l.beneficiarioCpf} não foi deduzido: a pessoa não contribuiu para a previdência oficial nem recebe aposentadoria ou pensão.`,
      )
    }
    if (l.tipo === 'rendimento_pf' && l.valor > 0 && l.carneLeaoPago === 0) {
      avisa('carne-leao', `Recebimento de ${l.pagador.nome} (pessoa física) sem carnê-leão pago. Confira se o imposto mensal era devido.`)
    }
    if (l.tipo === 'renda_variavel' && l.resultado > 0 && l.impostoPago === 0) {
      avisa(
        'darf-renda-variavel',
        l.mercado === 'comum'
          ? `Lucro em operações comuns no mês ${l.mes} sem DARF. Só é isento se o total vendido em ações no mês ficou até R$ 20 mil, e ETFs, BDRs, opções e futuros não têm isenção. Confira.`
          : `Lucro em ${MERCADO[l.mercado]} no mês ${l.mes} sem DARF pago. Confira se havia imposto devido: prejuízos anteriores do mesmo mercado compensam o lucro.`,
      )
    }
    if (l.tipo === 'ganho_capital' && l.valorAlienacao > l.custoAquisicao) {
      avisa('gcap', `A venda "${l.descricao}" teve ganho e precisa ser apurada no programa GCAP da Receita e importada na declaração.`)
    }
  }

  const variacao = somar(entrada.bens.map((b) => b.saldoAtual - b.saldoAnterior))
  if (variacao > recursosDoAno(entrada, calculo)) {
    avisa('variacao-patrimonial', 'O patrimônio cresceu mais que a renda declarada. Isso costuma levar à malha fina. Confira bens e rendimentos.')
  }

  const { tributaveis, isentos, exclusivos } = calculo.totais
  if (regras.limiteAltasRendas !== null && tributaveis + isentos + exclusivos > regras.limiteAltasRendas) {
    avisa('altas-rendas', 'A renda total pode passar do limite da tributação mínima de altas rendas. Este app não calcula esse imposto. Procure um contador.')
  }

  // Lançamentos repetidos geram o mesmo alerta. Mostra cada um uma vez só.
  const vistos = new Set<string>()
  return alertas.filter((a) => {
    const chave = `${a.codigo}|${a.mensagem}`
    if (vistos.has(chave)) return false
    vistos.add(chave)
    return true
  })
}
```

**Passo 4: Rodar e ver passar**

Rode: `npx vitest run tests/fiscal/alertas.test.ts`
Esperado: PASS, 17 testes.

**Passo 5: Commit**

```bash
git add shared/fiscal/alertas.ts tests/fiscal/alertas.test.ts
git commit -m "feat(fiscal): alertas de malha fina"
```

### Tarefa 9: Rótulos, roteiro de preenchimento e ponto de entrada do motor

O roteiro lista, ficha por ficha, o que digitar no programa da Receita. Alguns pontos seguem o programa à risca: o aluguel entra já sem as despesas do locador, porque o programa não tem campo para elas; operações comuns e day-trade do mesmo mês dividem uma linha, e fundos imobiliários ficam em outra subficha; a pensão alimentícia exige cadastrar o alimentando antes. Ele usa os nomes das fichas e não os códigos numéricos, porque os códigos mudam entre versões do programa. Os rótulos ficam num arquivo próprio, porque o roteiro e os formulários usam os mesmos textos.

**Arquivos:**
- Criar: `shared/fiscal/rotulos.ts`, `shared/fiscal/roteiro.ts`, `shared/fiscal/index.ts`
- Teste: `tests/fiscal/roteiro.test.ts`

**Passo 1: Escrever o teste**

```ts
import { describe, expect, it } from 'vitest'
import { analisarDeclaracao } from '../../shared/fiscal'
import { reais } from '../../shared/fiscal/dinheiro'
import { CPF_FILHA, CPF_FILHO, CPF_TITULAR, entradaBase, pagamento, salario } from './fixtures'

describe('roteiro', () => {
  const entrada = entradaBase({
    dependentes: [{ cpf: CPF_FILHA, nome: 'Bia', dataNascimento: '2012-01-01', parentesco: 'filho_ate_21' }],
    lancamentos: [
      salario(100000, { previdenciaOficial: reais(9000), impostoRetido: reais(12000) }),
      pagamento('medico', 8000),
    ],
  })
  const { roteiro } = analisarDeclaracao(entrada, { cpfsEmOutrasDeclaracoes: [] })

  it('lista só as fichas com conteúdo, na ordem do programa', () => {
    expect(roteiro.map((f) => f.ficha)).toEqual([
      'Identificação do Contribuinte',
      'Dependentes',
      'Rendimentos Tributáveis Recebidos de Pessoa Jurídica',
      'Pagamentos Efetuados',
      'Resumo',
    ])
  })

  it('traz os campos do informe formatados', () => {
    const pj = roteiro.find((f) => f.ficha.includes('Pessoa Jurídica'))!
    expect(pj.itens[0]!.campos).toContainEqual({ rotulo: 'Imposto retido na fonte', valor: 'R$\u00a012.000,00' })
    expect(pj.itens[0]!.campos).toContainEqual({ rotulo: 'CNPJ/CPF da fonte pagadora', valor: '11.222.333/0001-81' })
  })

  it('resume o modelo recomendado', () => {
    const resumo = roteiro.at(-1)!
    expect(resumo.instrucao).toContain('por deduções legais (completo)')
    expect(resumo.itens[0]!.campos.map((c) => c.rotulo)).toContain('Imposto a restituir')
  })
})

describe('roteiro com aluguel, bolsa, pensão, bens e venda', () => {
  const entrada = entradaBase({
    lancamentos: [
      {
        tipo: 'rendimento_pf', natureza: 'aluguel', beneficiarioCpf: CPF_TITULAR,
        pagador: { documento: CPF_FILHA, nome: 'Inquilina' },
        valor: reais(60000), despesasAluguel: reais(6000), previdenciaOficial: 0, carneLeaoPago: 0,
      },
      { tipo: 'renda_variavel', mes: 3, mercado: 'day_trade', resultado: reais(500), impostoPago: reais(100) },
      { tipo: 'renda_variavel', mes: 3, mercado: 'comum', resultado: reais(-200), impostoPago: 0 },
      { tipo: 'renda_variavel', mes: 3, mercado: 'fii', resultado: reais(300), impostoPago: reais(60) },
      pagamento('pensao_alimenticia', 1000, { prestador: { documento: CPF_FILHO, nome: 'Davi' } }),
      pagamento('pensao_alimenticia', 1000, { prestador: { documento: CPF_FILHO, nome: 'Davi' } }),
      {
        tipo: 'ganho_capital', descricao: 'Venda do terreno', dataAlienacao: '2025-08-20',
        valorAlienacao: reais(120000), custoAquisicao: reais(100000), impostoPago: reais(3000),
      },
    ],
    bens: [{ grupo: '06', codigo: '01', descricao: 'Conta corrente', saldoAnterior: reais(1000), saldoAtual: reais(5000) }],
  })
  const { roteiro } = analisarDeclaracao(entrada, { cpfsEmOutrasDeclaracoes: [] })
  const ficha = (nome: string) => roteiro.find((f) => f.ficha === nome)!

  it('segue a ordem do programa, com Alimentandos e Renda Variável no lugar certo', () => {
    expect(roteiro.map((f) => f.ficha)).toEqual([
      'Identificação do Contribuinte',
      'Alimentandos',
      'Rendimentos Tributáveis Recebidos de Pessoa Física e do Exterior',
      'Pagamentos Efetuados',
      'Bens e Direitos',
      'Ganhos de Capital',
      'Renda Variável',
      'Resumo',
    ])
  })

  it('manda digitar o aluguel já sem as despesas do locador', () => {
    const campos = ficha('Rendimentos Tributáveis Recebidos de Pessoa Física e do Exterior').itens[0]!.campos
    expect(campos).toContainEqual({
      rotulo: 'Aluguéis no ano (já sem IPTU, condomínio e taxa de administração)',
      valor: 'R$ 54.000,00',
    })
  })

  it('junta comuns e day-trade do mês numa linha e separa os fundos imobiliários', () => {
    const itens = ficha('Renda Variável').itens
    expect(itens.map((i) => i.titulo)).toEqual(['Mês 3: Operações Comuns / Day-Trade', 'Mês 3: Operações Fundos Invest. Imob.'])
    expect(itens[0]!.campos).toEqual([
      { rotulo: 'Mercado à vista – ações, operações comuns', valor: '-R$ 200,00' },
      { rotulo: 'Mercado à vista – ações, day-trade', valor: 'R$ 500,00' },
      { rotulo: 'Imposto pago', valor: 'R$ 100,00' },
    ])
  })

  it('liga a pensão à ficha Alimentandos, com cada pessoa uma vez só', () => {
    expect(ficha('Alimentandos').itens.map((i) => i.titulo)).toEqual(['Davi'])
    expect(ficha('Pagamentos Efetuados').itens[0]!.campos).toContainEqual({
      rotulo: 'Alimentando',
      valor: 'Escolha a pessoa cadastrada na ficha Alimentandos',
    })
  })

  it('mostra bens com os dois anos e o resumo com imposto a pagar', () => {
    expect(ficha('Bens e Direitos').itens[0]!.campos.map((c) => c.rotulo)).toEqual([
      'Grupo e código', 'Discriminação', 'Situação em 31/12/2024', 'Situação em 31/12/2025',
    ])
    const resumo = ficha('Resumo')
    expect(resumo.instrucao).toContain('por desconto simplificado')
    expect(resumo.itens[0]!.campos.map((c) => c.rotulo)).toEqual([
      'Total de rendimentos tributáveis', 'Imposto devido', 'Imposto já pago', 'Imposto a pagar', 'Total de bens em 31/12/2025',
    ])
  })
})
```

**Passo 2: Rodar e ver falhar**

Rode: `npx vitest run tests/fiscal/roteiro.test.ts`
Esperado: FAIL, porque `shared/fiscal/index.ts` não existe.

**Passo 3: Criar os rótulos**

`shared/fiscal/rotulos.ts`:

```ts
import type { Parentesco } from './entrada'

export const PARENTESCO: Record<Parentesco, string> = {
  conjuge: 'Cônjuge ou companheiro(a) (escolha a opção certa no programa)',
  filho_ate_21: 'Filho(a) ou enteado(a) até 21 anos',
  filho_universitario_ate_24: 'Filho(a) ou enteado(a) universitário(a) até 24 anos',
  filho_incapaz: 'Filho(a) ou enteado(a) incapacitado(a) para o trabalho',
  pais_avos: 'Pais, avós ou bisavós',
  outro: 'Outro (confira as opções do programa)',
}

/** Rótulo de cada natureza de lançamento, no vocabulário do programa da Receita. */
export const NATUREZA: Record<string, string> = {
  trabalho: 'Trabalho não assalariado',
  aluguel: 'Aluguéis',
  outros: 'Outros',
  lucros_dividendos: 'Lucros e dividendos recebidos',
  poupanca_lci_lca: 'Rendimentos de poupança, LCI e LCA',
  aposentadoria_65: 'Parcela isenta de aposentadoria de quem tem 65 anos ou mais',
  doenca_grave: 'Pensão ou aposentadoria por moléstia grave',
  indenizacoes_fgts: 'Indenizações por rescisão e FGTS',
  aplicacoes_financeiras: 'Rendimentos de aplicações financeiras',
  plr: 'Participação nos lucros ou resultados (PLR)',
  jcp: 'Juros sobre capital próprio',
  medico: 'Médicos',
  dentista: 'Dentistas',
  psicologo: 'Psicólogos',
  fisioterapeuta: 'Fisioterapeutas',
  hospital_clinica_laboratorio: 'Hospitais, clínicas e laboratórios',
  plano_saude: 'Planos de saúde',
  outros_saude: 'Outra despesa de saúde (escolha o código mais próximo)',
  instrucao: 'Instrução (educação)',
  previdencia_privada_pgbl: 'Previdência complementar (PGBL)',
  pensao_alimenticia: 'Pensão alimentícia judicial',
  comum: 'Operações comuns',
  day_trade: 'Day trade',
  fii: 'Fundos imobiliários',
}

export const STATUS_DECLARACAO = {
  rascunho: 'Rascunho',
  revisada: 'Revisada',
  entregue: 'Entregue',
} as const
```

**Passo 4: Implementar o roteiro**

`shared/fiscal/roteiro.ts`:

```ts
import type { ResultadoCalculo } from './calculo'
import { formatarReais, somar } from './dinheiro'
import { formatarDocumento } from './documentos'
import type { DeclaracaoEntrada } from './entrada'
import { doTipo, type LancamentoDo } from './lancamentos'
import { NATUREZA, PARENTESCO } from './rotulos'

export interface CampoRoteiro {
  rotulo: string
  valor: string
}

export interface ItemRoteiro {
  titulo: string
  campos: CampoRoteiro[]
}

export interface FichaRoteiro {
  ficha: string
  instrucao?: string
  itens: ItemRoteiro[]
}

const r = formatarReais

/** "2025-05-10" -> "10/05/2025" */
function formatarData(data: string): string {
  return data.split('-').reverse().join('/')
}

function nomePorCpf(entrada: DeclaracaoEntrada): (cpf: string) => string {
  const nomes = new Map([entrada.titular, ...entrada.dependentes].map((p) => [p.cpf, p.nome]))
  return (cpf) => (cpf === entrada.titular.cpf ? 'Titular' : `Dependente ${nomes.get(cpf) ?? formatarDocumento(cpf)}`)
}

/** Comuns e day-trade dividem a mesma linha mensal no programa, com um só campo de imposto pago. */
function rendaVariavelPorMes(lista: LancamentoDo<'renda_variavel'>[]): ItemRoteiro[] {
  const itens: ItemRoteiro[] = []
  const meses = [...new Set(lista.map((x) => x.mes))].sort((a, b) => a - b)
  for (const mes of meses) {
    const doMes = lista.filter((x) => x.mes === mes)
    const resultado = (mercado: LancamentoDo<'renda_variavel'>['mercado']) =>
      somar(doMes.filter((x) => x.mercado === mercado).map((x) => x.resultado))
    const acoes = doMes.filter((x) => x.mercado !== 'fii')
    if (acoes.length > 0) {
      itens.push({
        titulo: `Mês ${mes}: Operações Comuns / Day-Trade`,
        campos: [
          { rotulo: 'Mercado à vista – ações, operações comuns', valor: r(resultado('comum')) },
          { rotulo: 'Mercado à vista – ações, day-trade', valor: r(resultado('day_trade')) },
          { rotulo: 'Imposto pago', valor: r(somar(acoes.map((x) => x.impostoPago))) },
        ],
      })
    }
    const fii = doMes.filter((x) => x.mercado === 'fii')
    if (fii.length > 0) {
      itens.push({
        titulo: `Mês ${mes}: Operações Fundos Invest. Imob.`,
        campos: [
          { rotulo: 'Resultado do mês', valor: r(resultado('fii')) },
          { rotulo: 'Imposto pago', valor: r(somar(fii.map((x) => x.impostoPago))) },
        ],
      })
    }
  }
  return itens
}

export function gerarRoteiro(entrada: DeclaracaoEntrada, calculo: ResultadoCalculo): FichaRoteiro[] {
  const l = entrada.lancamentos
  const quem = nomePorCpf(entrada)
  const fichas: FichaRoteiro[] = []
  const adicionar = (ficha: FichaRoteiro) => {
    if (ficha.itens.length > 0) fichas.push(ficha)
  }
  const pensoes = doTipo(l, 'pagamento').filter((x) => x.natureza === 'pensao_alimenticia')

  adicionar({
    ficha: 'Identificação do Contribuinte',
    itens: [{
      titulo: entrada.titular.nome,
      campos: [
        { rotulo: 'CPF', valor: formatarDocumento(entrada.titular.cpf) },
        { rotulo: 'Data de nascimento', valor: formatarData(entrada.titular.dataNascimento) },
      ],
    }],
  })

  adicionar({
    ficha: 'Dependentes',
    itens: entrada.dependentes.map((d) => ({
      titulo: d.nome,
      campos: [
        { rotulo: 'Tipo de dependência', valor: PARENTESCO[d.parentesco] },
        { rotulo: 'CPF', valor: formatarDocumento(d.cpf) },
        { rotulo: 'Data de nascimento', valor: formatarData(d.dataNascimento) },
      ],
    })),
  })

  adicionar({
    ficha: 'Alimentandos',
    instrucao: 'Cadastre aqui quem recebe pensão alimentícia judicial. O pagamento só pode ser lançado depois.',
    // Uma pessoa por CPF, mesmo com vários pagamentos de pensão.
    itens: [...new Map(pensoes.map((x) => [x.prestador.documento, x.prestador])).values()].map((p) => ({
      titulo: p.nome,
      campos: [{ rotulo: 'CPF', valor: formatarDocumento(p.documento) }],
    })),
  })

  adicionar({
    ficha: 'Rendimentos Tributáveis Recebidos de Pessoa Jurídica',
    instrucao: 'Rendimentos de dependentes vão na aba Dependentes desta ficha.',
    itens: doTipo(l, 'rendimento_pj').map((x) => ({
      titulo: `${x.fonte.nome} (${quem(x.beneficiarioCpf)})`,
      campos: [
        { rotulo: 'CNPJ/CPF da fonte pagadora', valor: formatarDocumento(x.fonte.documento) },
        { rotulo: 'Rendimentos recebidos de pessoa jurídica', valor: r(x.rendimentos) },
        { rotulo: 'Contribuição previdenciária oficial', valor: r(x.previdenciaOficial) },
        { rotulo: 'Imposto retido na fonte', valor: r(x.impostoRetido) },
        { rotulo: '13º salário', valor: r(x.decimoTerceiro) },
        { rotulo: 'IRRF sobre 13º salário', valor: r(x.impostoRetido13) },
      ],
    })),
  })

  adicionar({
    ficha: 'Rendimentos Tributáveis Recebidos de Pessoa Física e do Exterior',
    instrucao:
      'Se você usou o carnê-leão web, importe os dados dele. Sem ele, distribua os valores pelos meses em que recebeu. Rendimentos de dependentes vão na aba Dependentes.',
    itens: doTipo(l, 'rendimento_pf').map((x) => ({
      titulo: `${NATUREZA[x.natureza]}: ${x.pagador.nome} (${quem(x.beneficiarioCpf)})`,
      campos: [
        { rotulo: 'CPF do pagador', valor: formatarDocumento(x.pagador.documento) },
        x.natureza === 'aluguel'
          ? {
              rotulo: 'Aluguéis no ano (já sem IPTU, condomínio e taxa de administração)',
              valor: r(Math.max(0, x.valor - x.despesasAluguel)),
            }
          : { rotulo: `${NATUREZA[x.natureza]} no ano`, valor: r(x.valor) },
        { rotulo: 'Previdência oficial', valor: r(x.previdenciaOficial) },
        { rotulo: 'DARF pago (código 0190, carnê-leão)', valor: r(x.carneLeaoPago) },
      ],
    })),
  })

  adicionar({
    ficha: 'Rendimentos Isentos e Não Tributáveis',
    instrucao: 'Para rendimentos de dependentes, escolha o dependente como beneficiário.',
    itens: doTipo(l, 'rendimento_isento').map((x) => ({
      titulo: `${NATUREZA[x.natureza]} (${quem(x.beneficiarioCpf)})`,
      campos: [
        { rotulo: 'Fonte pagadora', valor: `${x.fonte.nome} (${formatarDocumento(x.fonte.documento)})` },
        { rotulo: 'Valor', valor: r(x.valor) },
      ],
    })),
  })

  adicionar({
    ficha: 'Rendimentos Sujeitos à Tributação Exclusiva/Definitiva',
    instrucao: 'O 13º salário já entra pela ficha de rendimentos de pessoa jurídica. Para dependentes, escolha o dependente como beneficiário.',
    itens: doTipo(l, 'rendimento_exclusivo').map((x) => ({
      titulo: `${NATUREZA[x.natureza]} (${quem(x.beneficiarioCpf)})`,
      campos: [
        { rotulo: 'Fonte pagadora', valor: `${x.fonte.nome} (${formatarDocumento(x.fonte.documento)})` },
        { rotulo: 'Valor líquido', valor: r(x.valor) },
      ],
    })),
  })

  adicionar({
    ficha: 'Pagamentos Efetuados',
    instrucao: 'Escolha no programa o código que corresponde ao tipo indicado em cada item.',
    itens: doTipo(l, 'pagamento').map((x) => ({
      titulo: `${NATUREZA[x.natureza]}: ${x.prestador.nome}`,
      campos: [
        { rotulo: 'CPF/CNPJ do beneficiário do pagamento', valor: formatarDocumento(x.prestador.documento) },
        x.natureza === 'pensao_alimenticia'
          ? { rotulo: 'Alimentando', valor: 'Escolha a pessoa cadastrada na ficha Alimentandos' }
          : { rotulo: 'Pago para', valor: quem(x.beneficiarioCpf) },
        { rotulo: 'Valor pago', valor: r(x.valor) },
        { rotulo: 'Parcela não dedutível/reembolsada', valor: r(x.reembolso) },
      ],
    })),
  })

  adicionar({
    ficha: 'Bens e Direitos',
    itens: entrada.bens.map((b) => ({
      titulo: b.descricao,
      campos: [
        { rotulo: 'Grupo e código', valor: `${b.grupo} / ${b.codigo}` },
        { rotulo: 'Discriminação', valor: b.descricao },
        { rotulo: `Situação em 31/12/${entrada.anoCalendario - 1}`, valor: r(b.saldoAnterior) },
        { rotulo: `Situação em 31/12/${entrada.anoCalendario}`, valor: r(b.saldoAtual) },
      ],
    })),
  })

  adicionar({
    ficha: 'Ganhos de Capital',
    instrucao: 'Apure cada venda no programa GCAP e use a opção de importar GCAP na declaração.',
    itens: doTipo(l, 'ganho_capital').map((x) => ({
      titulo: x.descricao,
      campos: [
        { rotulo: 'Data da venda', valor: formatarData(x.dataAlienacao) },
        { rotulo: 'Ganho estimado sem isenções', valor: r(Math.max(0, x.valorAlienacao - x.custoAquisicao)) },
        { rotulo: 'Imposto pago', valor: r(x.impostoPago) },
      ],
    })),
  })

  adicionar({
    ficha: 'Renda Variável',
    instrucao:
      'Ações e day-trade ficam na subficha Operações Comuns / Day-Trade, na linha Mercado à vista – ações. Lucros com opções ou futuros vão na linha do mercado certo. Fundos imobiliários ficam na subficha Operações Fundos Invest. Imob. Meses sem operação ficam zerados.',
    itens: rendaVariavelPorMes(doTipo(l, 'renda_variavel')),
  })

  const escolhido = calculo[calculo.recomendado]
  fichas.push({
    ficha: 'Resumo',
    instrucao: `Na hora de entregar, escolha o modelo ${calculo.recomendado === 'completo' ? 'por deduções legais (completo)' : 'por desconto simplificado'} e confira se o programa chegou aos mesmos valores.`,
    itens: [{
      titulo: 'Valores esperados',
      campos: [
        { rotulo: 'Total de rendimentos tributáveis', valor: r(calculo.totais.tributaveis) },
        { rotulo: 'Imposto devido', valor: r(escolhido.impostoDevido) },
        { rotulo: 'Imposto já pago', valor: r(calculo.totais.impostoPago) },
        {
          rotulo: escolhido.saldo > 0 ? 'Imposto a pagar' : escolhido.saldo < 0 ? 'Imposto a restituir' : 'Imposto a pagar ou restituir',
          valor: r(Math.abs(escolhido.saldo)),
        },
        { rotulo: `Total de bens em 31/12/${entrada.anoCalendario}`, valor: r(somar(entrada.bens.map((b) => b.saldoAtual))) },
      ],
    }],
  })

  return fichas
}
```

**Passo 5: Criar o ponto de entrada do motor**

`shared/fiscal/index.ts`:

```ts
import { gerarAlertas, type Alerta, type ContextoAlertas } from './alertas'
import { calcularDeclaracao, type ResultadoCalculo } from './calculo'
import type { DeclaracaoEntrada } from './entrada'
import { obterRegras } from './regras'
import { gerarRoteiro, type FichaRoteiro } from './roteiro'

export interface Analise {
  calculo: ResultadoCalculo
  alertas: Alerta[]
  roteiro: FichaRoteiro[]
}

/** Ponto de entrada do motor fiscal: uma declaração entra, cálculo + alertas + roteiro saem. */
export function analisarDeclaracao(entrada: DeclaracaoEntrada, contexto: ContextoAlertas): Analise {
  const regras = obterRegras(entrada.anoCalendario)
  const calculo = calcularDeclaracao(entrada, regras)
  return {
    calculo,
    alertas: gerarAlertas(entrada, calculo, regras, contexto),
    roteiro: gerarRoteiro(entrada, calculo),
  }
}

export type { Alerta, ContextoAlertas } from './alertas'
export type { ResultadoCalculo, ResultadoModelo, Deducoes } from './calculo'
export type { DeclaracaoEntrada, DependenteEntrada, PessoaEntrada, BemEntrada, Parentesco } from './entrada'
export type { FichaRoteiro, ItemRoteiro, CampoRoteiro } from './roteiro'
export type { Lancamento, TipoLancamento, LancamentoDo } from './lancamentos'
export { lancamento as esquemaLancamento } from './lancamentos'
export { anosSuportados } from './regras'
export { descreverSaldo, formatarReais, reais } from './dinheiro'
export { formatarDocumento, cpfValido } from './documentos'
```

**Passo 6: Rodar e ver passar**

Rode: `npx vitest run tests/fiscal/roteiro.test.ts`
Esperado: PASS, 8 testes.

**Passo 7: Commit**

```bash
git add shared/fiscal/rotulos.ts shared/fiscal/roteiro.ts shared/fiscal/index.ts tests/fiscal/roteiro.test.ts
git commit -m "feat(fiscal): roteiro de preenchimento e ponto de entrada do motor"
```

### Tarefa 10: Formulários guiados

Cada tipo de lançamento tem um formulário descrito como dados. A tela renderiza qualquer formulário a partir dessa descrição. As dicas apontam o quadro e a linha do informe de rendimentos padrão.

A conversão de dinheiro é estrita de propósito. "5.000" vale cinco mil reais, como o brasileiro escreve. Texto ambíguo, como "1,2,3", vira NaN e é recusado com o nome do campo, em vez de virar um valor errado.

**Arquivos:**
- Criar: `shared/fiscal/formularios.ts`
- Teste: `tests/fiscal/formularios.test.ts`

**Passo 1: Escrever o teste**

```ts
import { describe, expect, it } from 'vitest'
import {
  camposInvalidos,
  centavosParaTexto,
  formularios,
  montarLancamento,
  obterFormulario,
  resumirLancamento,
  textoParaCentavos,
} from '../../shared/fiscal/formularios'
import { lancamento } from '../../shared/fiscal/lancamentos'
import { CNPJ_EMPRESA, CPF_TITULAR, pagamento } from './fixtures'

describe('formularios', () => {
  it('existe um formulário para cada tipo de lançamento', () => {
    const tipos = lancamento.options.map((o) => o.shape.tipo.value)
    expect(formularios.map((f) => f.tipo).toSorted()).toEqual(tipos.toSorted())
  })

  it('monta um informe de rendimentos válido a partir dos textos digitados', () => {
    const objeto = montarLancamento(obterFormulario('rendimento_pj'), {
      beneficiarioCpf: '529.982.247-25',
      'fonte.nome': 'Empresa Exemplo',
      'fonte.documento': '11.222.333/0001-81',
      aposentadoria: 'nao',
      rendimentos: '100.000,50',
      previdenciaOficial: '9000',
      impostoRetido: '12000.10',
      decimoTerceiro: '',
      impostoRetido13: '0',
    })

    expect(objeto).toEqual({
      tipo: 'rendimento_pj',
      beneficiarioCpf: CPF_TITULAR,
      fonte: { nome: 'Empresa Exemplo', documento: CNPJ_EMPRESA },
      aposentadoria: false,
      rendimentos: 10000050,
      previdenciaOficial: 900000,
      impostoRetido: 1200010,
      decimoTerceiro: 0,
      impostoRetido13: 0,
    })
    expect(lancamento.safeParse(objeto).success).toBe(true)
  })

  it('aceita resultado negativo em renda variável', () => {
    const objeto = montarLancamento(obterFormulario('renda_variavel'), {
      mes: '3', mercado: 'comum', resultado: '-1.500,00', impostoPago: '0',
    })
    expect(objeto).toMatchObject({ mes: 3, resultado: -150000 })
    expect(lancamento.safeParse(objeto).success).toBe(true)
  })
})

describe('conversões e resumo', () => {
  it('converte textos de dinheiro nos dois sentidos', () => {
    expect(textoParaCentavos('1.234,56')).toBe(123456)
    expect(textoParaCentavos('')).toBe(0)
    expect(centavosParaTexto(123456)).toBe('1234,56')
    expect(textoParaCentavos(centavosParaTexto(-5050))).toBe(-5050)
  })

  it('resume um pagamento numa linha', () => {
    expect(resumirLancamento(pagamento('dentista', 300))).toEqual({
      titulo: 'Pagamento dedutível (saúde, educação, PGBL, pensão)',
      detalhe: 'Dentistas: Prestador Exemplo',
      valor: 30000,
    })
  })
})

describe('documento digitado no formulário', () => {
  it('normaliza CNPJ alfanumérico digitado com máscara e em minúsculas', () => {
    const objeto = montarLancamento(obterFormulario('rendimento_isento'), {
      natureza: 'lucros_dividendos',
      beneficiarioCpf: CPF_TITULAR,
      'fonte.nome': 'Empresa Nova',
      'fonte.documento': '12.abc.345/01de-35',
      valor: '1000',
    })
    expect(objeto).toMatchObject({ fonte: { documento: '12ABC34501DE35' } })
    expect(lancamento.safeParse(objeto).success).toBe(true)
  })
})

describe('valores digitados no formato brasileiro', () => {
  it.each([
    ['1.234,56', 123456],
    ['1234,56', 123456],
    ['5.000', 500000],
    ['1.234', 123400],
    ['12.345', 1234500],
    ['1.234.567', 123456700],
    ['R$ 1.234,56', 123456],
    ['1 234,56', 123456],
    ['1234.56', 123456],
    ['1.5', 150],
    ['-50,00', -5000],
    ['', 0],
  ])('"%s" vira %i centavos', (texto, esperado) => {
    expect(textoParaCentavos(texto)).toBe(esperado)
  })

  it.each(['1,2,3', '1e3', '0x10', '10,005', '1.234,5.6', 'abc'])('recusa "%s" em vez de adivinhar', (texto) => {
    expect(textoParaCentavos(texto)).toBeNaN()
  })

  it('aponta os campos de dinheiro com valor inválido pelo rótulo', () => {
    const formulario = obterFormulario('ganho_capital')
    expect(camposInvalidos(formulario, { valorAlienacao: '80.000', custoAquisicao: '1,2,3', impostoPago: '' })).toEqual([
      'Quanto você pagou pelo bem',
    ])
  })
})

describe('todos os formulários', () => {
  const exemplo: Record<string, string> = {
    dinheiro: '100,00',
    dinheiro_com_sinal: '-50,00',
    texto: 'Exemplo',
    documento: CNPJ_EMPRESA,
    pessoa: CPF_TITULAR,
    sim_nao: 'nao',
    mes: '3',
    data: '2025-05-10',
  }

  it.each(formularios.map((f) => [f.tipo, f] as const))('%s gera um lançamento válido', (_, formulario) => {
    const valores = Object.fromEntries(
      formulario.campos.map((c) => [c.caminho, c.tipo === 'opcao' ? c.opcoes![0]!.valor : exemplo[c.tipo]!]),
    )
    expect(lancamento.safeParse(montarLancamento(formulario, valores)).success).toBe(true)
  })
})
```

**Passo 2: Rodar e ver falhar**

Rode: `npx vitest run tests/fiscal/formularios.test.ts`
Esperado: FAIL, porque `shared/fiscal/formularios.ts` não existe.

**Passo 3: Implementar**

```ts
import { reais, type Centavos } from './dinheiro'
import { normalizarDocumento } from './documentos'
import {
  pagamento,
  rendaVariavel,
  rendimentoExclusivo,
  rendimentoIsento,
  rendimentoPF,
  type Lancamento,
  type TipoLancamento,
} from './lancamentos'
import { NATUREZA } from './rotulos'

export type TipoCampo = 'dinheiro' | 'dinheiro_com_sinal' | 'texto' | 'documento' | 'pessoa' | 'opcao' | 'sim_nao' | 'mes' | 'data'

export interface CampoFormulario {
  /** Caminho no objeto do lançamento. Ex.: "fonte.documento". */
  caminho: string
  rotulo: string
  tipo: TipoCampo
  dica?: string
  opcoes?: { valor: string; rotulo: string }[]
}

export interface Formulario {
  tipo: TipoLancamento
  titulo: string
  descricao: string
  campos: CampoFormulario[]
}

/** Opções tiradas do próprio esquema Zod, para o formulário nunca divergir da validação. */
const opcoes = (valores: readonly string[]) => valores.map((valor) => ({ valor, rotulo: NATUREZA[valor] ?? valor }))
const pessoa: CampoFormulario = { caminho: 'beneficiarioCpf', rotulo: 'De quem é', tipo: 'pessoa' }
const fonte = (rotulo = 'Fonte pagadora'): CampoFormulario[] => [
  { caminho: 'fonte.nome', rotulo, tipo: 'texto' },
  { caminho: 'fonte.documento', rotulo: `CNPJ ou CPF (${rotulo.toLowerCase()})`, tipo: 'documento', dica: 'Com ou sem pontuação' },
]

export const formularios: Formulario[] = [
  {
    tipo: 'rendimento_pj',
    titulo: 'Informe de rendimentos (salário, aposentadoria, pró-labore)',
    descricao:
      'Copie os valores do informe que a empresa ou o INSS entrega até o fim de fevereiro. As linhas 3 e 4 do quadro 3 entram como pagamento dedutível (PGBL ou pensão), o quadro 4 como rendimento isento e a linha 3 do quadro 5 (PLR) como tributação exclusiva.',
    campos: [
      pessoa,
      ...fonte(),
      { caminho: 'aposentadoria', rotulo: 'É aposentadoria ou pensão?', tipo: 'sim_nao', dica: 'Do INSS ou de regime próprio de servidor' },
      { caminho: 'rendimentos', rotulo: 'Total dos rendimentos', tipo: 'dinheiro', dica: 'Quadro 3, linha 1 do informe' },
      { caminho: 'previdenciaOficial', rotulo: 'Contribuição previdenciária oficial', tipo: 'dinheiro', dica: 'Quadro 3, linha 2' },
      { caminho: 'impostoRetido', rotulo: 'Imposto retido na fonte', tipo: 'dinheiro', dica: 'Quadro 3, linha 5' },
      { caminho: 'decimoTerceiro', rotulo: '13º salário', tipo: 'dinheiro', dica: 'Quadro 5, linha 1' },
      { caminho: 'impostoRetido13', rotulo: 'IRRF sobre o 13º', tipo: 'dinheiro', dica: 'Quadro 5, linha 2' },
    ],
  },
  {
    tipo: 'rendimento_pf',
    titulo: 'Recebimento de pessoa física (autônomo, aluguel)',
    descricao: 'Valores recebidos de pessoas físicas no ano, somados.',
    campos: [
      { caminho: 'natureza', rotulo: 'Tipo', tipo: 'opcao', opcoes: opcoes(rendimentoPF.shape.natureza.options) },
      pessoa,
      { caminho: 'pagador.nome', rotulo: 'Quem pagou', tipo: 'texto' },
      { caminho: 'pagador.documento', rotulo: 'CPF de quem pagou', tipo: 'documento', dica: 'Com ou sem pontuação' },
      { caminho: 'valor', rotulo: 'Total recebido no ano', tipo: 'dinheiro' },
      { caminho: 'despesasAluguel', rotulo: 'Despesas do aluguel pagas por você', tipo: 'dinheiro', dica: 'IPTU, condomínio e taxa da imobiliária. Zero se não for aluguel.' },
      { caminho: 'previdenciaOficial', rotulo: 'INSS pago como autônomo', tipo: 'dinheiro' },
      { caminho: 'carneLeaoPago', rotulo: 'Carnê-leão pago no ano', tipo: 'dinheiro' },
    ],
  },
  {
    tipo: 'rendimento_isento',
    titulo: 'Rendimento isento',
    descricao: 'Lucros e dividendos, poupança, LCI, LCA, aposentadoria isenta e outros.',
    campos: [
      { caminho: 'natureza', rotulo: 'Tipo', tipo: 'opcao', opcoes: opcoes(rendimentoIsento.shape.natureza.options) },
      pessoa,
      ...fonte(),
      { caminho: 'valor', rotulo: 'Valor', tipo: 'dinheiro', dica: 'Quadro 4 do informe de rendimentos, ou o informe do banco' },
    ],
  },
  {
    tipo: 'rendimento_exclusivo',
    titulo: 'Rendimento de tributação exclusiva',
    descricao: 'Aplicações financeiras, PLR e juros sobre capital próprio. O 13º vai no informe de rendimentos.',
    campos: [
      { caminho: 'natureza', rotulo: 'Tipo', tipo: 'opcao', opcoes: opcoes(rendimentoExclusivo.shape.natureza.options) },
      pessoa,
      ...fonte(),
      { caminho: 'valor', rotulo: 'Valor líquido', tipo: 'dinheiro', dica: 'Quadro 5, linha 3 do informe (PLR), ou o informe do banco' },
      { caminho: 'impostoRetido', rotulo: 'Imposto retido', tipo: 'dinheiro' },
    ],
  },
  {
    tipo: 'pagamento',
    titulo: 'Pagamento dedutível (saúde, educação, PGBL, pensão)',
    descricao: 'Cada recibo ou informe de pagamento. Guarde o comprovante por 5 anos.',
    campos: [
      {
        caminho: 'natureza', rotulo: 'Tipo', tipo: 'opcao',
        opcoes: opcoes(pagamento.shape.natureza.options),
      },
      { ...pessoa, rotulo: 'Para quem foi o pagamento' },
      { caminho: 'prestador.nome', rotulo: 'Quem recebeu', tipo: 'texto' },
      { caminho: 'prestador.documento', rotulo: 'CNPJ ou CPF de quem recebeu', tipo: 'documento', dica: 'Com ou sem pontuação' },
      { caminho: 'valor', rotulo: 'Valor pago', tipo: 'dinheiro' },
      { caminho: 'reembolso', rotulo: 'Valor reembolsado', tipo: 'dinheiro', dica: 'Pelo plano de saúde ou empresa. Zero se não houve.' },
    ],
  },
  {
    tipo: 'renda_variavel',
    titulo: 'Resultado mensal em bolsa',
    descricao: 'Lucro ou prejuízo do mês, do relatório da corretora. Um lançamento por mês e mercado.',
    campos: [
      { caminho: 'mes', rotulo: 'Mês', tipo: 'mes' },
      { caminho: 'mercado', rotulo: 'Mercado', tipo: 'opcao', opcoes: opcoes(rendaVariavel.shape.mercado.options) },
      { caminho: 'resultado', rotulo: 'Resultado do mês', tipo: 'dinheiro_com_sinal', dica: 'Use sinal de menos para prejuízo' },
      { caminho: 'impostoPago', rotulo: 'Imposto pago no mês (DARF)', tipo: 'dinheiro' },
    ],
  },
  {
    tipo: 'ganho_capital',
    titulo: 'Venda de bem (imóvel, veículo, cripto)',
    descricao: 'O app registra a venda e lembra de apurar no programa GCAP.',
    campos: [
      { caminho: 'descricao', rotulo: 'O que foi vendido', tipo: 'texto' },
      { caminho: 'dataAlienacao', rotulo: 'Data da venda', tipo: 'data' },
      { caminho: 'valorAlienacao', rotulo: 'Valor da venda', tipo: 'dinheiro' },
      { caminho: 'custoAquisicao', rotulo: 'Quanto você pagou pelo bem', tipo: 'dinheiro', dica: 'Custo de aquisição' },
      { caminho: 'impostoPago', rotulo: 'Imposto pago', tipo: 'dinheiro' },
    ],
  },
]

export function obterFormulario(tipo: TipoLancamento): Formulario {
  const formulario = formularios.find((f) => f.tipo === tipo)
  if (!formulario) throw new Error(`Formulário inexistente: ${tipo}`)
  return formulario
}

/**
 * Converte o valor digitado em centavos. Texto vazio vale zero.
 * Formato brasileiro: "1.234,56", "1234,56", "-50,00", "R$ 1.234,56" e "5.000" (cinco mil).
 * Ponto decimal só com 1 ou 2 casas: "1234.56", "1.5".
 * Qualquer outra coisa ("1,2,3", "1e3", "10,005") vira NaN, para ser recusada em vez de virar um valor errado.
 */
export function textoParaCentavos(texto: string): Centavos {
  const limpo = texto.trim().replace(/^R\$/i, '').replace(/\s/g, '')
  if (limpo === '') return 0
  if (/^[-+]?(\d{1,3}(\.\d{3})+|\d+)(,\d{1,2})?$/.test(limpo)) {
    return reais(Number(limpo.replace(/\./g, '').replace(',', '.')))
  }
  if (/^[-+]?\d+\.\d{1,2}$/.test(limpo)) return reais(Number(limpo))
  return Number.NaN
}

/** Rótulos dos campos de dinheiro com texto que não é um valor. Use antes de enviar o formulário. */
export function camposInvalidos(formulario: Formulario, valores: Record<string, string>): string[] {
  return formulario.campos
    .filter((c) => (c.tipo === 'dinheiro' || c.tipo === 'dinheiro_com_sinal') && Number.isNaN(textoParaCentavos(valores[c.caminho] ?? '')))
    .map((c) => c.rotulo)
}

/** 123456 -> "1234,56", o formato que os campos de texto aceitam de volta. */
export function centavosParaTexto(valor: Centavos): string {
  return (valor / 100).toFixed(2).replace('.', ',')
}

function converter(campo: CampoFormulario, bruto: string): unknown {
  const texto = bruto.trim()
  switch (campo.tipo) {
    case 'dinheiro':
    case 'dinheiro_com_sinal':
      return textoParaCentavos(texto)
    case 'sim_nao':
      return texto === 'sim'
    case 'mes':
      return Number(texto)
    case 'documento':
      return normalizarDocumento(texto)
    case 'pessoa':
      return texto.replace(/\D/g, '')
    default:
      return texto
  }
}

/** Transforma os textos digitados no formulário no objeto do lançamento (a validação fica com o Zod). */
export function montarLancamento(formulario: Formulario, valores: Record<string, string>): Record<string, unknown> {
  const resultado: Record<string, unknown> = { tipo: formulario.tipo }
  for (const campo of formulario.campos) {
    const partes = campo.caminho.split('.')
    let alvo = resultado
    for (const parte of partes.slice(0, -1)) {
      alvo = (alvo[parte] ??= {}) as Record<string, unknown>
    }
    alvo[partes.at(-1)!] = converter(campo, valores[campo.caminho] ?? '')
  }
  return resultado
}

const VALOR_PRINCIPAL: { [T in TipoLancamento]: (l: Extract<Lancamento, { tipo: T }>) => Centavos } = {
  rendimento_pj: (l) => l.rendimentos,
  rendimento_pf: (l) => l.valor,
  rendimento_isento: (l) => l.valor,
  rendimento_exclusivo: (l) => l.valor,
  pagamento: (l) => l.valor,
  renda_variavel: (l) => l.resultado,
  ganho_capital: (l) => l.valorAlienacao,
}

/** Uma linha legível para listar o lançamento na tela. */
export function resumirLancamento(l: Lancamento): { titulo: string; detalhe: string; valor: Centavos } {
  const titulo = obterFormulario(l.tipo).titulo
  // O TypeScript não liga o tipo de `l` à entrada certa do mapa, por isso a conversão.
  const valor = (VALOR_PRINCIPAL[l.tipo] as (x: Lancamento) => Centavos)(l)
  switch (l.tipo) {
    case 'rendimento_pj':
    case 'rendimento_isento':
    case 'rendimento_exclusivo':
      return { titulo, detalhe: 'natureza' in l ? `${NATUREZA[l.natureza]}: ${l.fonte.nome}` : l.fonte.nome, valor }
    case 'rendimento_pf':
      return { titulo, detalhe: `${NATUREZA[l.natureza]}: ${l.pagador.nome}`, valor }
    case 'pagamento':
      return { titulo, detalhe: `${NATUREZA[l.natureza]}: ${l.prestador.nome}`, valor }
    case 'renda_variavel':
      return { titulo, detalhe: `Mês ${l.mes}, ${NATUREZA[l.mercado]}`, valor }
    case 'ganho_capital':
      return { titulo, detalhe: l.descricao, valor }
  }
}
```

**Passo 4: Rodar a suíte inteira do motor**

Rode: `npx vitest run tests/fiscal`
Esperado: PASS, 113 testes em 9 arquivos.

**Passo 5: Commit**

```bash
git add shared/fiscal/formularios.ts tests/fiscal/formularios.test.ts
git commit -m "feat(fiscal): formulários guiados por tipo de lançamento"
```

### Tarefa 11: Comparar o motor com uma declaração real

Os valores das regras já foram conferidos com as fontes oficiais na Tarefa 4. Falta confirmar que o motor chega ao mesmo imposto que o programa da Receita num caso real. Esta tarefa é manual, porque usa os dados de uma declaração da família. Ela pode ser feita em paralelo com as fases 2 e 3.

**Arquivos:**
- Criar: `tests/fiscal/caso-real-2025.test.ts`

**Passo 1: Escolher a declaração**

Escolha uma declaração da família do ano-calendário 2025, já entregue em 2026. Separe o recibo de entrega e os informes usados nela.

**Passo 2: Gravar o caso como teste**

Lance os mesmos dados no motor e compare com o "imposto devido" do recibo nos dois modelos. Troque nomes e CPFs pelos dos dados de teste antes de gravar:

```ts
import { describe, expect, it } from 'vitest'
import { calcularDeclaracao } from '../../shared/fiscal/calculo'
import { reais } from '../../shared/fiscal/dinheiro'
import { obterRegras } from '../../shared/fiscal/regras'
import { entradaBase, pagamento, salario } from './fixtures'

describe('caso real anonimizado, ano-calendário 2025', () => {
  it('bate com o imposto devido do programa da Receita', () => {
    const entrada = entradaBase({
      lancamentos: [
        // Copie aqui os valores do informe e dos recibos, trocando nomes e CPFs.
        salario(0, { previdenciaOficial: reais(0), impostoRetido: reais(0) }),
        pagamento('medico', 0),
      ],
    })
    const r = calcularDeclaracao(entrada, obterRegras(2025))
    // Valores do recibo de entrega. Diferença de até 1 centavo é arredondamento.
    expect(Math.abs(r.completo.impostoDevido - reais(0))).toBeLessThanOrEqual(1)
    expect(Math.abs(r.simplificado.impostoDevido - reais(0))).toBeLessThanOrEqual(1)
  })
})
```

Se a diferença passar de 1 centavo, ache a regra errada antes de seguir.

**Passo 3: Rever 2026 quando sair o IRPF 2027**

Quando a Receita publicar o programa do IRPF 2027, por volta de março de 2027, confira de novo o arquivo `2026.ts`. Só então mude `pendenteVerificacao` para `false`.

**Passo 4: Commit**

```bash
git add tests/fiscal/caso-real-2025.test.ts
git commit -m "test(fiscal): compara o motor com declaração real de 2025"
```

---

## Fase 2: Banco de dados e API

### Tarefa 12: Esquema do banco e migração

Uma pessoa da família existe uma vez só na tabela `pessoas`, seja titular ou dependente. A tabela `dependentes` repete o ano-calendário para o próprio banco impedir que alguém seja dependente em duas declarações do mesmo ano.

**Arquivos:**
- Criar: `server/db/schema.ts`, `server/db/cliente.ts`, `drizzle.config.ts`
- Teste: `tests/server/cliente.test.ts`
- Gerado: `server/db/migracoes/0000_inicial.sql` e `server/db/migracoes/meta/`

**Passo 1: Escrever o esquema**

`server/db/schema.ts`:

```ts
import { integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
import type { Lancamento } from '../../shared/fiscal/lancamentos'

export const pessoas = sqliteTable('pessoas', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  nome: text('nome').notNull(),
  cpf: text('cpf').notNull().unique(),
  dataNascimento: text('data_nascimento').notNull(),
})

export const declaracoes = sqliteTable(
  'declaracoes',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    pessoaId: integer('pessoa_id').notNull().references(() => pessoas.id),
    anoCalendario: integer('ano_calendario').notNull(),
    status: text('status', { enum: ['rascunho', 'revisada', 'entregue'] }).notNull().default('rascunho'),
  },
  (t) => [uniqueIndex('declaracao_pessoa_ano').on(t.pessoaId, t.anoCalendario)],
)

export const dependentes = sqliteTable(
  'dependentes',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    declaracaoId: integer('declaracao_id').notNull().references(() => declaracoes.id, { onDelete: 'cascade' }),
    pessoaId: integer('pessoa_id').notNull().references(() => pessoas.id),
    // Repetido aqui para o banco garantir: uma pessoa é dependente em no máximo uma declaração por ano.
    anoCalendario: integer('ano_calendario').notNull(),
    parentesco: text('parentesco', {
      enum: ['conjuge', 'filho_ate_21', 'filho_universitario_ate_24', 'filho_incapaz', 'pais_avos', 'outro'],
    }).notNull(),
  },
  (t) => [uniqueIndex('dependente_pessoa_ano').on(t.pessoaId, t.anoCalendario)],
)

export const lancamentos = sqliteTable('lancamentos', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  declaracaoId: integer('declaracao_id').notNull().references(() => declaracoes.id, { onDelete: 'cascade' }),
  tipo: text('tipo').notNull(),
  dados: text('dados', { mode: 'json' }).$type<Lancamento>().notNull(),
})

export const bens = sqliteTable('bens', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  declaracaoId: integer('declaracao_id').notNull().references(() => declaracoes.id, { onDelete: 'cascade' }),
  grupo: text('grupo').notNull(),
  codigo: text('codigo').notNull(),
  descricao: text('descricao').notNull(),
  saldoAnterior: integer('saldo_anterior').notNull().default(0),
  saldoAtual: integer('saldo_atual').notNull().default(0),
})
```

**Passo 2: Configurar o drizzle-kit**

`drizzle.config.ts`:

```ts
import { defineConfig } from 'drizzle-kit'

export default defineConfig({
  dialect: 'sqlite',
  schema: './server/db/schema.ts',
  out: './server/db/migracoes',
})
```

**Passo 3: Gerar a migração**

Rode: `npm run db:generate -- --name inicial`
Esperado: `5 tables` e o arquivo `server/db/migracoes/0000_inicial.sql`. O conteúdo deve ser este:

```sql
CREATE TABLE `bens` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`declaracao_id` integer NOT NULL,
	`grupo` text NOT NULL,
	`codigo` text NOT NULL,
	`descricao` text NOT NULL,
	`saldo_anterior` integer DEFAULT 0 NOT NULL,
	`saldo_atual` integer DEFAULT 0 NOT NULL,
	FOREIGN KEY (`declaracao_id`) REFERENCES `declaracoes`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `declaracoes` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`pessoa_id` integer NOT NULL,
	`ano_calendario` integer NOT NULL,
	`status` text DEFAULT 'rascunho' NOT NULL,
	FOREIGN KEY (`pessoa_id`) REFERENCES `pessoas`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `declaracao_pessoa_ano` ON `declaracoes` (`pessoa_id`,`ano_calendario`);--> statement-breakpoint
CREATE TABLE `dependentes` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`declaracao_id` integer NOT NULL,
	`pessoa_id` integer NOT NULL,
	`ano_calendario` integer NOT NULL,
	`parentesco` text NOT NULL,
	FOREIGN KEY (`declaracao_id`) REFERENCES `declaracoes`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`pessoa_id`) REFERENCES `pessoas`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `dependente_pessoa_ano` ON `dependentes` (`pessoa_id`,`ano_calendario`);--> statement-breakpoint
CREATE TABLE `lancamentos` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`declaracao_id` integer NOT NULL,
	`tipo` text NOT NULL,
	`dados` text NOT NULL,
	FOREIGN KEY (`declaracao_id`) REFERENCES `declaracoes`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `pessoas` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`nome` text NOT NULL,
	`cpf` text NOT NULL,
	`data_nascimento` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `pessoas_cpf_unique` ON `pessoas` (`cpf`);
```

**Passo 4: Escrever o cliente do banco**

O cliente aplica as migrações sempre que abre o banco. Nos testes, o banco fica em memória.

As migrações rodam com as chaves estrangeiras desligadas. O migrator do Drizzle usa uma transação, onde `PRAGMA foreign_keys` não tem efeito. Uma migração futura que recriasse a tabela `declaracoes` apagaria em cascata dependentes, lançamentos e bens. Depois da migração, o cliente confere a integridade e religa as chaves.

`server/db/cliente.ts`:

```ts
import { mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import { migrate } from 'drizzle-orm/better-sqlite3/migrator'
import * as schema from './schema'

/** Abre (ou cria) o banco e aplica as migrações pendentes. Use ':memory:' nos testes. */
export function criarBanco(arquivo: string) {
  if (arquivo !== ':memory:') mkdirSync(dirname(arquivo), { recursive: true })
  const sqlite = new Database(arquivo)
  sqlite.pragma('journal_mode = WAL')
  // As migrações rodam com chaves estrangeiras desligadas. O migrator usa uma transação, onde
  // PRAGMA foreign_keys não tem efeito, e recriar `declaracoes` apagaria em cascata dependentes,
  // lançamentos e bens. Depois conferimos a integridade e religamos.
  sqlite.pragma('foreign_keys = OFF')
  const db = drizzle(sqlite, { schema })
  migrate(db, { migrationsFolder: resolve('server/db/migracoes') })
  const violacoes = sqlite.pragma('foreign_key_check') as unknown[]
  if (violacoes.length > 0) {
    throw new Error(`A migração deixou chaves estrangeiras inválidas: ${JSON.stringify(violacoes)}`)
  }
  sqlite.pragma('foreign_keys = ON')
  return db
}

export type BancoDeDados = ReturnType<typeof criarBanco>
```

**Passo 5: Testar o cliente**

`tests/server/cliente.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import { criarBanco } from '../../server/db/cliente'
import { declaracoes } from '../../server/db/schema'

describe('criarBanco', () => {
  it('aplica as migrações e deixa as chaves estrangeiras ligadas', () => {
    const db = criarBanco(':memory:')
    expect(db.$client.pragma('foreign_keys', { simple: true })).toBe(1)
    // Declaração de uma pessoa que não existe precisa ser recusada.
    expect(() => db.insert(declaracoes).values({ pessoaId: 999, anoCalendario: 2025 }).run()).toThrow(/FOREIGN KEY/)
  })
})
```

Rode: `npx vitest run tests/server/cliente.test.ts`
Esperado: PASS, 1 teste.

**Passo 6: Commit**

```bash
git add server/db drizzle.config.ts tests/server/cliente.test.ts
git commit -m "feat(db): esquema SQLite e migração inicial"
```

### Tarefa 13: Repositório de pessoas

**Arquivos:**
- Criar: `server/repositorio/erros.ts`, `server/repositorio/pessoas.ts`
- Criar: `tests/server/ajuda.ts`
- Teste: `tests/server/pessoas.test.ts`

**Passo 1: Criar a ajuda dos testes de servidor**

`tests/server/ajuda.ts`:

```ts
import { expect } from 'vitest'
import type { BancoDeDados } from '../../server/db/cliente'
import { ErroNegocio } from '../../server/repositorio/erros'
import { criarPessoa } from '../../server/repositorio/pessoas'
import { CPF_FILHA, CPF_FILHO, CPF_TITULAR } from '../fiscal/fixtures'

/** Cadastra Ana (titular), Bia (filha) e Caio (cônjuge) num banco de teste. */
export function familia(db: BancoDeDados) {
  const ana = criarPessoa(db, { nome: 'Ana', cpf: CPF_TITULAR, dataNascimento: '1985-03-10' })
  const bia = criarPessoa(db, { nome: 'Bia', cpf: CPF_FILHA, dataNascimento: '2012-01-01' })
  const caio = criarPessoa(db, { nome: 'Caio', cpf: CPF_FILHO, dataNascimento: '1983-07-20' })
  return { ana, bia, caio }
}

export function esperarErro(fn: () => unknown, status: number) {
  try {
    fn()
  } catch (erro) {
    expect(erro).toBeInstanceOf(ErroNegocio)
    expect((erro as ErroNegocio).status).toBe(status)
    return
  }
  throw new Error('Era esperado um ErroNegocio')
}
```

**Passo 2: Escrever o teste**

```ts
import { beforeEach, describe, expect, it } from 'vitest'
import { criarBanco, type BancoDeDados } from '../../server/db/cliente'
import { criarPessoa, listarPessoas } from '../../server/repositorio/pessoas'
import { CPF_TITULAR } from '../fiscal/fixtures'
import { esperarErro, familia } from './ajuda'

let db: BancoDeDados
beforeEach(() => {
  db = criarBanco(':memory:')
})

describe('pessoas', () => {
  it('cria e lista em ordem alfabética', () => {
    familia(db)
    expect(listarPessoas(db).map((p) => p.nome)).toEqual(['Ana', 'Bia', 'Caio'])
  })

  it('recusa CPF repetido', () => {
    familia(db)
    esperarErro(() => criarPessoa(db, { nome: 'Outra', cpf: CPF_TITULAR, dataNascimento: '1990-01-01' }), 409)
  })
})
```

**Passo 3: Rodar e ver falhar**

Rode: `npx vitest run tests/server/pessoas.test.ts`
Esperado: FAIL, porque `server/repositorio/erros.ts` não existe.

**Passo 4: Implementar o erro de negócio**

`server/repositorio/erros.ts`:

```ts
import type { z } from 'zod'

/** Erro esperado de regra de negócio. As rotas da API o transformam na resposta HTTP com o mesmo status. */
export class ErroNegocio extends Error {
  constructor(
    public status: 400 | 404 | 409,
    mensagem: string,
  ) {
    super(mensagem)
    this.name = 'ErroNegocio'
  }
}

/** Mensagens de validação do Zod, uma por linha, sem repetição e sem os marcadores técnicos. */
export function mensagemDeValidacao(erro: z.ZodError): string {
  return [...new Set(erro.issues.map((i) => i.message))].join('\n')
}
```

**Passo 5: Implementar o repositório**

`server/repositorio/pessoas.ts`:

```ts
import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { esquemaCpf, esquemaData } from '../../shared/fiscal/lancamentos'
import type { BancoDeDados } from '../db/cliente'
import { pessoas } from '../db/schema'
import { ErroNegocio } from './erros'

export const esquemaNovaPessoa = z.object({
  nome: z.string().trim().min(1, 'Informe o nome'),
  cpf: esquemaCpf,
  dataNascimento: esquemaData,
})

export function listarPessoas(db: BancoDeDados) {
  return db.select().from(pessoas).orderBy(pessoas.nome).all()
}

export function criarPessoa(db: BancoDeDados, dados: z.infer<typeof esquemaNovaPessoa>) {
  const existente = db.select().from(pessoas).where(eq(pessoas.cpf, dados.cpf)).get()
  if (existente) throw new ErroNegocio(409, `Já existe uma pessoa com o CPF ${dados.cpf}: ${existente.nome}.`)
  return db.insert(pessoas).values(dados).returning().get()
}
```

**Passo 6: Rodar e ver passar**

Rode: `npx vitest run tests/server/pessoas.test.ts`
Esperado: PASS, 2 testes.

**Passo 7: Commit**

```bash
git add server/repositorio/erros.ts server/repositorio/pessoas.ts tests/server/ajuda.ts tests/server/pessoas.test.ts
git commit -m "feat(db): repositório de pessoas"
```

### Tarefa 14: Repositório de declarações, dependentes, lançamentos e bens

**Arquivos:**
- Criar: `server/repositorio/declaracoes.ts`
- Teste: `tests/server/declaracoes.test.ts`

**Passo 1: Escrever o teste**

```ts
import { beforeEach, describe, expect, it } from 'vitest'
import { criarBanco, type BancoDeDados } from '../../server/db/cliente'
import {
  adicionarBem,
  adicionarDependente,
  adicionarLancamento,
  atualizarBem,
  atualizarStatus,
  criarDeclaracao,
  obterDeclaracao,
  removerBem,
  removerDependente,
  removerLancamento,
} from '../../server/repositorio/declaracoes'
import { reais } from '../../shared/fiscal/dinheiro'
import { salario } from '../fiscal/fixtures'
import { esperarErro, familia } from './ajuda'

let db: BancoDeDados
beforeEach(() => {
  db = criarBanco(':memory:')
})

describe('declarações', () => {
  it('recusa ano sem regras e declaração repetida', () => {
    const { ana } = familia(db)
    esperarErro(() => criarDeclaracao(db, { pessoaId: ana.id, anoCalendario: 2019 }), 400)
    criarDeclaracao(db, { pessoaId: ana.id, anoCalendario: 2025 })
    esperarErro(() => criarDeclaracao(db, { pessoaId: ana.id, anoCalendario: 2025 }), 409)
  })

  it('devolve 404 para declaração inexistente e muda o status', () => {
    const { ana } = familia(db)
    esperarErro(() => obterDeclaracao(db, 999), 404)
    const d = criarDeclaracao(db, { pessoaId: ana.id, anoCalendario: 2025 })
    expect(atualizarStatus(db, d.id, { status: 'entregue' }).status).toBe('entregue')
  })

  it('o mesmo dependente não entra em duas declarações do mesmo ano', () => {
    const { ana, bia, caio } = familia(db)
    const daAna = criarDeclaracao(db, { pessoaId: ana.id, anoCalendario: 2025 })
    const doCaio = criarDeclaracao(db, { pessoaId: caio.id, anoCalendario: 2025 })
    adicionarDependente(db, daAna.id, { pessoaId: bia.id, parentesco: 'filho_ate_21' })
    esperarErro(() => adicionarDependente(db, doCaio.id, { pessoaId: bia.id, parentesco: 'filho_ate_21' }), 409)
    esperarErro(() => adicionarDependente(db, daAna.id, { pessoaId: ana.id, parentesco: 'outro' }), 400)
  })

  it('valida o lançamento antes de gravar', () => {
    const { ana } = familia(db)
    const d = criarDeclaracao(db, { pessoaId: ana.id, anoCalendario: 2025 })
    esperarErro(() => adicionarLancamento(db, d.id, { tipo: 'rendimento_pj', rendimentos: -1 }), 400)
    const l = adicionarLancamento(db, d.id, salario(50000))
    expect(obterDeclaracao(db, d.id).lancamentos).toHaveLength(1)
    removerLancamento(db, d.id, l.id)
    expect(obterDeclaracao(db, d.id).lancamentos).toHaveLength(0)
  })

  it('atualiza o saldo de um bem', () => {
    const { ana } = familia(db)
    const d = criarDeclaracao(db, { pessoaId: ana.id, anoCalendario: 2025 })
    const bem = adicionarBem(db, d.id, { grupo: '06', codigo: '01', descricao: 'Conta corrente', saldoAnterior: 0, saldoAtual: 0 })
    expect(atualizarBem(db, d.id, bem.id, { ...bem, saldoAtual: reais(1500) }).saldoAtual).toBe(reais(1500))
    esperarErro(() => atualizarBem(db, d.id, 999, bem), 404)
  })

  it('leva os bens para o ano seguinte com o saldo atual como anterior', () => {
    const { ana } = familia(db)
    const d2025 = criarDeclaracao(db, { pessoaId: ana.id, anoCalendario: 2025 })
    adicionarBem(db, d2025.id, { grupo: '01', codigo: '11', descricao: 'Apartamento', saldoAnterior: reais(200000), saldoAtual: reais(250000) })
    const d2026 = criarDeclaracao(db, { pessoaId: ana.id, anoCalendario: 2026 })
    expect(obterDeclaracao(db, d2026.id).bens).toMatchObject([
      { descricao: 'Apartamento', saldoAnterior: reais(250000), saldoAtual: reais(250000) },
    ])
  })

  it('responde 404 para pessoa inexistente, em vez de erro do banco', () => {
    const { ana } = familia(db)
    esperarErro(() => criarDeclaracao(db, { pessoaId: 999, anoCalendario: 2025 }), 404)
    const d = criarDeclaracao(db, { pessoaId: ana.id, anoCalendario: 2025 })
    esperarErro(() => adicionarDependente(db, d.id, { pessoaId: 999, parentesco: 'outro' }), 404)
  })

  it('avisa quando o dependente já está nesta mesma declaração', () => {
    const { ana, bia } = familia(db)
    const d = criarDeclaracao(db, { pessoaId: ana.id, anoCalendario: 2025 })
    adicionarDependente(db, d.id, { pessoaId: bia.id, parentesco: 'filho_ate_21' })
    expect(() => adicionarDependente(db, d.id, { pessoaId: bia.id, parentesco: 'filho_ate_21' })).toThrow(
      'Essa pessoa já é dependente nesta declaração.',
    )
  })

  it('só remove itens da própria declaração e responde 404 para o resto', () => {
    const { ana, caio, bia } = familia(db)
    const daAna = criarDeclaracao(db, { pessoaId: ana.id, anoCalendario: 2025 })
    const doCaio = criarDeclaracao(db, { pessoaId: caio.id, anoCalendario: 2025 })
    const bem = adicionarBem(db, daAna.id, { grupo: '06', codigo: '01', descricao: 'Conta', saldoAnterior: 0, saldoAtual: 0 })
    const dep = adicionarDependente(db, daAna.id, { pessoaId: bia.id, parentesco: 'filho_ate_21' })
    const lanc = adicionarLancamento(db, daAna.id, salario(1000))

    esperarErro(() => removerBem(db, doCaio.id, bem.id), 404)
    esperarErro(() => removerDependente(db, doCaio.id, dep.id), 404)
    esperarErro(() => removerLancamento(db, doCaio.id, lanc.id), 404)
    expect(obterDeclaracao(db, daAna.id)).toMatchObject({ bens: [{ id: bem.id }], dependentes: [{ id: dep.id }] })

    removerBem(db, daAna.id, bem.id)
    esperarErro(() => removerBem(db, daAna.id, bem.id), 404)
  })

  it('não deixa chaves extras moverem um bem para outra declaração', () => {
    const { ana } = familia(db)
    const d2025 = criarDeclaracao(db, { pessoaId: ana.id, anoCalendario: 2025 })
    const d2026 = criarDeclaracao(db, { pessoaId: ana.id, anoCalendario: 2026 })
    const bem = adicionarBem(db, d2025.id, { grupo: '06', codigo: '01', descricao: 'Conta', saldoAnterior: 0, saldoAtual: 0 })
    const comChaveExtra = { ...bem, declaracaoId: d2026.id, saldoAtual: reais(10) }
    atualizarBem(db, d2025.id, bem.id, comChaveExtra)
    expect(obterDeclaracao(db, d2025.id).bens).toMatchObject([{ id: bem.id, saldoAtual: reais(10) }])
  })
})
```

**Passo 2: Rodar e ver falhar**

Rode: `npx vitest run tests/server/declaracoes.test.ts`
Esperado: FAIL, porque `server/repositorio/declaracoes.ts` não existe.

**Passo 3: Implementar**

```ts
import { and, desc, eq, lt } from 'drizzle-orm'
import { z } from 'zod'
import { esquemaLancamento } from '../../shared/fiscal'
import { anosSuportados } from '../../shared/fiscal/regras'
import type { BancoDeDados } from '../db/cliente'
import { bens, declaracoes, dependentes, lancamentos, pessoas } from '../db/schema'
import { ErroNegocio, mensagemDeValidacao } from './erros'

export const esquemaNovaDeclaracao = z.object({
  pessoaId: z.number().int().positive(),
  anoCalendario: z.number().int(),
})

export const esquemaStatus = z.object({ status: z.enum(['rascunho', 'revisada', 'entregue']) })

export const esquemaNovoDependente = z.object({
  pessoaId: z.number().int().positive(),
  parentesco: z.enum(['conjuge', 'filho_ate_21', 'filho_universitario_ate_24', 'filho_incapaz', 'pais_avos', 'outro']),
})

const centavos = z.number().int().nonnegative()
export const esquemaBem = z.object({
  grupo: z.string().regex(/^\d{2}$/, 'Grupo com 2 dígitos'),
  codigo: z.string().regex(/^\d{2}$/, 'Código com 2 dígitos'),
  descricao: z.string().trim().min(1, 'Descreva o bem'),
  saldoAnterior: centavos,
  saldoAtual: centavos,
})

function exigirPessoa(db: BancoDeDados, id: number) {
  const pessoa = db.select({ id: pessoas.id }).from(pessoas).where(eq(pessoas.id, id)).get()
  if (!pessoa) throw new ErroNegocio(404, `Pessoa ${id} não encontrada.`)
}

function exigirDeclaracao(db: BancoDeDados, id: number) {
  const declaracao = db.select().from(declaracoes).where(eq(declaracoes.id, id)).get()
  if (!declaracao) throw new ErroNegocio(404, `Declaração ${id} não encontrada.`)
  return declaracao
}

/** Exclusão de algo que não existe nesta declaração é erro, não sucesso silencioso. */
function exigirRemocao(alteradas: number, mensagem: string) {
  if (alteradas === 0) throw new ErroNegocio(404, mensagem)
}

/** Só os campos do bem. Evita que chaves extras, como `declaracaoId`, mudem o bem de declaração. */
function camposDoBem({ grupo, codigo, descricao, saldoAnterior, saldoAtual }: z.infer<typeof esquemaBem>) {
  return { grupo, codigo, descricao, saldoAnterior, saldoAtual }
}

export function listarDeclaracoes(db: BancoDeDados) {
  return db
    .select({
      id: declaracoes.id,
      anoCalendario: declaracoes.anoCalendario,
      status: declaracoes.status,
      pessoaId: pessoas.id,
      titular: pessoas.nome,
    })
    .from(declaracoes)
    .innerJoin(pessoas, eq(pessoas.id, declaracoes.pessoaId))
    .orderBy(desc(declaracoes.anoCalendario), pessoas.nome)
    .all()
}

export function criarDeclaracao(db: BancoDeDados, dados: z.infer<typeof esquemaNovaDeclaracao>) {
  if (!anosSuportados.includes(dados.anoCalendario)) {
    throw new ErroNegocio(400, `Ano-calendário sem regras: ${dados.anoCalendario}. Anos suportados: ${anosSuportados.join(', ')}.`)
  }
  exigirPessoa(db, dados.pessoaId)
  const existente = db
    .select()
    .from(declaracoes)
    .where(and(eq(declaracoes.pessoaId, dados.pessoaId), eq(declaracoes.anoCalendario, dados.anoCalendario)))
    .get()
  if (existente) throw new ErroNegocio(409, `Essa pessoa já tem declaração de ${dados.anoCalendario}.`)

  return db.transaction((tx) => {
    const nova = tx.insert(declaracoes).values({ pessoaId: dados.pessoaId, anoCalendario: dados.anoCalendario }).returning().get()
    // Bens da declaração anterior entram com o saldo atual dela como saldo anterior desta.
    // É uma cópia feita na criação: mudar os bens do ano anterior depois não atualiza esta declaração.
    const anterior = tx
      .select()
      .from(declaracoes)
      .where(and(eq(declaracoes.pessoaId, dados.pessoaId), lt(declaracoes.anoCalendario, dados.anoCalendario)))
      .orderBy(desc(declaracoes.anoCalendario))
      .get()
    if (anterior) {
      const bensAnteriores = tx.select().from(bens).where(eq(bens.declaracaoId, anterior.id)).all()
      for (const b of bensAnteriores) {
        tx.insert(bens).values({
          declaracaoId: nova.id,
          grupo: b.grupo,
          codigo: b.codigo,
          descricao: b.descricao,
          saldoAnterior: b.saldoAtual,
          saldoAtual: b.saldoAtual,
        }).run()
      }
    }
    return nova
  })
}

export function obterDeclaracao(db: BancoDeDados, id: number) {
  const declaracao = exigirDeclaracao(db, id)
  const titular = db.select().from(pessoas).where(eq(pessoas.id, declaracao.pessoaId)).get()!
  const deps = db
    .select({ id: dependentes.id, parentesco: dependentes.parentesco, pessoa: pessoas })
    .from(dependentes)
    .innerJoin(pessoas, eq(pessoas.id, dependentes.pessoaId))
    .where(eq(dependentes.declaracaoId, id))
    .all()
  return {
    ...declaracao,
    titular,
    dependentes: deps,
    lancamentos: db.select().from(lancamentos).where(eq(lancamentos.declaracaoId, id)).all(),
    bens: db.select().from(bens).where(eq(bens.declaracaoId, id)).all(),
  }
}

export type DeclaracaoCompleta = ReturnType<typeof obterDeclaracao>

export function atualizarStatus(db: BancoDeDados, id: number, dados: z.infer<typeof esquemaStatus>) {
  exigirDeclaracao(db, id)
  return db.update(declaracoes).set({ status: dados.status }).where(eq(declaracoes.id, id)).returning().get()
}

export function adicionarDependente(db: BancoDeDados, declaracaoId: number, dados: z.infer<typeof esquemaNovoDependente>) {
  const declaracao = exigirDeclaracao(db, declaracaoId)
  exigirPessoa(db, dados.pessoaId)
  if (dados.pessoaId === declaracao.pessoaId) throw new ErroNegocio(400, 'O titular não pode ser dependente de si mesmo.')
  const jaDependente = db
    .select()
    .from(dependentes)
    .where(and(eq(dependentes.pessoaId, dados.pessoaId), eq(dependentes.anoCalendario, declaracao.anoCalendario)))
    .get()
  if (jaDependente) {
    throw new ErroNegocio(
      409,
      jaDependente.declaracaoId === declaracaoId
        ? 'Essa pessoa já é dependente nesta declaração.'
        : `Essa pessoa já é dependente em outra declaração de ${declaracao.anoCalendario}.`,
    )
  }
  return db
    .insert(dependentes)
    .values({ declaracaoId, pessoaId: dados.pessoaId, parentesco: dados.parentesco, anoCalendario: declaracao.anoCalendario })
    .returning()
    .get()
}

export function removerDependente(db: BancoDeDados, declaracaoId: number, dependenteId: number) {
  const { changes } = db
    .delete(dependentes)
    .where(and(eq(dependentes.id, dependenteId), eq(dependentes.declaracaoId, declaracaoId)))
    .run()
  exigirRemocao(changes, `Dependente ${dependenteId} não encontrado nesta declaração.`)
}

export function adicionarLancamento(db: BancoDeDados, declaracaoId: number, dados: unknown) {
  exigirDeclaracao(db, declaracaoId)
  const resultado = esquemaLancamento.safeParse(dados)
  if (!resultado.success) throw new ErroNegocio(400, mensagemDeValidacao(resultado.error))
  return db
    .insert(lancamentos)
    .values({ declaracaoId, tipo: resultado.data.tipo, dados: resultado.data })
    .returning()
    .get()
}

export function removerLancamento(db: BancoDeDados, declaracaoId: number, lancamentoId: number) {
  const { changes } = db
    .delete(lancamentos)
    .where(and(eq(lancamentos.id, lancamentoId), eq(lancamentos.declaracaoId, declaracaoId)))
    .run()
  exigirRemocao(changes, `Lançamento ${lancamentoId} não encontrado nesta declaração.`)
}

export function adicionarBem(db: BancoDeDados, declaracaoId: number, dados: z.infer<typeof esquemaBem>) {
  exigirDeclaracao(db, declaracaoId)
  return db.insert(bens).values({ ...camposDoBem(dados), declaracaoId }).returning().get()
}

export function atualizarBem(db: BancoDeDados, declaracaoId: number, bemId: number, dados: z.infer<typeof esquemaBem>) {
  const atualizado = db
    .update(bens)
    .set(camposDoBem(dados))
    .where(and(eq(bens.id, bemId), eq(bens.declaracaoId, declaracaoId)))
    .returning()
    .get()
  if (!atualizado) throw new ErroNegocio(404, `Bem ${bemId} não encontrado.`)
  return atualizado
}

export function removerBem(db: BancoDeDados, declaracaoId: number, bemId: number) {
  const { changes } = db.delete(bens).where(and(eq(bens.id, bemId), eq(bens.declaracaoId, declaracaoId))).run()
  exigirRemocao(changes, `Bem ${bemId} não encontrado nesta declaração.`)
}
```

**Passo 4: Rodar e ver passar**

Rode: `npx vitest run tests/server/declaracoes.test.ts`
Esperado: PASS, 10 testes.

**Passo 5: Commit**

```bash
git add server/repositorio/declaracoes.ts tests/server/declaracoes.test.ts
git commit -m "feat(db): repositório de declarações"
```

### Tarefa 15: Análise a partir do banco e painel da família

Esta camada liga o banco ao motor fiscal. Ela também descobre quem já aparece em outra declaração do mesmo ano.

**Arquivos:**
- Criar: `server/repositorio/analise.ts`
- Teste: `tests/server/analise.test.ts`

**Passo 1: Escrever o teste**

```ts
import { beforeEach, describe, expect, it } from 'vitest'
import { criarBanco, type BancoDeDados } from '../../server/db/cliente'
import { analisar, painelDaFamilia } from '../../server/repositorio/analise'
import { adicionarDependente, adicionarLancamento, criarDeclaracao } from '../../server/repositorio/declaracoes'
import { reais } from '../../shared/fiscal/dinheiro'
import { salario } from '../fiscal/fixtures'
import { familia } from './ajuda'

let db: BancoDeDados
beforeEach(() => {
  db = criarBanco(':memory:')
})

describe('análise', () => {
  it('analisa a declaração a partir do banco', () => {
    const { ana, bia } = familia(db)
    const d = criarDeclaracao(db, { pessoaId: ana.id, anoCalendario: 2025 })
    adicionarDependente(db, d.id, { pessoaId: bia.id, parentesco: 'filho_ate_21' })
    adicionarLancamento(db, d.id, salario(100000, { impostoRetido: reais(15000) }))

    const r = analisar(db, d.id)
    expect(r.declaracao.titular).toBe('Ana')
    expect(r.calculo.totais.tributaveis).toBe(reais(100000))
    expect(r.calculo.deducoes.dependentes).toBe(reais(2275.08))
  })

  it('aponta titular que também é dependente em outra declaração', () => {
    const { ana, caio } = familia(db)
    const daAna = criarDeclaracao(db, { pessoaId: ana.id, anoCalendario: 2025 })
    criarDeclaracao(db, { pessoaId: caio.id, anoCalendario: 2025 })
    adicionarDependente(db, daAna.id, { pessoaId: caio.id, parentesco: 'conjuge' })

    const painel = painelDaFamilia(db)
    expect(painel.find((p) => p.titular === 'Caio')!.bloqueantes).toBe(1)
    expect(painel.find((p) => p.titular === 'Ana')!.bloqueantes).toBe(1)
    expect(analisar(db, daAna.id).alertas.map((a) => a.codigo)).toContain('cpf-duplicado')
  })

  it('a mesma família em anos diferentes não gera bloqueio', () => {
    const { ana, bia } = familia(db)
    for (const ano of [2025, 2026]) {
      const d = criarDeclaracao(db, { pessoaId: ana.id, anoCalendario: ano })
      adicionarDependente(db, d.id, { pessoaId: bia.id, parentesco: 'filho_ate_21' })
    }
    expect(painelDaFamilia(db).map((p) => p.bloqueantes)).toEqual([0, 0])
  })
})
```

**Passo 2: Rodar e ver falhar**

Rode: `npx vitest run tests/server/analise.test.ts`
Esperado: FAIL, porque `server/repositorio/analise.ts` não existe.

**Passo 3: Implementar**

```ts
import { and, eq, ne } from 'drizzle-orm'
import { analisarDeclaracao, type DeclaracaoEntrada } from '../../shared/fiscal'
import type { BancoDeDados } from '../db/cliente'
import { declaracoes, dependentes, pessoas } from '../db/schema'
import { listarDeclaracoes, obterDeclaracao, type DeclaracaoCompleta } from './declaracoes'

export function paraEntrada(d: DeclaracaoCompleta): DeclaracaoEntrada {
  const pessoa = (p: { cpf: string; nome: string; dataNascimento: string }) => ({
    cpf: p.cpf,
    nome: p.nome,
    dataNascimento: p.dataNascimento,
  })
  return {
    anoCalendario: d.anoCalendario,
    titular: pessoa(d.titular),
    dependentes: d.dependentes.map((dep) => ({ ...pessoa(dep.pessoa), parentesco: dep.parentesco })),
    lancamentos: d.lancamentos.map((l) => l.dados),
    bens: d.bens.map(({ grupo, codigo, descricao, saldoAnterior, saldoAtual }) => ({ grupo, codigo, descricao, saldoAnterior, saldoAtual })),
  }
}

/** CPFs que aparecem como titular ou dependente em outras declarações do mesmo ano. */
export function cpfsEmOutrasDeclaracoes(db: BancoDeDados, declaracaoId: number, anoCalendario: number): string[] {
  const outras = and(eq(declaracoes.anoCalendario, anoCalendario), ne(declaracoes.id, declaracaoId))
  const titulares = db
    .select({ cpf: pessoas.cpf })
    .from(declaracoes)
    .innerJoin(pessoas, eq(pessoas.id, declaracoes.pessoaId))
    .where(outras)
    .all()
  const deps = db
    .select({ cpf: pessoas.cpf })
    .from(dependentes)
    .innerJoin(declaracoes, eq(declaracoes.id, dependentes.declaracaoId))
    .innerJoin(pessoas, eq(pessoas.id, dependentes.pessoaId))
    .where(outras)
    .all()
  return [...titulares, ...deps].map((p) => p.cpf)
}

export function analisar(db: BancoDeDados, declaracaoId: number) {
  const declaracao = obterDeclaracao(db, declaracaoId)
  const analise = analisarDeclaracao(paraEntrada(declaracao), {
    cpfsEmOutrasDeclaracoes: cpfsEmOutrasDeclaracoes(db, declaracaoId, declaracao.anoCalendario),
  })
  return {
    declaracao: { id: declaracao.id, anoCalendario: declaracao.anoCalendario, status: declaracao.status, titular: declaracao.titular.nome },
    ...analise,
  }
}

/** Lista do painel da família: cada declaração com o saldo previsto no modelo recomendado. */
export function painelDaFamilia(db: BancoDeDados) {
  return listarDeclaracoes(db).map((d) => {
    const { calculo, alertas } = analisar(db, d.id)
    return {
      ...d,
      recomendado: calculo.recomendado,
      saldo: calculo[calculo.recomendado].saldo,
      bloqueantes: alertas.filter((a) => a.nivel === 'bloqueante').length,
    }
  })
}
```

**Passo 4: Rodar e ver passar**

Rode: `npx vitest run tests/server/analise.test.ts`
Esperado: PASS, 3 testes.

**Passo 5: Commit**

```bash
git add server/repositorio/analise.ts tests/server/analise.test.ts
git commit -m "feat(db): análise da declaração e painel da família"
```

### Tarefa 16: Backup

O backup usa `VACUUM INTO`, que gera uma cópia consistente mesmo com o app aberto. A cópia passa por uma pasta temporária privada, criada com `mkdtempSync`, porque tem CPFs e rendimentos.

**Arquivos:**
- Criar: `server/repositorio/backup.ts`
- Teste: `tests/server/backup.test.ts`

**Passo 1: Escrever o teste**

```ts
import { mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import Database from 'better-sqlite3'
import { afterEach, describe, expect, it } from 'vitest'
import { criarBanco } from '../../server/db/cliente'
import { exportarBackup } from '../../server/repositorio/backup'
import { criarPessoa } from '../../server/repositorio/pessoas'
import { CPF_TITULAR } from '../fiscal/fixtures'

const pastas: string[] = []
afterEach(() => {
  for (const p of pastas.splice(0)) rmSync(p, { recursive: true, force: true })
})

const restosDeBackup = () => readdirSync(tmpdir()).filter((n) => n.startsWith('conta-aqui-backup-'))

describe('backup', () => {
  it('exporta uma cópia do banco aberto em disco e não deixa arquivos temporários', () => {
    const pasta = mkdtempSync(join(tmpdir(), 'conta-aqui-teste-'))
    pastas.push(pasta)
    const db = criarBanco(join(pasta, 'banco.sqlite'))
    criarPessoa(db, { nome: 'Ana', cpf: CPF_TITULAR, dataNascimento: '1985-03-10' })
    const antes = restosDeBackup()

    const copia = new Database(exportarBackup(db))
    expect(copia.prepare('select nome from pessoas').get()).toEqual({ nome: 'Ana' })
    copia.close()
    db.$client.close()

    expect(restosDeBackup()).toEqual(antes)
  })
})
```

**Passo 2: Rodar e ver falhar**

Rode: `npx vitest run tests/server/backup.test.ts`
Esperado: FAIL, porque `server/repositorio/backup.ts` não existe.

**Passo 3: Implementar**

```ts
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { BancoDeDados } from '../db/cliente'

/**
 * Gera uma cópia consistente do banco, mesmo com o app aberto, e devolve os bytes.
 * A cópia passa por uma pasta temporária privada (permissão 0700), porque tem CPFs e rendimentos.
 */
export function exportarBackup(db: BancoDeDados): Buffer {
  const pasta = mkdtempSync(join(tmpdir(), 'conta-aqui-backup-'))
  try {
    const destino = join(pasta, 'backup.sqlite')
    db.$client.prepare('VACUUM INTO ?').run(destino)
    return readFileSync(destino)
  } finally {
    rmSync(pasta, { recursive: true, force: true })
  }
}
```

**Passo 4: Rodar a suíte inteira**

Rode: `npm test`
Esperado: PASS, 130 testes em 14 arquivos. Se o caso real da Tarefa 11 já existir, são 131 testes em 15 arquivos. A Tarefa 17 acrescenta mais 1.

**Passo 5: Commit**

```bash
git add server/repositorio/backup.ts tests/server/backup.test.ts
git commit -m "feat(db): backup do banco"
```

### Tarefa 17: Rotas da API

As rotas são finas: leem o pedido, chamam o repositório e devolvem o resultado. O utilitário `rota` converte `ErroNegocio` em resposta HTTP. A mensagem vai no campo `message`, porque o campo `statusMessage` perde os acentos.

Arquivos em `server/utils` são importados automaticamente pelo Nuxt nas rotas, por isso as rotas usam `rota`, `useBanco`, `parametroId` e `lerCorpo` sem import.

**Arquivos:**
- Criar: `server/utils/banco.ts`, `server/utils/rota.ts`
- Criar: as 15 rotas listadas no Passo 3
- Criar: `server/middleware/origem.ts`, `tests/server/erros.test.ts`
- Modificar: `server/repositorio/erros.ts`, `server/repositorio/declaracoes.ts`

**Passo 1: Utilitário do banco**

`server/utils/banco.ts`:

```ts
import { criarBanco, type BancoDeDados } from '../db/cliente'

let banco: BancoDeDados | undefined

/** Banco único do servidor. O arquivo pode ser trocado pela variável CONTA_AQUI_DB (usada no teste ponta a ponta). */
export function useBanco(): BancoDeDados {
  banco ??= criarBanco(process.env.CONTA_AQUI_DB ?? 'data/conta-aqui.sqlite')
  return banco
}
```

**Passo 2: Utilitário das rotas**

`server/utils/rota.ts`:

```ts
import type { H3Event } from 'h3'
import { z } from 'zod'
import { ErroNegocio, mensagemDeValidacao } from '../repositorio/erros'

const MOTIVO = { 400: 'Bad Request', 404: 'Not Found', 409: 'Conflict' } as const

/** defineEventHandler que converte ErroNegocio na resposta HTTP certa. A mensagem vai em `message`, que preserva acentos. */
export function rota<T>(manipulador: (event: H3Event) => T | Promise<T>) {
  return defineEventHandler(async (event) => {
    try {
      return await manipulador(event)
    } catch (erro) {
      if (erro instanceof ErroNegocio) {
        throw createError({ statusCode: erro.status, statusMessage: MOTIVO[erro.status], message: erro.message })
      }
      throw erro
    }
  })
}

export function parametroId(event: H3Event, nome: 'id' | 'itemId' = 'id'): number {
  const id = Number(getRouterParam(event, nome))
  if (!Number.isInteger(id) || id <= 0) throw new ErroNegocio(400, `Parâmetro ${nome} inválido.`)
  return id
}

export async function lerCorpo<T>(event: H3Event, esquema: z.ZodType<T>): Promise<T> {
  const resultado = esquema.safeParse(await readBody(event))
  if (!resultado.success) throw new ErroNegocio(400, mensagemDeValidacao(resultado.error))
  return resultado.data
}
```

**Passo 3: Criar as rotas**

`server/api/pessoas.get.ts`:

```ts
import { listarPessoas } from '../repositorio/pessoas'

export default rota(() => listarPessoas(useBanco()))
```

`server/api/pessoas.post.ts`:

```ts
import { criarPessoa, esquemaNovaPessoa } from '../repositorio/pessoas'

export default rota(async (event) => criarPessoa(useBanco(), await lerCorpo(event, esquemaNovaPessoa)))
```

`server/api/declaracoes/index.get.ts`:

```ts
import { painelDaFamilia } from '../../repositorio/analise'

export default rota(() => painelDaFamilia(useBanco()))
```

`server/api/declaracoes/index.post.ts`:

```ts
import { criarDeclaracao, esquemaNovaDeclaracao } from '../../repositorio/declaracoes'

export default rota(async (event) => criarDeclaracao(useBanco(), await lerCorpo(event, esquemaNovaDeclaracao)))
```

`server/api/declaracoes/[id]/index.get.ts`:

```ts
import { obterDeclaracao } from '../../../repositorio/declaracoes'

export default rota((event) => obterDeclaracao(useBanco(), parametroId(event)))
```

`server/api/declaracoes/[id]/index.patch.ts`:

```ts
import { atualizarStatus, esquemaStatus } from '../../../repositorio/declaracoes'

export default rota(async (event) => atualizarStatus(useBanco(), parametroId(event), await lerCorpo(event, esquemaStatus)))
```

`server/api/declaracoes/[id]/analise.get.ts`:

```ts
import { analisar } from '../../../repositorio/analise'

export default rota((event) => analisar(useBanco(), parametroId(event)))
```

`server/api/declaracoes/[id]/dependentes.post.ts`:

```ts
import { adicionarDependente, esquemaNovoDependente } from '../../../repositorio/declaracoes'

export default rota(async (event) =>
  adicionarDependente(useBanco(), parametroId(event), await lerCorpo(event, esquemaNovoDependente)),
)
```

`server/api/declaracoes/[id]/dependentes/[itemId].delete.ts`:

```ts
import { removerDependente } from '../../../../repositorio/declaracoes'

export default rota((event) => {
  removerDependente(useBanco(), parametroId(event), parametroId(event, 'itemId'))
  return { ok: true }
})
```

`server/api/declaracoes/[id]/lancamentos.post.ts`:

```ts
import { adicionarLancamento } from '../../../repositorio/declaracoes'

// A validação do corpo acontece dentro de adicionarLancamento, com o esquema do motor fiscal.
export default rota(async (event) => adicionarLancamento(useBanco(), parametroId(event), await readBody(event)))
```

`server/api/declaracoes/[id]/lancamentos/[itemId].delete.ts`:

```ts
import { removerLancamento } from '../../../../repositorio/declaracoes'

export default rota((event) => {
  removerLancamento(useBanco(), parametroId(event), parametroId(event, 'itemId'))
  return { ok: true }
})
```

`server/api/declaracoes/[id]/bens.post.ts`:

```ts
import { adicionarBem, esquemaBem } from '../../../repositorio/declaracoes'

export default rota(async (event) => adicionarBem(useBanco(), parametroId(event), await lerCorpo(event, esquemaBem)))
```

`server/api/declaracoes/[id]/bens/[itemId].put.ts`:

```ts
import { atualizarBem, esquemaBem } from '../../../../repositorio/declaracoes'

export default rota(async (event) =>
  atualizarBem(useBanco(), parametroId(event), parametroId(event, 'itemId'), await lerCorpo(event, esquemaBem)),
)
```

`server/api/declaracoes/[id]/bens/[itemId].delete.ts`:

```ts
import { removerBem } from '../../../../repositorio/declaracoes'

export default rota((event) => {
  removerBem(useBanco(), parametroId(event), parametroId(event, 'itemId'))
  return { ok: true }
})
```

`server/api/backup.get.ts`:

```ts
import { exportarBackup } from '../repositorio/backup'

export default rota((event) => {
  // Data local, e não UTC: um backup feito à noite no Brasil não ganha a data de amanhã.
  const data = new Date().toLocaleDateString('sv-SE')
  setResponseHeaders(event, {
    'content-type': 'application/vnd.sqlite3',
    'content-disposition': `attachment; filename="conta-aqui-${data}.sqlite"`,
    'cache-control': 'no-store',
  })
  return exportarBackup(useBanco())
})
```

**Passo 4: Proteger a API e limpar as mensagens de erro**

O app guarda CPFs e só deve atender este computador. O middleware recusa pedidos com outro endereço no cabeçalho Host, o que bloqueia DNS rebinding. Também recusa escritas vindas de outros sites, o que bloqueia CSRF.

`server/middleware/origem.ts`:

```ts
// O app só atende este computador. Recusa pedidos com outro endereço no Host (proteção contra
// DNS rebinding) e escritas vindas de outros sites (proteção contra CSRF).
const hostLocal = /^(127\.0\.0\.1|localhost)(:\d+)?$/

export default defineEventHandler((event) => {
  if (!hostLocal.test(getRequestHeader(event, 'host') ?? '')) {
    throw createError({ statusCode: 403, statusMessage: 'Forbidden', message: 'Endereço não permitido.' })
  }
  const site = getRequestHeader(event, 'sec-fetch-site')
  const escrita = event.method !== 'GET' && event.method !== 'HEAD'
  if (escrita && site && site !== 'same-origin' && site !== 'none') {
    throw createError({ statusCode: 403, statusMessage: 'Forbidden', message: 'Pedido de outro site bloqueado.' })
  }
})
```

As mensagens de validação passam a sair limpas, sem os marcadores do Zod. `server/repositorio/erros.ts` ganha `mensagemDeValidacao`:

```ts
import type { z } from 'zod'

/** Erro esperado de regra de negócio. As rotas da API o transformam na resposta HTTP com o mesmo status. */
export class ErroNegocio extends Error {
  constructor(
    public status: 400 | 404 | 409,
    mensagem: string,
  ) {
    super(mensagem)
    this.name = 'ErroNegocio'
  }
}

/** Mensagens de validação do Zod, uma por linha, sem repetição e sem os marcadores técnicos. */
export function mensagemDeValidacao(erro: z.ZodError): string {
  return [...new Set(erro.issues.map((i) => i.message))].join('\n')
}
```

Em `server/repositorio/declaracoes.ts`, importe `mensagemDeValidacao` de `./erros` e troque `z.prettifyError(resultado.error)` por `mensagemDeValidacao(resultado.error)`. A versão final do arquivo está na Tarefa 14.

`tests/server/erros.test.ts`:

```ts
import { z } from 'zod'
import { describe, expect, it } from 'vitest'
import { mensagemDeValidacao } from '../../server/repositorio/erros'

describe('mensagemDeValidacao', () => {
  it('junta as mensagens sem marcadores técnicos e sem repetição', () => {
    const esquema = z.object({ a: z.string().min(1, 'Informe o nome'), b: z.string().min(1, 'Informe o nome'), c: z.number() })
    const resultado = esquema.safeParse({ a: '', b: '', c: 1 })
    expect(mensagemDeValidacao(resultado.error!)).toBe('Informe o nome')
  })
})
```

Rode: `npx vitest run tests/server/erros.test.ts`
Esperado: PASS, 1 teste.

**Passo 5: Testar a API com o servidor rodando**

Num terminal, rode `npm run dev`. Em outro terminal, rode:

```bash
curl -s -X POST http://127.0.0.1:3000/api/pessoas -H 'content-type: application/json' \
  -d '{"nome":"Ana","cpf":"52998224725","dataNascimento":"1985-03-10"}'
curl -s -X POST http://127.0.0.1:3000/api/pessoas -H 'content-type: application/json' \
  -d '{"nome":"Ana","cpf":"52998224725","dataNascimento":"1985-03-10"}'
```

Esperado na primeira chamada: `{"id":1,"nome":"Ana","cpf":"52998224725","dataNascimento":"1985-03-10"}`.
Esperado na segunda: um corpo com `"statusCode": 409` e `"message": "Já existe uma pessoa com o CPF 52998224725: Ana."`.

Confira também a proteção, com o servidor ainda rodando:

```bash
curl -s -H 'Host: atacante.example' http://127.0.0.1:3000/api/pessoas
```

Esperado: status 403 com `"message": "Endereço não permitido."`.

Pare o servidor e apague o banco de teste com `rm -f data/conta-aqui.sqlite*`.

**Passo 6: Commit**

```bash
git add server/utils server/api server/middleware server/repositorio/erros.ts server/repositorio/declaracoes.ts tests/server/erros.test.ts
git commit -m "feat(api): rotas de pessoas, declarações, análise e backup"
```

---

## Fase 3: Telas

As telas importam o motor fiscal por `~~/shared/fiscal`, onde `~~` é a raiz do projeto. Toda escrita na API passa pela função `enviar`. O `$fetch` do Nuxt tenta inferir o tipo da rota a partir da URL e trava a checagem de tipos quando a URL é montada em tempo de execução.

### Tarefa 18: Estrutura visual, utilitários e aviso legal

**Arquivos:**
- Criar: `app/assets/css/main.css`, `app/app.vue`, `app/utils/erros.ts`, `app/utils/api.ts`

**Passo 1: Estilos**

O tema escuro acompanha o sistema operacional.

`app/assets/css/main.css`:

```css
:root {
  --fundo: #f7f7f5;
  --superficie: #ffffff;
  --texto: #1d1d1b;
  --suave: #5f5f5a;
  --borda: #deded8;
  --destaque: #1f6f5c;
  --perigo: #b42318;
  --atencao: #9a6700;
  color-scheme: light dark;
  font-family: system-ui, -apple-system, 'Segoe UI', sans-serif;
}

@media (prefers-color-scheme: dark) {
  :root {
    --fundo: #161615;
    --superficie: #1f1f1d;
    --texto: #ececea;
    --suave: #a3a39d;
    --borda: #3a3a36;
    --destaque: #5cc2a6;
    --perigo: #f97066;
    --atencao: #f5b546;
  }
}

body { margin: 0; background: var(--fundo); color: var(--texto); line-height: 1.5; }
main { max-width: 960px; margin: 0 auto; padding: 16px; }
header.topo { border-bottom: 1px solid var(--borda); background: var(--superficie); }
header.topo nav { max-width: 960px; margin: 0 auto; padding: 12px 16px; display: flex; gap: 16px; align-items: center; }
header.topo a { color: var(--texto); text-decoration: none; font-weight: 600; }
footer.aviso { max-width: 960px; margin: 32px auto; padding: 0 16px; color: var(--suave); font-size: 0.85rem; }
section.cartao { background: var(--superficie); border: 1px solid var(--borda); border-radius: 8px; padding: 16px; margin-bottom: 16px; }
h1, h2, h3 { line-height: 1.2; }
h2 { font-size: 1.15rem; margin-top: 0; }
table { width: 100%; border-collapse: collapse; }
th, td { text-align: left; padding: 8px; border-bottom: 1px solid var(--borda); vertical-align: top; }
td.valor, th.valor { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
form.grade { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 12px; align-items: end; }
label { display: flex; flex-direction: column; gap: 4px; font-size: 0.9rem; }
label small { color: var(--suave); }
input, select, button { font: inherit; padding: 8px; border: 1px solid var(--borda); border-radius: 6px; background: var(--superficie); color: var(--texto); }
button, a.botao { cursor: pointer; background: var(--destaque); color: #fff; border: 1px solid var(--destaque); border-radius: 6px; padding: 8px; text-decoration: none; }
button.secundario { background: transparent; color: var(--texto); border-color: var(--borda); }
.erro { color: var(--perigo); white-space: pre-line; }
.alerta { padding: 8px 12px; border-left: 4px solid; margin: 8px 0; background: var(--fundo); }
.alerta.bloqueante { border-color: var(--perigo); }
.alerta.aviso { border-color: var(--atencao); }
.recomendado { outline: 2px solid var(--destaque); }
.suave { color: var(--suave); }
dl.campos { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 4px 16px; margin: 8px 0 16px; }
dl.campos dt { color: var(--suave); }
dl.campos dd { margin: 0; text-align: right; font-variant-numeric: tabular-nums; }
.linha { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
```

**Passo 2: Layout com aviso legal fixo**

`app/app.vue`:

```vue
<template>
  <header class="topo">
    <nav>
      <NuxtLink to="/">Conta Aqui</NuxtLink>
      <span class="suave">Imposto de Renda da família</span>
    </nav>
  </header>
  <main>
    <NuxtPage />
  </main>
  <footer class="aviso">
    O Conta Aqui organiza e calcula, mas não substitui a conferência final no programa oficial da Receita Federal.
    Guarde os comprovantes por 5 anos.
  </footer>
</template>
```

**Passo 3: Utilitários**

`app/utils/erros.ts`:

```ts
/** Extrai a mensagem de erro enviada pela API (campo `message` do corpo da resposta). */
export function mensagemDeErro(erro: unknown): string {
  const corpo = (erro as { data?: { message?: string } })?.data
  return corpo?.message ?? (erro instanceof Error ? erro.message : 'Erro inesperado.')
}
```

`app/utils/api.ts`:

```ts
type Metodo = 'POST' | 'PUT' | 'PATCH' | 'DELETE'

/**
 * Escrita na API. Contorna a inferência de tipos de rota do Nuxt, que estoura
 * ("Excessive stack depth") quando a URL é montada em tempo de execução.
 */
export function enviar<T = unknown>(url: string, method: Metodo, body?: unknown): Promise<T> {
  return ($fetch as (url: string, opcoes: object) => Promise<T>)(url, { method, body })
}
```

**Passo 4: Conferir**

Rode `npm run dev` e abra http://127.0.0.1:3000.
Esperado: cabeçalho "Conta Aqui" e o aviso legal no rodapé.

**Passo 5: Commit**

```bash
git add app
git commit -m "feat(ui): layout, estilos e utilitários"
```

### Tarefa 19: Painel da família

**Arquivos:**
- Criar: `app/pages/index.vue`

**Passo 1: Implementar**

```vue
<script setup lang="ts">
import { anosSuportados, descreverSaldo, formatarDocumento } from '~~/shared/fiscal'
import { STATUS_DECLARACAO } from '~~/shared/fiscal/rotulos'

const { data: painel, refresh: atualizarPainel } = await useFetch('/api/declaracoes')
const { data: pessoas, refresh: atualizarPessoas } = await useFetch('/api/pessoas')

const novaPessoa = reactive({ nome: '', cpf: '', dataNascimento: '' })
const novaDeclaracao = reactive({ pessoaId: null as number | null, anoCalendario: anosSuportados.at(-1)! })
const erroPessoa = ref('')
const erroDeclaracao = ref('')

async function cadastrarPessoa() {
  erroPessoa.value = ''
  try {
    await enviar('/api/pessoas', 'POST', { ...novaPessoa, cpf: novaPessoa.cpf.replace(/\D/g, '') })
    Object.assign(novaPessoa, { nome: '', cpf: '', dataNascimento: '' })
    await atualizarPessoas()
  } catch (erro) {
    erroPessoa.value = mensagemDeErro(erro)
  }
}

async function criarDeclaracao() {
  erroDeclaracao.value = ''
  if (novaDeclaracao.pessoaId === null) {
    erroDeclaracao.value = 'Escolha o titular.'
    return
  }
  try {
    const criada = await enviar<{ id: number }>('/api/declaracoes', 'POST', novaDeclaracao)
    await atualizarPainel()
    await navigateTo(`/declaracoes/${criada.id}`)
  } catch (erro) {
    erroDeclaracao.value = mensagemDeErro(erro)
  }
}
</script>

<template>
  <h1>Painel da família</h1>

  <section class="cartao">
    <h2>Declarações</h2>
    <p v-if="!painel?.length" class="suave">Nenhuma declaração ainda. Cadastre as pessoas e crie a primeira abaixo.</p>
    <table v-else>
      <thead>
        <tr><th>Titular</th><th>Ano-calendário</th><th>Status</th><th class="valor">Previsão</th><th>Pendências</th></tr>
      </thead>
      <tbody>
        <tr v-for="d in painel" :key="d.id">
          <td><NuxtLink :to="`/declaracoes/${d.id}`">{{ d.titular }}</NuxtLink></td>
          <td>{{ d.anoCalendario }}</td>
          <td>{{ STATUS_DECLARACAO[d.status] }}</td>
          <td class="valor">{{ descreverSaldo(d.saldo) }}</td>
          <td>{{ d.bloqueantes ? `${d.bloqueantes} bloqueante(s)` : 'Nenhuma' }}</td>
        </tr>
      </tbody>
    </table>
  </section>

  <section class="cartao">
    <h2>Nova declaração</h2>
    <form class="grade" @submit.prevent="criarDeclaracao">
      <label>Titular
        <select v-model.number="novaDeclaracao.pessoaId" required>
          <option :value="null" disabled>Escolha</option>
          <option v-for="p in pessoas" :key="p.id" :value="p.id">{{ p.nome }}</option>
        </select>
      </label>
      <label>Ano-calendário
        <select v-model.number="novaDeclaracao.anoCalendario">
          <option v-for="ano in anosSuportados" :key="ano" :value="ano">{{ ano }} (entrega em {{ ano + 1 }})</option>
        </select>
      </label>
      <button type="submit">Criar declaração</button>
    </form>
    <p v-if="erroDeclaracao" class="erro">{{ erroDeclaracao }}</p>
  </section>

  <section class="cartao">
    <h2>Pessoas da família</h2>
    <p class="suave">Cadastre todos, inclusive quem vai ser dependente.</p>
    <ul>
      <li v-for="p in pessoas" :key="p.id">{{ p.nome }}, CPF {{ formatarDocumento(p.cpf) }}</li>
    </ul>
    <form class="grade" @submit.prevent="cadastrarPessoa">
      <label>Nome <input v-model="novaPessoa.nome" required></label>
      <label>CPF <input v-model="novaPessoa.cpf" inputmode="numeric" required></label>
      <label>Data de nascimento <input v-model="novaPessoa.dataNascimento" type="date" required></label>
      <button type="submit">Cadastrar pessoa</button>
    </form>
    <p v-if="erroPessoa" class="erro">{{ erroPessoa }}</p>
  </section>

  <section class="cartao">
    <h2>Backup</h2>
    <p>Baixe uma cópia do banco com todas as declarações. Guarde num lugar seguro: ela contém CPFs e rendimentos.</p>
    <a href="/api/backup" download>Baixar backup</a>
  </section>
</template>
```

**Passo 2: Conferir os tipos**

Rode: `npm run typecheck`
Esperado: termina sem erros.

**Passo 3: Conferir no navegador**

Com `npm run dev`, cadastre uma pessoa com CPF `529.982.247-25`. Depois tente o CPF `111.111.111-11`.
Esperado: a primeira aparece na lista. A segunda mostra "CPF inválido" em vermelho.

**Passo 4: Commit**

```bash
git add app/pages/index.vue
git commit -m "feat(ui): painel da família"
```

### Tarefa 20: Página da declaração e formulário guiado

O formulário é genérico: ele desenha os campos a partir da descrição em `shared/fiscal/formularios.ts`.

**Arquivos:**
- Criar: `app/components/FormularioLancamento.vue`, `app/pages/declaracoes/[id]/index.vue`

**Passo 1: Formulário guiado**

`app/components/FormularioLancamento.vue`:

```vue
<script setup lang="ts">
import { camposInvalidos, montarLancamento, type Formulario } from '~~/shared/fiscal/formularios'

const props = defineProps<{
  declaracaoId: number
  formulario: Formulario
  pessoas: { cpf: string; nome: string }[]
}>()
const emit = defineEmits<{ salvo: [] }>()

const valores = ref<Record<string, string>>({})
const erro = ref('')
const enviando = ref(false)
const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro']

function limpar() {
  erro.value = ''
  valores.value = Object.fromEntries(
    props.formulario.campos.map((c) => {
      if (c.tipo === 'opcao') return [c.caminho, c.opcoes![0]!.valor]
      if (c.tipo === 'pessoa') return [c.caminho, props.pessoas[0]?.cpf ?? '']
      if (c.tipo === 'sim_nao') return [c.caminho, 'nao']
      if (c.tipo === 'mes') return [c.caminho, '1']
      return [c.caminho, '']
    }),
  )
}
watch(() => props.formulario, limpar, { immediate: true })

async function salvar() {
  // Evita salvar duas vezes com clique duplo, o que dobraria uma dedução.
  if (enviando.value) return
  erro.value = ''
  const invalidos = camposInvalidos(props.formulario, valores.value)
  if (invalidos.length > 0) {
    erro.value = `Valor inválido em: ${invalidos.join(', ')}. Use o formato 1.234,56.`
    return
  }
  enviando.value = true
  try {
    await enviar(`/api/declaracoes/${props.declaracaoId}/lancamentos`, 'POST', montarLancamento(props.formulario, valores.value))
    limpar()
    emit('salvo')
  } catch (e) {
    erro.value = mensagemDeErro(e)
  } finally {
    enviando.value = false
  }
}
</script>

<template>
  <form class="grade" @submit.prevent="salvar">
    <p class="suave" style="grid-column: 1 / -1">{{ formulario.descricao }}</p>
    <label v-for="campo in formulario.campos" :key="campo.caminho">
      {{ campo.rotulo }}
      <select v-if="campo.tipo === 'opcao'" v-model="valores[campo.caminho]">
        <option v-for="o in campo.opcoes" :key="o.valor" :value="o.valor">{{ o.rotulo }}</option>
      </select>
      <select v-else-if="campo.tipo === 'pessoa'" v-model="valores[campo.caminho]">
        <option v-for="p in pessoas" :key="p.cpf" :value="p.cpf">{{ p.nome }}</option>
      </select>
      <select v-else-if="campo.tipo === 'sim_nao'" v-model="valores[campo.caminho]">
        <option value="nao">Não</option>
        <option value="sim">Sim</option>
      </select>
      <select v-else-if="campo.tipo === 'mes'" v-model="valores[campo.caminho]">
        <option v-for="(nome, i) in MESES" :key="nome" :value="String(i + 1)">{{ nome }}</option>
      </select>
      <input v-else-if="campo.tipo === 'data'" v-model="valores[campo.caminho]" type="date" required>
      <input
        v-else-if="campo.tipo === 'dinheiro' || campo.tipo === 'dinheiro_com_sinal'"
        v-model="valores[campo.caminho]"
        inputmode="decimal"
        placeholder="0,00"
      >
      <input v-else-if="campo.tipo === 'documento'" v-model="valores[campo.caminho]" autocapitalize="characters" required>
      <input v-else v-model="valores[campo.caminho]" required>
      <small v-if="campo.dica">{{ campo.dica }}</small>
    </label>
    <button type="submit" :disabled="enviando">Salvar lançamento</button>
    <p v-if="erro" class="erro" style="grid-column: 1 / -1">{{ erro }}</p>
  </form>
</template>
```

**Passo 2: Página da declaração**

`app/pages/declaracoes/[id]/index.vue`:

```vue
<script setup lang="ts">
import type { DeclaracaoCompleta } from '~~/server/repositorio/declaracoes'
import { formatarReais } from '~~/shared/fiscal'
import { centavosParaTexto, formularios, resumirLancamento, textoParaCentavos } from '~~/shared/fiscal/formularios'
import { PARENTESCO, STATUS_DECLARACAO } from '~~/shared/fiscal/rotulos'

const id = Number(useRoute().params.id)
const base = `/api/declaracoes/${id}`
const { data: declaracao, refresh, error } = await useFetch<DeclaracaoCompleta>(base)
if (error.value) {
  throw createError({
    statusCode: error.value.statusCode ?? 404,
    message: (error.value.data as { message?: string } | undefined)?.message ?? 'Declaração não encontrada.',
    fatal: true,
  })
}
const { data: pessoas } = await useFetch('/api/pessoas')

// Cada seção mostra o próprio erro, perto do formulário que o causou.
const erros = reactive({ status: '', dependentes: '', lancamentos: '', bens: '' })
const ocupado = ref(false)

async function chamar(secao: keyof typeof erros, acao: () => Promise<unknown>) {
  if (ocupado.value) return
  ocupado.value = true
  erros[secao] = ''
  try {
    await acao()
    await refresh()
  } catch (e) {
    erros[secao] = mensagemDeErro(e)
  } finally {
    ocupado.value = false
  }
}

const confirmarRemocao = (oQue: string) => confirm(`Remover ${oQue}?`)

// Status
const status = computed({
  get: () => declaracao.value?.status ?? 'rascunho',
  set: (novo) => chamar('status', () => enviar(base, 'PATCH', { status: novo })),
})

// Dependentes
const novoDependente = reactive({ pessoaId: null as number | null, parentesco: 'filho_ate_21' as keyof typeof PARENTESCO })
const candidatos = computed(() => {
  const ocupados = new Set([declaracao.value?.pessoaId, ...(declaracao.value?.dependentes.map((d) => d.pessoa.id) ?? [])])
  return (pessoas.value ?? []).filter((p) => !ocupados.has(p.id))
})
const adicionarDependente = () =>
  chamar('dependentes', async () => {
    if (novoDependente.pessoaId === null) throw new Error('Escolha a pessoa.')
    await enviar(`${base}/dependentes`, 'POST', novoDependente)
    novoDependente.pessoaId = null
  })
const removerDependente = (depId: number, nome: string) => {
  if (confirmarRemocao(`${nome} dos dependentes`)) chamar('dependentes', () => enviar(`${base}/dependentes/${depId}`, 'DELETE'))
}

// Lançamentos
const tipoNovo = ref(formularios[0]!.tipo)
const formularioNovo = computed(() => formularios.find((f) => f.tipo === tipoNovo.value)!)
const pessoasDaDeclaracao = computed(() =>
  declaracao.value ? [declaracao.value.titular, ...declaracao.value.dependentes.map((d) => d.pessoa)] : [],
)
const removerLancamento = (lancId: number, titulo: string) => {
  if (confirmarRemocao(`o lançamento "${titulo}"`)) chamar('lancamentos', () => enviar(`${base}/lancamentos/${lancId}`, 'DELETE'))
}

// Bens
const novoBem = reactive({ grupo: '', codigo: '', descricao: '', saldoAnterior: '', saldoAtual: '' })
const saldosEditados = reactive<Record<number, string>>({})
function saldo(texto: string): number {
  const centavos = textoParaCentavos(texto)
  if (Number.isNaN(centavos)) throw new Error(`Saldo inválido: "${texto}". Use o formato 1.234,56.`)
  if (centavos < 0) throw new Error('O saldo de um bem não pode ser negativo.')
  return centavos
}
const corpoBem = (b: typeof novoBem) => ({
  ...b,
  saldoAnterior: saldo(b.saldoAnterior),
  saldoAtual: saldo(b.saldoAtual),
})
const adicionarBem = () =>
  chamar('bens', async () => {
    await enviar(`${base}/bens`, 'POST', corpoBem(novoBem))
    Object.assign(novoBem, { grupo: '', codigo: '', descricao: '', saldoAnterior: '', saldoAtual: '' })
  })
function salvarSaldo(bem: DeclaracaoCompleta['bens'][number]) {
  return chamar('bens', async () => {
    const saldoAtual = saldo(saldosEditados[bem.id] ?? centavosParaTexto(bem.saldoAtual))
    await enviar(`${base}/bens/${bem.id}`, 'PUT', { ...bem, saldoAtual })
    delete saldosEditados[bem.id]
  })
}
const removerBem = (bemId: number, descricao: string) => {
  if (confirmarRemocao(`o bem "${descricao}"`)) chamar('bens', () => enviar(`${base}/bens/${bemId}`, 'DELETE'))
}
</script>

<template>
  <template v-if="declaracao">
    <div class="linha">
      <h1>{{ declaracao.titular.nome }}, ano-calendário {{ declaracao.anoCalendario }}</h1>
    </div>
    <div class="linha">
      <label>Status
        <select v-model="status" :disabled="ocupado">
          <option v-for="(rotulo, valor) in STATUS_DECLARACAO" :key="valor" :value="valor">{{ rotulo }}</option>
        </select>
      </label>
      <NuxtLink class="botao" :to="`/declaracoes/${id}/resultado`">Ver resultado e roteiro</NuxtLink>
    </div>
    <p v-if="erros.status" class="erro">{{ erros.status }}</p>

    <section class="cartao">
      <h2>Dependentes</h2>
      <table v-if="declaracao.dependentes.length">
        <tbody>
          <tr v-for="d in declaracao.dependentes" :key="d.id">
            <td>{{ d.pessoa.nome }}</td>
            <td>{{ PARENTESCO[d.parentesco] }}</td>
            <td class="valor">
              <button class="secundario" :aria-label="`Remover ${d.pessoa.nome} dos dependentes`" :disabled="ocupado" @click="removerDependente(d.id, d.pessoa.nome)">
                Remover
              </button>
            </td>
          </tr>
        </tbody>
      </table>
      <form v-if="candidatos.length" class="grade" @submit.prevent="adicionarDependente">
        <label>Pessoa
          <select v-model.number="novoDependente.pessoaId" required>
            <option :value="null" disabled>Escolha</option>
            <option v-for="p in candidatos" :key="p.id" :value="p.id">{{ p.nome }}</option>
          </select>
        </label>
        <label>Tipo de dependência
          <select v-model="novoDependente.parentesco">
            <option v-for="(rotulo, valor) in PARENTESCO" :key="valor" :value="valor">{{ rotulo }}</option>
          </select>
        </label>
        <button type="submit" :disabled="ocupado">Adicionar dependente</button>
      </form>
      <p v-if="erros.dependentes" class="erro">{{ erros.dependentes }}</p>
    </section>

    <section class="cartao">
      <h2>Lançamentos</h2>
      <table v-if="declaracao.lancamentos.length">
        <tbody>
          <tr v-for="l in declaracao.lancamentos" :key="l.id">
            <td>
              {{ resumirLancamento(l.dados).titulo }}<br>
              <span class="suave">{{ resumirLancamento(l.dados).detalhe }}</span>
            </td>
            <td class="valor">{{ formatarReais(resumirLancamento(l.dados).valor) }}</td>
            <td class="valor">
              <button
                class="secundario"
                :aria-label="`Remover ${resumirLancamento(l.dados).detalhe}`"
                :disabled="ocupado"
                @click="removerLancamento(l.id, resumirLancamento(l.dados).detalhe)"
              >
                Remover
              </button>
            </td>
          </tr>
        </tbody>
      </table>
      <p v-if="erros.lancamentos" class="erro">{{ erros.lancamentos }}</p>
      <h3>Novo lançamento</h3>
      <label>Documento
        <select v-model="tipoNovo">
          <option v-for="f in formularios" :key="f.tipo" :value="f.tipo">{{ f.titulo }}</option>
        </select>
      </label>
      <FormularioLancamento
        :declaracao-id="id"
        :formulario="formularioNovo"
        :pessoas="pessoasDaDeclaracao"
        @salvo="refresh"
      />
    </section>

    <section class="cartao">
      <h2>Bens e direitos</h2>
      <table v-if="declaracao.bens.length">
        <thead>
          <tr>
            <th>Bem</th>
            <th class="valor">31/12/{{ declaracao.anoCalendario - 1 }}</th>
            <th class="valor">31/12/{{ declaracao.anoCalendario }}</th>
            <th />
          </tr>
        </thead>
        <tbody>
          <tr v-for="b in declaracao.bens" :key="b.id">
            <td>{{ b.descricao }}<br><span class="suave">Grupo {{ b.grupo }}, código {{ b.codigo }}</span></td>
            <td class="valor">{{ formatarReais(b.saldoAnterior) }}</td>
            <td class="valor">
              <input
                :value="saldosEditados[b.id] ?? centavosParaTexto(b.saldoAtual)"
                :aria-label="`Saldo de ${b.descricao} em 31/12/${declaracao.anoCalendario}`"
                inputmode="decimal"
                size="10"
                @input="saldosEditados[b.id] = ($event.target as HTMLInputElement).value"
              >
            </td>
            <td class="valor linha">
              <button class="secundario" :aria-label="`Salvar saldo de ${b.descricao}`" :disabled="ocupado" @click="salvarSaldo(b)">
                {{ saldosEditados[b.id] === undefined ? 'Salvar' : 'Salvar alteração' }}
              </button>
              <button class="secundario" :aria-label="`Remover ${b.descricao}`" :disabled="ocupado" @click="removerBem(b.id, b.descricao)">
                Remover
              </button>
            </td>
          </tr>
        </tbody>
      </table>
      <form class="grade" @submit.prevent="adicionarBem">
        <label>Grupo <input v-model="novoBem.grupo" inputmode="numeric" maxlength="2" required><small>Ex.: 01 imóveis</small></label>
        <label>Código <input v-model="novoBem.codigo" inputmode="numeric" maxlength="2" required><small>Veja a tabela do programa</small></label>
        <label>Descrição <input v-model="novoBem.descricao" required></label>
        <label>Saldo em 31/12/{{ declaracao.anoCalendario - 1 }} <input v-model="novoBem.saldoAnterior" inputmode="decimal" placeholder="0,00"></label>
        <label>Saldo em 31/12/{{ declaracao.anoCalendario }} <input v-model="novoBem.saldoAtual" inputmode="decimal" placeholder="0,00"></label>
        <button type="submit" :disabled="ocupado">Adicionar bem</button>
      </form>
      <p v-if="erros.bens" class="erro">{{ erros.bens }}</p>
    </section>
  </template>
</template>
```

**Passo 3: Conferir os tipos**

Rode: `npm run typecheck`
Esperado: termina sem erros.

**Passo 4: Conferir no navegador**

Crie uma declaração de 2025, adicione um dependente, lance um informe de rendimentos e cadastre um bem. Mude o saldo atual do bem e salve.
Esperado: cada item aparece na lista correspondente. Um CNPJ inválido mostra a mensagem do Zod em vermelho.

**Passo 5: Commit**

```bash
git add app/components app/pages/declaracoes
git commit -m "feat(ui): página da declaração com formulários guiados"
```

### Tarefa 21: Resultado e roteiro

**Arquivos:**
- Criar: `app/pages/declaracoes/[id]/resultado.vue`, `app/error.vue`

**Passo 1: Implementar**

```vue
<script setup lang="ts">
import { descreverSaldo, formatarReais } from '~~/shared/fiscal'

const id = Number(useRoute().params.id)
const { data: analise, error } = await useFetch(`/api/declaracoes/${id}/analise`)
if (error.value) {
  throw createError({
    statusCode: error.value.statusCode ?? 404,
    message: (error.value.data as { message?: string } | undefined)?.message ?? 'Declaração não encontrada.',
    fatal: true,
  })
}

const linhas = [
  { rotulo: 'Base de cálculo', campo: 'baseCalculo' },
  { rotulo: 'Imposto pela tabela', campo: 'impostoTabela' },
  { rotulo: 'Redução (Lei 15.270/2025)', campo: 'reducao' },
  { rotulo: 'Imposto devido', campo: 'impostoDevido' },
] as const

const deducoes = [
  { rotulo: 'Previdência oficial', campo: 'previdenciaOficial' },
  { rotulo: 'Previdência privada (PGBL)', campo: 'previdenciaPrivada' },
  { rotulo: 'Dependentes', campo: 'dependentes' },
  { rotulo: 'Educação', campo: 'educacao' },
  { rotulo: 'Saúde', campo: 'saude' },
  { rotulo: 'Pensão alimentícia', campo: 'pensaoAlimenticia' },
  { rotulo: 'Total', campo: 'total' },
] as const

</script>

<template>
  <template v-if="analise">
    <NuxtLink :to="`/declaracoes/${id}`">Voltar para a declaração</NuxtLink>
    <h1>Resultado: {{ analise.declaracao.titular }}, {{ analise.declaracao.anoCalendario }}</h1>

    <section class="cartao">
      <h2>Alertas</h2>
      <p v-if="!analise.alertas.length" class="suave">Nenhum alerta.</p>
      <div v-for="a in analise.alertas" :key="a.codigo + a.mensagem" class="alerta" :class="a.nivel">
        <strong>{{ a.nivel === 'bloqueante' ? 'Corrija antes de entregar' : 'Atenção' }}:</strong> {{ a.mensagem }}
      </div>
    </section>

    <section class="cartao">
      <h2>Comparação dos modelos</h2>
      <p v-if="analise.calculo.economia > 0">
        O modelo <strong>{{ analise.calculo.recomendado }}</strong> é o melhor para esta declaração
        e economiza {{ formatarReais(analise.calculo.economia) }}.
      </p>
      <p v-else>Os dois modelos dão o mesmo imposto. O simplificado é mais fácil de preencher.</p>
      <table>
        <thead>
          <tr>
            <th />
            <th class="valor" :class="{ recomendado: analise.calculo.recomendado === 'completo' }">Completo</th>
            <th class="valor" :class="{ recomendado: analise.calculo.recomendado === 'simplificado' }">Simplificado</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Rendimentos tributáveis</td>
            <td class="valor">{{ formatarReais(analise.calculo.totais.tributaveis) }}</td>
            <td class="valor">{{ formatarReais(analise.calculo.totais.tributaveis) }}</td>
          </tr>
          <tr>
            <td>Deduções ou desconto</td>
            <td class="valor">{{ formatarReais(analise.calculo.deducoes.total) }}</td>
            <td class="valor">{{ formatarReais(analise.calculo.simplificado.desconto) }}</td>
          </tr>
          <tr v-for="l in linhas" :key="l.campo">
            <td>{{ l.rotulo }}</td>
            <td class="valor">{{ formatarReais(analise.calculo.completo[l.campo]) }}</td>
            <td class="valor">{{ formatarReais(analise.calculo.simplificado[l.campo]) }}</td>
          </tr>
          <tr>
            <td>Imposto já pago</td>
            <td class="valor">{{ formatarReais(analise.calculo.totais.impostoPago) }}</td>
            <td class="valor">{{ formatarReais(analise.calculo.totais.impostoPago) }}</td>
          </tr>
          <tr>
            <td><strong>Resultado</strong></td>
            <td class="valor"><strong>{{ descreverSaldo(analise.calculo.completo.saldo) }}</strong></td>
            <td class="valor"><strong>{{ descreverSaldo(analise.calculo.simplificado.saldo) }}</strong></td>
          </tr>
        </tbody>
      </table>
      <h3>Deduções do modelo completo</h3>
      <dl class="campos">
        <template v-for="d in deducoes" :key="d.campo">
          <dt>{{ d.rotulo }}</dt>
          <dd>{{ formatarReais(analise.calculo.deducoes[d.campo]) }}</dd>
        </template>
      </dl>
    </section>

    <section class="cartao">
      <h2>Roteiro de preenchimento</h2>
      <p class="suave">Siga as fichas na ordem em que aparecem no programa da Receita.</p>
      <article v-for="ficha in analise.roteiro" :key="ficha.ficha">
        <h3>{{ ficha.ficha }}</h3>
        <p v-if="ficha.instrucao" class="suave">{{ ficha.instrucao }}</p>
        <div v-for="item in ficha.itens" :key="item.titulo">
          <strong>{{ item.titulo }}</strong>
          <dl class="campos">
            <template v-for="c in item.campos" :key="c.rotulo">
              <dt>{{ c.rotulo }}</dt>
              <dd>{{ c.valor }}</dd>
            </template>
          </dl>
        </div>
      </article>
    </section>
  </template>
</template>
```

`app/error.vue` mostra uma página clara quando a declaração não existe, com um botão de volta ao painel:

```vue
<script setup lang="ts">
import type { NuxtError } from '#app'

defineProps<{ error: NuxtError }>()
</script>

<template>
  <main>
    <h1>{{ error.statusCode === 404 ? 'Não encontrado' : 'Algo deu errado' }}</h1>
    <p>{{ error.message }}</p>
    <button type="button" @click="clearError({ redirect: '/' })">Voltar ao painel</button>
  </main>
</template>
```

**Passo 2: Conferir**

Rode `npm run typecheck` e depois abra o resultado da declaração criada na tarefa anterior.
Esperado: nenhum erro de tipos. A página mostra os alertas, a comparação com o modelo recomendado destacado e o roteiro por ficha. Numa declaração de 2026 aparece o aviso de regras pendentes de conferência.

**Passo 3: Commit**

```bash
git add "app/pages/declaracoes/[id]/resultado.vue" app/error.vue
git commit -m "feat(ui): resultado com comparação, alertas e roteiro"
```

### Tarefa 22: Teste de ponta a ponta

O teste sobe o app com um banco separado, apagado a cada execução. Ele espera o Vue assumir a página antes de digitar, senão o que foi digitado se perde.

**Arquivos:**
- Criar: `playwright.config.ts`, `tests/e2e/declaracao.spec.ts`

**Passo 1: Configurar o Playwright**

`playwright.config.ts`:

```ts
import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: 'tests/e2e',
  use: { baseURL: 'http://127.0.0.1:3100' },
  webServer: {
    // Banco separado e zerado a cada execução, para não tocar nos dados reais da família.
    command: 'rm -f data/e2e.sqlite* && nuxt dev --host 127.0.0.1 --port 3100',
    url: 'http://127.0.0.1:3100',
    env: { CONTA_AQUI_DB: 'data/e2e.sqlite' },
    reuseExistingServer: false,
    timeout: 120_000,
  },
})
```

**Passo 2: Escrever o teste**

O nome termina em `.spec.ts` para o Vitest não pegar este arquivo.

`tests/e2e/declaracao.spec.ts`:

```ts
import { expect, test, type Page } from '@playwright/test'

// Só interaja depois que o Vue assumir a página, senão o que foi digitado se perde.
async function abrir(page: Page, caminho: string) {
  await page.goto(caminho)
  await page.waitForFunction(
    () => (window as unknown as { useNuxtApp?: () => { isHydrating: boolean } }).useNuxtApp?.().isHydrating === false,
  )
}

test('cadastra a titular, lança o informe e vê a restituição', async ({ page }) => {
  await abrir(page, '/')

  await page.getByLabel('Nome').fill('Ana Teste')
  await page.getByLabel('CPF').fill('529.982.247-25')
  await page.getByLabel('Data de nascimento').fill('1985-03-10')
  await page.getByRole('button', { name: 'Cadastrar pessoa' }).click()
  await expect(page.getByText('Ana Teste, CPF 529.982.247-25')).toBeVisible()

  await page.getByLabel('Titular').selectOption({ label: 'Ana Teste' })
  await page.getByLabel('Ano-calendário').selectOption('2025')
  await page.getByRole('button', { name: 'Criar declaração' }).click()
  await expect(page.getByRole('heading', { name: 'Ana Teste, ano-calendário 2025' })).toBeVisible()

  await page.getByLabel('Fonte pagadora', { exact: true }).fill('Empresa Exemplo Ltda')
  await page.getByLabel('CNPJ ou CPF (fonte pagadora)').fill('11222333000181')
  await page.getByLabel('Total dos rendimentos').fill('1,2,3')
  await page.getByRole('button', { name: 'Salvar lançamento' }).click()
  await expect(page.getByText('Valor inválido em: Total dos rendimentos')).toBeVisible()

  await page.getByLabel('Total dos rendimentos').fill('100.000,00')
  await page.getByLabel('Contribuição previdenciária oficial').fill('9.000,00')
  await page.getByLabel('Imposto retido na fonte').fill('15.000,00')
  await page.getByRole('button', { name: 'Salvar lançamento' }).click()
  await expect(page.getByText('Empresa Exemplo Ltda')).toBeVisible()

  await page.getByRole('link', { name: 'Ver resultado e roteiro' }).click()
  await expect(page.getByRole('heading', { name: 'Comparação dos modelos' })).toBeVisible()
  await expect(page.getByText('Rendimentos Tributáveis Recebidos de Pessoa Jurídica')).toBeVisible()
  await expect(page.getByText(/A restituir R\$/).first()).toBeVisible()
})

test('mostra a mensagem da API quando o CPF é inválido', async ({ page }) => {
  await abrir(page, '/')
  await page.getByLabel('Nome').fill('Pessoa Errada')
  await page.getByLabel('CPF').fill('111.111.111-11')
  await page.getByLabel('Data de nascimento').fill('1990-01-01')
  await page.getByRole('button', { name: 'Cadastrar pessoa' }).click()
  await expect(page.getByText('CPF inválido')).toBeVisible()
})

test('dependente, bem com erro perto do formulário, remoção e página de erro', async ({ page }) => {
  await abrir(page, '/')
  for (const [nome, cpf, nascimento] of [['Carlos Teste', '123.456.789-09', '1980-05-05'], ['Bia Teste', '111.444.777-35', '2012-01-01']]) {
    await page.getByLabel('Nome').fill(nome!)
    await page.getByLabel('CPF').fill(cpf!)
    await page.getByLabel('Data de nascimento').fill(nascimento!)
    await page.getByRole('button', { name: 'Cadastrar pessoa' }).click()
    await expect(page.getByText(`${nome}, CPF`)).toBeVisible()
  }

  await page.getByRole('button', { name: 'Criar declaração' }).click()
  await expect(page.getByText('Escolha o titular.')).toBeVisible()

  await page.getByLabel('Titular').selectOption({ label: 'Carlos Teste' })
  await page.getByLabel('Ano-calendário').selectOption('2025')
  await page.getByRole('button', { name: 'Criar declaração' }).click()
  await expect(page.getByRole('heading', { name: 'Carlos Teste, ano-calendário 2025' })).toBeVisible()

  await page.getByRole('combobox', { name: 'Pessoa', exact: true }).selectOption({ label: 'Bia Teste' })
  await page.getByRole('button', { name: 'Adicionar dependente' }).click()
  await expect(page.getByRole('cell', { name: 'Bia Teste', exact: true })).toBeVisible()

  await page.getByLabel('Grupo').fill('1')
  await page.getByLabel('Código').fill('01')
  await page.getByLabel('Descrição').fill('Conta corrente')
  await page.getByRole('button', { name: 'Adicionar bem' }).click()
  await expect(page.locator('section', { hasText: 'Bens e direitos' }).getByText('Grupo com 2 dígitos')).toBeVisible()

  await page.getByLabel('Grupo').fill('06')
  await page.getByRole('button', { name: 'Adicionar bem' }).click()
  await expect(page.getByRole('cell', { name: /^Conta corrente/ })).toBeVisible()

  page.on('dialog', (dialogo) => dialogo.accept())
  await page.getByRole('button', { name: 'Remover Conta corrente' }).click()
  await expect(page.getByRole('cell', { name: /^Conta corrente/ })).toHaveCount(0)

  await abrir(page, '/declaracoes/999')
  await expect(page.getByRole('heading', { name: 'Não encontrado' })).toBeVisible()
  await expect(page.getByText('Declaração 999 não encontrada.')).toBeVisible()
})
```

**Passo 3: Instalar o navegador e rodar**

```bash
npx playwright install chromium
npm run test:e2e
```

Esperado: `3 passed`.

**Passo 4: Commit**

```bash
git add playwright.config.ts tests/e2e
git commit -m "test(e2e): fluxo de cadastro até o resultado"
```

### Tarefa 23: README e verificação final

**Arquivos:**
- Criar: `README.md`

**Passo 1: Atualizar o README**

O README foi criado durante a execução, logo após a Tarefa 14, quando o app ainda não abria no navegador. Substitua-o pela versão abaixo, que marca tudo como pronto e documenta a API, a proteção e o teste no navegador.

````markdown
# Conta Aqui

App local que ajuda a família a preparar a declaração anual do Imposto de Renda Pessoa Física (IRPF), como um contador faria. Ele organiza informes e recibos, calcula o imposto nos modelos completo e simplificado, aponta riscos de malha fina e gera um roteiro do que digitar em cada ficha do programa da Receita Federal.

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

- macOS, Linux ou Windows com Node.js 26. O desenvolvimento usa o Node 26.0.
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

### Passo a passo

1. **Cadastre as pessoas da família** no painel, inclusive quem vai ser dependente.
2. **Crie a declaração** de cada titular e do ano-calendário. Os bens do ano anterior entram sozinhos, com o saldo final do ano passado como saldo inicial.
3. **Adicione os dependentes** de cada declaração. Uma pessoa só pode estar em uma declaração por ano.
4. **Lance os documentos** pelos formulários guiados. As dicas apontam o quadro e a linha do informe de rendimentos. Valores aceitam o formato brasileiro, como `1.234,56` ou `5.000`.
5. **Atualize os bens e direitos** com o saldo em 31 de dezembro.
6. **Abra o resultado.** Ele mostra os alertas, a comparação entre os modelos completo e simplificado e o roteiro ficha por ficha.
7. **Preencha o programa da Receita** seguindo o roteiro e confira se o programa chegou aos mesmos valores do resumo.

## Seus dados

Tudo fica num arquivo no seu computador: `data/conta-aqui.sqlite`. A pasta `data/` está fora do Git, porque contém CPFs e rendimentos. Nenhum dado sai da máquina.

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
│   ├── fiscal/           testes do motor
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
````

**Passo 2: Rodar todas as verificações**

```bash
npm test
npm run typecheck
npm run test:e2e
npm run build
```

Esperado:

| Verificação | Resultado |
|---|---|
| Testes unitários | 131 passando em 15 arquivos, mais o caso real da Tarefa 11 |
| Tipos | nenhum erro |
| Ponta a ponta | 3 passando |
| Build | `Build complete!` |

**Passo 3: Conferir que o servidor de produção só atende este computador**

```bash
npm run start &
sleep 3
lsof -nP -iTCP -sTCP:LISTEN | grep node
kill %1
```

Esperado: o processo escuta em `127.0.0.1:3000`, e não em `*:3000`.

**Passo 4: Commit**

```bash
git add README.md
git commit -m "docs: README com uso, backup e atualização anual das regras"
```

---

## Depois da primeira versão

Fora deste plano, na ordem sugerida pelo design:

1. Leitura de PDF dos informes por IA, com revisão humana antes de gravar.
2. Acompanhamento mensal: carnê-leão, DARF de renda variável e alertas de prazo.
3. Reaproveitar fontes pagadoras e prestadores entre anos.
4. Deduzir PGBL pago para dependente de até 16 anos sem renda própria, que a Receita aceita. Hoje o app deixa essa dedução de fora.
