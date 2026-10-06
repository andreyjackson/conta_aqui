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
