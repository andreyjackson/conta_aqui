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
