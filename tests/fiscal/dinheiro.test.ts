import { describe, expect, it } from 'vitest'
import { formatarReais, percentual, reais, somar } from '../../shared/fiscal/dinheiro'

describe('dinheiro', () => {
  it('converte reais para centavos sem erro de ponto flutuante', () => {
    expect(reais(0.1 + 0.2)).toBe(30)
    expect(reais(1234.56)).toBe(123456)
  })

  it('aplica percentual arredondando para o centavo', () => {
    expect(percentual(reais(100), 0.2)).toBe(2000)
    expect(percentual(5, 0.5)).toBe(3)
  })

  it('soma listas, inclusive vazias', () => {
    expect(somar([])).toBe(0)
    expect(somar([1, 2, 3])).toBe(6)
  })

  it('formata em reais no padrão brasileiro', () => {
    expect(formatarReais(123456)).toBe('R$\u00a01.234,56')
  })
})
