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
