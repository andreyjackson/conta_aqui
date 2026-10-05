import { describe, expect, it } from 'vitest'
import { anosSuportados, obterRegras } from '../../shared/fiscal/regras'

describe('regras por ano', () => {
  it('devolve as regras de um ano suportado', () => {
    expect(obterRegras(2025).anoCalendario).toBe(2025)
  })

  it('falha com mensagem clara para ano sem regras', () => {
    expect(() => obterRegras(2019)).toThrow('Sem regras para o ano-calendário 2019')
  })

  // Pega erro de digitação: a parcela a deduzir de cada faixa tem que deixar a tabela contínua.
  it.each(anosSuportados)('tabela de %i é contínua e termina sem limite', (ano) => {
    const tabela = obterRegras(ano).tabelaAnual
    expect(tabela.at(-1)!.ate).toBeNull()
    for (let i = 1; i < tabela.length; i++) {
      const anterior = tabela[i - 1]!
      const atual = tabela[i]!
      const esperada = anterior.deducao + (atual.aliquota - anterior.aliquota) * anterior.ate!
      expect(Math.abs(atual.deducao - esperada)).toBeLessThanOrEqual(100)
    }
  })
})
