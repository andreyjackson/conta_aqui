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
