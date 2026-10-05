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
