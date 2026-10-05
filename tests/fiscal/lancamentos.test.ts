import { describe, expect, it } from 'vitest'
import { doTipo, lancamento } from '../../shared/fiscal/lancamentos'
import { pagamento, salario } from './fixtures'

describe('esquemas de lançamento', () => {
  it('aceita um informe de rendimentos completo', () => {
    expect(lancamento.safeParse(salario(50000)).success).toBe(true)
  })

  it('recusa CPF inválido, valor negativo e centavos quebrados', () => {
    expect(lancamento.safeParse(salario(50000, { beneficiarioCpf: '11111111111' })).success).toBe(false)
    expect(lancamento.safeParse(salario(50000, { impostoRetido: -1 })).success).toBe(false)
    expect(lancamento.safeParse(salario(50000, { impostoRetido: 10.5 })).success).toBe(false)
  })

  it('recusa tipo desconhecido', () => {
    expect(lancamento.safeParse({ tipo: 'outra_coisa' }).success).toBe(false)
  })

  it('filtra lançamentos por tipo', () => {
    const lista = [salario(1000), pagamento('medico', 100), salario(2000)]
    expect(doTipo(lista, 'rendimento_pj')).toHaveLength(2)
  })
})

describe('documentos nos lançamentos', () => {
  it('aceita fonte pagadora com CNPJ alfanumérico', () => {
    const comCnpjNovo = salario(50000, { fonte: { documento: '12ABC34501DE35', nome: 'Empresa Nova' } })
    expect(lancamento.safeParse(comCnpjNovo).success).toBe(true)
  })
})
