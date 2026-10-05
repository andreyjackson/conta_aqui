import { describe, expect, it } from 'vitest'
import { gerarAlertas, idadeEm31Dez } from '../../shared/fiscal/alertas'
import { calcularDeclaracao } from '../../shared/fiscal/calculo'
import { reais } from '../../shared/fiscal/dinheiro'
import type { DeclaracaoEntrada } from '../../shared/fiscal/entrada'
import { obterRegras } from '../../shared/fiscal/regras'
import { CPF_FILHA, CPF_FILHO, entradaBase, pagamento, salario } from './fixtures'

function codigos(entrada: DeclaracaoEntrada, cpfsEmOutrasDeclaracoes: string[] = []) {
  const regras = { ...obterRegras(entrada.anoCalendario), pendenteVerificacao: false }
  const calculo = calcularDeclaracao(entrada, regras)
  return gerarAlertas(entrada, calculo, regras, { cpfsEmOutrasDeclaracoes }).map((a) => `${a.nivel}:${a.codigo}`)
}

describe('gerarAlertas', () => {
  it('declaração simples e correta não gera alertas', () => {
    expect(codigos(entradaBase({ lancamentos: [salario(60000)] }))).toEqual([])
  })

  it('avisa quando as regras do ano não foram conferidas', () => {
    const entrada = entradaBase({ anoCalendario: 2026 })
    const regras = obterRegras(2026)
    const alertas = gerarAlertas(entrada, calcularDeclaracao(entrada, regras), regras, { cpfsEmOutrasDeclaracoes: [] })
    expect(alertas.map((a) => a.codigo)).toContain('regras-nao-conferidas')
  })

  it('bloqueia dependente que já está em outra declaração do ano', () => {
    const entrada = entradaBase({
      dependentes: [{ cpf: CPF_FILHA, nome: 'Bia', dataNascimento: '2012-01-01', parentesco: 'filho_ate_21' }],
    })
    expect(codigos(entrada, [CPF_FILHA])).toContain('bloqueante:cpf-duplicado')
  })

  it('bloqueia filho acima da idade limite', () => {
    const entrada = entradaBase({
      dependentes: [{ cpf: CPF_FILHO, nome: 'Caio', dataNascimento: '2000-06-01', parentesco: 'filho_ate_21' }],
    })
    expect(codigos(entrada)).toContain('bloqueante:idade-dependente')
  })

  it('bloqueia lançamento de quem não está na declaração', () => {
    const entrada = entradaBase({ lancamentos: [pagamento('medico', 100, { beneficiarioCpf: CPF_FILHO })] })
    expect(codigos(entrada)).toContain('bloqueante:beneficiario-fora')
  })

  it('avisa PGBL sem previdência oficial', () => {
    const entrada = entradaBase({ lancamentos: [salario(100000), pagamento('previdencia_privada_pgbl', 1000)] })
    expect(codigos(entrada)).toContain('aviso:pgbl-sem-oficial')
    const aposentado = entradaBase({
      lancamentos: [salario(100000, { aposentadoria: true }), pagamento('previdencia_privada_pgbl', 1000)],
    })
    expect(codigos(aposentado)).not.toContain('aviso:pgbl-sem-oficial')
  })

  it('avisa variação patrimonial maior que a renda', () => {
    const entrada = entradaBase({
      lancamentos: [salario(50000)],
      bens: [{ grupo: '01', codigo: '11', descricao: 'Apartamento', saldoAnterior: 0, saldoAtual: reais(300000) }],
    })
    expect(codigos(entrada)).toContain('aviso:variacao-patrimonial')
  })

  it('avisa carnê-leão não pago e ganho de capital', () => {
    const entrada = entradaBase({
      lancamentos: [
        {
          tipo: 'rendimento_pf', natureza: 'aluguel', beneficiarioCpf: '52998224725',
          pagador: { documento: CPF_FILHA, nome: 'Inquilina' },
          valor: reais(12000), despesasAluguel: 0, previdenciaOficial: 0, carneLeaoPago: 0,
        },
        {
          tipo: 'ganho_capital', descricao: 'Venda do carro', dataAlienacao: '2025-05-10',
          valorAlienacao: reais(80000), custoAquisicao: reais(60000), impostoPago: 0,
        },
      ],
    })
    expect(codigos(entrada)).toEqual(expect.arrayContaining(['aviso:carne-leao', 'aviso:gcap']))
  })

  it('avisa renda acima do limite de altas rendas em 2026', () => {
    const entrada = entradaBase({ anoCalendario: 2026, lancamentos: [salario(700000)] })
    expect(codigos(entrada)).toContain('aviso:altas-rendas')
  })

  it('calcula a idade em 31 de dezembro', () => {
    expect(idadeEm31Dez('2004-12-31', 2025)).toBe(21)
  })
})
