import { describe, expect, it } from 'vitest'
import { calcularDeclaracao, calcularReducao } from '../../shared/fiscal/calculo'
import { reais } from '../../shared/fiscal/dinheiro'
import { obterRegras } from '../../shared/fiscal/regras'
import { CPF_FILHA, CPF_FILHO, CPF_TITULAR, entradaBase, pagamento, salario } from './fixtures'

const regras2025 = obterRegras(2025)
const regras2026 = obterRegras(2026)

describe('calcularDeclaracao', () => {
  it('família com dois filhos: completo vence o simplificado', () => {
    const entrada = entradaBase({
      dependentes: [
        { cpf: CPF_FILHA, nome: 'Bia', dataNascimento: '2012-01-01', parentesco: 'filho_ate_21' },
        { cpf: CPF_FILHO, nome: 'Caio', dataNascimento: '2015-01-01', parentesco: 'filho_ate_21' },
      ],
      lancamentos: [
        salario(100000, { previdenciaOficial: reais(9000), impostoRetido: reais(12000) }),
        pagamento('medico', 5000),
        pagamento('instrucao', 5000, { beneficiarioCpf: CPF_FILHA }),
        pagamento('instrucao', 5000, { beneficiarioCpf: CPF_FILHO }),
      ],
    })

    const r = calcularDeclaracao(entrada, regras2025)

    expect(r.totais.tributaveis).toBe(reais(100000))
    expect(r.deducoes).toEqual({
      previdenciaOficial: reais(9000),
      previdenciaPrivada: 0,
      dependentes: reais(4550.16),
      educacao: reais(7123),
      saude: reais(5000),
      pensaoAlimenticia: 0,
      total: reais(25673.16),
    })
    expect(r.completo.impostoDevido).toBe(reais(9586.1))
    expect(r.simplificado.desconto).toBe(reais(16754.34))
    expect(r.simplificado.impostoDevido).toBe(reais(12038.78))
    expect(r.recomendado).toBe('completo')
    expect(r.economia).toBe(reais(2452.68))
    expect(r.completo.saldo).toBe(reais(-2413.9))
  })

  it('sem deduções, recomenda o simplificado', () => {
    const r = calcularDeclaracao(entradaBase({ lancamentos: [salario(50000)] }), regras2025)
    expect(r.recomendado).toBe('simplificado')
  })

  it('educação respeita o limite por pessoa', () => {
    const entrada = entradaBase({ lancamentos: [salario(80000), pagamento('instrucao', 10000)] })
    expect(calcularDeclaracao(entrada, regras2025).deducoes.educacao).toBe(reais(3561.5))
  })

  it('saúde desconta o reembolso', () => {
    const entrada = entradaBase({ lancamentos: [salario(80000), pagamento('plano_saude', 6000, { reembolso: reais(1000) })] })
    expect(calcularDeclaracao(entrada, regras2025).deducoes.saude).toBe(reais(5000))
  })

  it('PGBL limitado a 12% e só com previdência oficial', () => {
    const comOficial = entradaBase({
      lancamentos: [salario(100000, { previdenciaOficial: reais(9000) }), pagamento('previdencia_privada_pgbl', 20000)],
    })
    expect(calcularDeclaracao(comOficial, regras2025).deducoes.previdenciaPrivada).toBe(reais(12000))

    const semOficial = entradaBase({ lancamentos: [salario(100000), pagamento('previdencia_privada_pgbl', 20000)] })
    expect(calcularDeclaracao(semOficial, regras2025).deducoes.previdenciaPrivada).toBe(0)
  })

  it('aluguel de pessoa física entra líquido das despesas do locador e soma o carnê-leão pago', () => {
    const entrada = entradaBase({
      lancamentos: [{
        tipo: 'rendimento_pf',
        natureza: 'aluguel',
        beneficiarioCpf: CPF_TITULAR,
        pagador: { documento: CPF_FILHA, nome: 'Inquilina' },
        valor: reais(24000),
        despesasAluguel: reais(3000),
        previdenciaOficial: 0,
        carneLeaoPago: reais(500),
      }],
    })
    const r = calcularDeclaracao(entrada, regras2025)
    expect(r.totais.tributaveis).toBe(reais(21000))
    expect(r.totais.impostoPago).toBe(reais(500))
  })

  it('13º e aplicações vão para exclusivos; isentos ficam fora da base', () => {
    const entrada = entradaBase({
      lancamentos: [
        salario(60000, { decimoTerceiro: reais(5000) }),
        {
          tipo: 'rendimento_isento',
          natureza: 'lucros_dividendos',
          beneficiarioCpf: CPF_TITULAR,
          fonte: { documento: '11222333000181', nome: 'Minha Empresa' },
          valor: reais(40000),
        },
      ],
    })
    const r = calcularDeclaracao(entrada, regras2025)
    expect(r.totais).toMatchObject({ tributaveis: reais(60000), isentos: reais(40000), exclusivos: reais(5000) })
  })
})

describe('redução da Lei 15.270/2025 (2026)', () => {
  it('não existe em 2025', () => {
    expect(calcularReducao(reais(50000), reais(1000), regras2025)).toBe(0)
  })

  it('zera o imposto do simplificado até R$ 60 mil de tributáveis', () => {
    const r = calcularDeclaracao(entradaBase({ anoCalendario: 2026, lancamentos: [salario(60000)] }), regras2026)
    // base 48.000 x 22,5% - 8.105,85 = 2.694,15, exatamente a redução máxima
    expect(r.simplificado.impostoTabela).toBe(reais(2694.15))
    expect(r.simplificado.impostoDevido).toBe(0)
  })

  it('até R$ 60 mil a redução é limitada a R$ 2.694,15', () => {
    // completo sem deduções: 60.000 x 27,5% - 10.904,66 = 5.595,34
    const r = calcularDeclaracao(entradaBase({ anoCalendario: 2026, lancamentos: [salario(60000)] }), regras2026)
    expect(r.completo.impostoTabela).toBe(reais(5595.34))
    expect(r.completo.reducao).toBe(reais(2694.15))
    expect(r.completo.impostoDevido).toBe(reais(2901.19))
    expect(calcularReducao(reais(50000), reais(100), regras2026)).toBe(reais(100))
  })

  it('reduz parcialmente entre R$ 60 mil e R$ 88,2 mil', () => {
    const r = calcularDeclaracao(entradaBase({ anoCalendario: 2026, lancamentos: [salario(70000)] }), regras2026)
    // base 56.000 x 27,5% - 10.904,66 = 4.495,34; redução 8.429,73 - 70.000 x 0,095575 = 1.739,48
    expect(r.simplificado.impostoTabela).toBe(reais(4495.34))
    expect(r.simplificado.reducao).toBe(reais(1739.48))
    expect(r.simplificado.impostoDevido).toBe(reais(2755.86))
  })

  it('calcula a redução sem erro de arredondamento', () => {
    // 8.429,73 - 87.000 x 0,095575 = 8.429,73 - 8.315,025 = 114,705, que arredonda para 114,70
    expect(calcularReducao(reais(87000), reais(5000), regras2026)).toBe(reais(114.7))
  })

  it('não reduz acima de R$ 88,2 mil e usa o novo limite do simplificado', () => {
    const r = calcularDeclaracao(entradaBase({ anoCalendario: 2026, lancamentos: [salario(100000)] }), regras2026)
    expect(r.simplificado.reducao).toBe(0)
    expect(r.simplificado.desconto).toBe(reais(17640))
  })
})
