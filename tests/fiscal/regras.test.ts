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
