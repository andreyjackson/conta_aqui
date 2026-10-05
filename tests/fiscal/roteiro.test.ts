import { describe, expect, it } from 'vitest'
import { analisarDeclaracao } from '../../shared/fiscal'
import { reais } from '../../shared/fiscal/dinheiro'
import { CPF_FILHA, entradaBase, pagamento, salario } from './fixtures'

describe('roteiro', () => {
  const entrada = entradaBase({
    dependentes: [{ cpf: CPF_FILHA, nome: 'Bia', dataNascimento: '2012-01-01', parentesco: 'filho_ate_21' }],
    lancamentos: [
      salario(100000, { previdenciaOficial: reais(9000), impostoRetido: reais(12000) }),
      pagamento('medico', 8000),
    ],
  })
  const { roteiro } = analisarDeclaracao(entrada, { cpfsEmOutrasDeclaracoes: [] })

  it('lista só as fichas com conteúdo, na ordem do programa', () => {
    expect(roteiro.map((f) => f.ficha)).toEqual([
      'Identificação do Contribuinte',
      'Dependentes',
      'Rendimentos Tributáveis Recebidos de Pessoa Jurídica',
      'Pagamentos Efetuados',
      'Resumo',
    ])
  })

  it('traz os campos do informe formatados', () => {
    const pj = roteiro.find((f) => f.ficha.includes('Pessoa Jurídica'))!
    expect(pj.itens[0]!.campos).toContainEqual({ rotulo: 'Imposto retido na fonte', valor: 'R$\u00a012.000,00' })
    expect(pj.itens[0]!.campos).toContainEqual({ rotulo: 'CNPJ/CPF da fonte pagadora', valor: '11.222.333/0001-81' })
  })

  it('resume o modelo recomendado', () => {
    const resumo = roteiro.at(-1)!
    expect(resumo.instrucao).toContain('por deduções legais (completo)')
    expect(resumo.itens[0]!.campos.map((c) => c.rotulo)).toContain('Imposto a restituir')
  })
})
