import { describe, expect, it } from 'vitest'
import { gerarAlertas, idadeEm31Dez } from '../../shared/fiscal/alertas'
import { calcularDeclaracao } from '../../shared/fiscal/calculo'
import { reais } from '../../shared/fiscal/dinheiro'
import type { DeclaracaoEntrada } from '../../shared/fiscal/entrada'
import type { LancamentoDo } from '../../shared/fiscal/lancamentos'
import { obterRegras } from '../../shared/fiscal/regras'
import { CPF_FILHA, CPF_FILHO, CPF_TITULAR, entradaBase, pagamento, salario } from './fixtures'

function alertas(entrada: DeclaracaoEntrada, cpfsEmOutrasDeclaracoes: string[] = []) {
  const regras = { ...obterRegras(entrada.anoCalendario), pendenteVerificacao: false }
  const calculo = calcularDeclaracao(entrada, regras)
  return gerarAlertas(entrada, calculo, regras, { cpfsEmOutrasDeclaracoes })
}

function codigos(entrada: DeclaracaoEntrada, cpfsEmOutrasDeclaracoes: string[] = []) {
  return alertas(entrada, cpfsEmOutrasDeclaracoes).map((a) => `${a.nivel}:${a.codigo}`)
}

const filha = { cpf: CPF_FILHA, nome: 'Bia', dataNascimento: '2012-01-01', parentesco: 'filho_ate_21' as const }

function bolsa(mes: number, mercado: LancamentoDo<'renda_variavel'>['mercado'], resultado: number): LancamentoDo<'renda_variavel'> {
  return { tipo: 'renda_variavel', mes, mercado, resultado: reais(resultado), impostoPago: 0 }
}

describe('gerarAlertas', () => {
  it('declaração simples e correta não gera alertas', () => {
    expect(codigos(entradaBase({ lancamentos: [salario(60000)] }))).toEqual([])
  })

  it('avisa quando as regras do ano não foram conferidas', () => {
    const entrada = entradaBase({ anoCalendario: 2026 })
    const regras = obterRegras(2026)
    const lista = gerarAlertas(entrada, calcularDeclaracao(entrada, regras), regras, { cpfsEmOutrasDeclaracoes: [] })
    expect(lista.map((a) => a.codigo)).toContain('regras-nao-conferidas')
  })

  it('bloqueia dependente que já está em outra declaração do ano', () => {
    expect(codigos(entradaBase({ dependentes: [filha] }), [CPF_FILHA])).toContain('bloqueante:cpf-duplicado')
  })

  it('bloqueia filho acima da idade limite e aceita quem está no limite', () => {
    const velho = entradaBase({
      dependentes: [{ cpf: CPF_FILHO, nome: 'Caio', dataNascimento: '2000-06-01', parentesco: 'filho_ate_21' }],
    })
    expect(codigos(velho)).toContain('bloqueante:idade-dependente')

    const noLimite = entradaBase({
      dependentes: [{ cpf: CPF_FILHO, nome: 'Caio', dataNascimento: '2001-06-01', parentesco: 'filho_universitario_ate_24' }],
    })
    expect(codigos(noLimite)).not.toContain('bloqueante:idade-dependente')
  })

  it('lembra de informar rendimentos de dependente sem nenhum rendimento lançado', () => {
    expect(codigos(entradaBase({ dependentes: [filha] }))).toContain('aviso:renda-dependente')

    const comRenda = entradaBase({ dependentes: [filha], lancamentos: [salario(6000, { beneficiarioCpf: CPF_FILHA })] })
    expect(codigos(comRenda)).not.toContain('aviso:renda-dependente')
  })

  it('mostra o limite de renda dos pais em reais', () => {
    const entrada = entradaBase({
      dependentes: [{ cpf: CPF_FILHO, nome: 'Seu José', dataNascimento: '1950-01-01', parentesco: 'pais_avos' }],
    })
    const aviso = alertas(entrada).find((a) => a.codigo === 'renda-pais')!
    expect(aviso.mensagem).toContain('R$ 28.467,20')
  })

  it('bloqueia lançamento de quem não está na declaração, uma vez só', () => {
    const entrada = entradaBase({
      lancamentos: [pagamento('medico', 100, { beneficiarioCpf: CPF_FILHO }), pagamento('medico', 200, { beneficiarioCpf: CPF_FILHO })],
    })
    expect(codigos(entrada).filter((c) => c === 'bloqueante:beneficiario-fora')).toHaveLength(1)
  })

  it('bloqueia reembolso maior que o valor pago', () => {
    const entrada = entradaBase({ lancamentos: [pagamento('plano_saude', 100, { reembolso: reais(150) })] })
    expect(codigos(entrada)).toContain('bloqueante:reembolso-maior')
  })

  it('avisa PGBL sem previdência oficial, mas não para aposentado', () => {
    const entrada = entradaBase({ lancamentos: [salario(100000), pagamento('previdencia_privada_pgbl', 1000)] })
    expect(codigos(entrada)).toContain('aviso:pgbl-sem-oficial')

    const aposentado = entradaBase({
      lancamentos: [salario(100000, { aposentadoria: true }), pagamento('previdencia_privada_pgbl', 1000)],
    })
    expect(codigos(aposentado)).not.toContain('aviso:pgbl-sem-oficial')
  })

  it('avisa carnê-leão não pago', () => {
    const entrada = entradaBase({
      lancamentos: [{
        tipo: 'rendimento_pf', natureza: 'aluguel', beneficiarioCpf: CPF_TITULAR,
        pagador: { documento: CPF_FILHA, nome: 'Inquilina' },
        valor: reais(12000), despesasAluguel: 0, previdenciaOficial: 0, carneLeaoPago: 0,
      }],
    })
    expect(codigos(entrada)).toContain('aviso:carne-leao')
  })

  it('avisa GCAP só quando a venda teve ganho', () => {
    const venda = (valorAlienacao: number): LancamentoDo<'ganho_capital'> => ({
      tipo: 'ganho_capital', descricao: 'Venda do carro', dataAlienacao: '2025-05-10',
      valorAlienacao: reais(valorAlienacao), custoAquisicao: reais(60000), impostoPago: 0,
    })
    expect(codigos(entradaBase({ lancamentos: [salario(60000), venda(80000)] }))).toContain('aviso:gcap')
    expect(codigos(entradaBase({ lancamentos: [salario(60000), venda(40000)] }))).not.toContain('aviso:gcap')
  })

  it('avisa lucro em bolsa sem DARF, com mensagem cuidadosa para operações comuns', () => {
    const lista = alertas(entradaBase({ lancamentos: [salario(60000), bolsa(3, 'comum', 5000), bolsa(4, 'day_trade', 3000)] }))
    const mensagens = lista.filter((a) => a.codigo === 'darf-renda-variavel').map((a) => a.mensagem)
    expect(mensagens).toHaveLength(2)
    expect(mensagens[0]).toContain('até R$ 20 mil')
    expect(mensagens[1]).toContain('prejuízos anteriores')
  })

  describe('variação patrimonial', () => {
    it('avisa quando o patrimônio cresce mais que a renda', () => {
      const entrada = entradaBase({
        lancamentos: [salario(50000)],
        bens: [{ grupo: '01', codigo: '11', descricao: 'Apartamento', saldoAnterior: 0, saldoAtual: reais(300000) }],
      })
      expect(codigos(entrada)).toContain('aviso:variacao-patrimonial')
    })

    it('conta ganhos em bolsa como renda, sem alarme falso para investidor', () => {
      const entrada = entradaBase({
        lancamentos: [salario(60000), bolsa(6, 'comum', 50000)],
        bens: [{ grupo: '03', codigo: '01', descricao: 'Ações', saldoAnterior: reais(100000), saldoAtual: reais(200000) }],
      })
      expect(codigos(entrada)).not.toContain('aviso:variacao-patrimonial')
    })

    it('desconta imposto pago, INSS e despesas informadas', () => {
      const entrada = entradaBase({
        lancamentos: [
          salario(100000, { previdenciaOficial: reais(10000), impostoRetido: reais(12000) }),
          pagamento('hospital_clinica_laboratorio', 50000),
        ],
        bens: [{ grupo: '06', codigo: '01', descricao: 'Conta corrente', saldoAnterior: 0, saldoAtual: reais(60000) }],
      })
      expect(codigos(entrada)).toContain('aviso:variacao-patrimonial')
    })
  })

  it('avisa renda acima do limite de altas rendas só a partir de 2026', () => {
    expect(codigos(entradaBase({ anoCalendario: 2026, lancamentos: [salario(700000)] }))).toContain('aviso:altas-rendas')
    expect(codigos(entradaBase({ lancamentos: [salario(700000)] }))).not.toContain('aviso:altas-rendas')
  })

  it('calcula a idade em 31 de dezembro', () => {
    expect(idadeEm31Dez('2004-12-31', 2025)).toBe(21)
  })
})
