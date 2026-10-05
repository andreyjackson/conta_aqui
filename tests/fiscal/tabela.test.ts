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
