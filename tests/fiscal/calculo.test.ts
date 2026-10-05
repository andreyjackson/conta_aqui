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

  it('educação respeita o limite por pessoa, somando os pagamentos dela', () => {
    const entrada = entradaBase({
      lancamentos: [salario(80000), pagamento('instrucao', 3000), pagamento('instrucao', 3000)],
    })
    expect(calcularDeclaracao(entrada, regras2025).deducoes.educacao).toBe(reais(3561.5))
  })

  it('saúde desconta o reembolso', () => {
    const entrada = entradaBase({ lancamentos: [salario(80000), pagamento('plano_saude', 6000, { reembolso: reais(1000) })] })
    expect(calcularDeclaracao(entrada, regras2025).deducoes.saude).toBe(reais(5000))
  })

  it('PGBL limitado a 12% dos tributáveis', () => {
    const entrada = entradaBase({
      lancamentos: [salario(100000, { previdenciaOficial: reais(9000) }), pagamento('previdencia_privada_pgbl', 20000)],
    })
    expect(calcularDeclaracao(entrada, regras2025).deducoes.previdenciaPrivada).toBe(reais(12000))
  })

  it('PGBL exige previdência oficial da própria pessoa, não de outro membro da família', () => {
    const entrada = entradaBase({
      dependentes: [{ cpf: CPF_FILHA, nome: 'Bia', dataNascimento: '2005-01-01', parentesco: 'filho_universitario_ate_24' }],
      lancamentos: [
        salario(100000),
        salario(20000, { beneficiarioCpf: CPF_FILHA, previdenciaOficial: reais(1000) }),
        pagamento('previdencia_privada_pgbl', 5000),
      ],
    })
    expect(calcularDeclaracao(entrada, regras2025).deducoes.previdenciaPrivada).toBe(0)
  })

  it('aposentado deduz PGBL sem contribuir para a previdência oficial', () => {
    const entrada = entradaBase({
      lancamentos: [salario(100000, { aposentadoria: true }), pagamento('previdencia_privada_pgbl', 5000)],
    })
    expect(calcularDeclaracao(entrada, regras2025).deducoes.previdenciaPrivada).toBe(reais(5000))
  })

  it('aposentado só com renda isenta também deduz PGBL', () => {
    const entrada = entradaBase({
      lancamentos: [
        {
          tipo: 'rendimento_isento',
          natureza: 'aposentadoria_65',
          beneficiarioCpf: CPF_TITULAR,
          fonte: { documento: '11222333000181', nome: 'INSS' },
          valor: reais(30000),
        },
        {
          tipo: 'rendimento_pf',
          natureza: 'aluguel',
          beneficiarioCpf: CPF_TITULAR,
          pagador: { documento: CPF_FILHA, nome: 'Inquilina' },
          valor: reais(60000),
          despesasAluguel: 0,
          previdenciaOficial: 0,
          carneLeaoPago: 0,
        },
        pagamento('previdencia_privada_pgbl', 3000),
      ],
    })
    expect(calcularDeclaracao(entrada, regras2025).deducoes.previdenciaPrivada).toBe(reais(3000))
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

  it('13º e aplicações vão para exclusivos, sem contar o IRRF deles como imposto pago', () => {
    const entrada = entradaBase({
      lancamentos: [
        salario(60000, { decimoTerceiro: reais(5000), impostoRetido13: reais(300) }),
        {
          tipo: 'rendimento_exclusivo',
          natureza: 'aplicacoes_financeiras',
          beneficiarioCpf: CPF_TITULAR,
          fonte: { documento: '11222333000181', nome: 'Banco' },
          valor: reais(2000),
          impostoRetido: reais(300),
        },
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
    expect(r.totais).toEqual({ tributaveis: reais(60000), isentos: reais(40000), exclusivos: reais(7000), impostoPago: 0 })
  })

  it('soma rendimentos e imposto retido dos dependentes', () => {
    const entrada = entradaBase({
      dependentes: [{ cpf: CPF_FILHA, nome: 'Bia', dataNascimento: '2005-01-01', parentesco: 'filho_universitario_ate_24' }],
      lancamentos: [
        salario(60000, { impostoRetido: reais(2000) }),
        salario(20000, { beneficiarioCpf: CPF_FILHA, impostoRetido: reais(100) }),
      ],
    })
    expect(calcularDeclaracao(entrada, regras2025).totais).toMatchObject({ tributaveis: reais(80000), impostoPago: reais(2100) })
  })

  it('pensão alimentícia só entra no modelo completo', () => {
    const entrada = entradaBase({ lancamentos: [salario(100000), pagamento('pensao_alimenticia', 30000)] })
    const r = calcularDeclaracao(entrada, regras2025)
    expect(r.deducoes.pensaoAlimenticia).toBe(reais(30000))
    expect(r.simplificado.desconto).toBe(reais(16754.34))
    expect(r.recomendado).toBe('completo')
  })

  it('deduções maiores que a renda zeram a base e devolvem todo o imposto pago', () => {
    const entrada = entradaBase({
      lancamentos: [salario(30000, { impostoRetido: reais(500) }), pagamento('hospital_clinica_laboratorio', 50000)],
    })
    const r = calcularDeclaracao(entrada, regras2025)
    expect(r.completo.baseCalculo).toBe(0)
    expect(r.completo.saldo).toBe(reais(-500))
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
    // 87.000 x 0,095575 = 8.315,025, arredondado para 8.315,03 antes de subtrair: 8.429,73 - 8.315,03 = 114,70.
    // Confirmar com o programa do IRPF 2027 se a Receita arredonda o produto ou o resultado.
    expect(calcularReducao(reais(87000), reais(5000), regras2026)).toBe(reais(114.7))
  })

  it('segue a fórmula da lei logo acima de R$ 60 mil', () => {
    // 8.429,73 - 60.000,01 x 0,095575 = 2.695,23, um pouco acima da redução máxima até R$ 60 mil
    const r = calcularDeclaracao(entradaBase({ anoCalendario: 2026, lancamentos: [salario(60000.01)] }), regras2026)
    expect(r.completo.reducao).toBe(reais(2695.23))
  })

  it('não reduz acima de R$ 88,2 mil e usa o novo limite do simplificado', () => {
    const r = calcularDeclaracao(entradaBase({ anoCalendario: 2026, lancamentos: [salario(100000)] }), regras2026)
    expect(r.simplificado.reducao).toBe(0)
    expect(r.simplificado.desconto).toBe(reais(17640))
  })
})
