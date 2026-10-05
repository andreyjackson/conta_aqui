import { describe, expect, it } from 'vitest'
import { analisarDeclaracao } from '../../shared/fiscal'
import { reais } from '../../shared/fiscal/dinheiro'
import { CPF_FILHA, CPF_FILHO, CPF_TITULAR, entradaBase, pagamento, salario } from './fixtures'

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

describe('roteiro com aluguel, bolsa, pensão, bens e venda', () => {
  const entrada = entradaBase({
    lancamentos: [
      {
        tipo: 'rendimento_pf', natureza: 'aluguel', beneficiarioCpf: CPF_TITULAR,
        pagador: { documento: CPF_FILHA, nome: 'Inquilina' },
        valor: reais(60000), despesasAluguel: reais(6000), previdenciaOficial: 0, carneLeaoPago: 0,
      },
      { tipo: 'renda_variavel', mes: 3, mercado: 'day_trade', resultado: reais(500), impostoPago: reais(100) },
      { tipo: 'renda_variavel', mes: 3, mercado: 'comum', resultado: reais(-200), impostoPago: 0 },
      { tipo: 'renda_variavel', mes: 3, mercado: 'fii', resultado: reais(300), impostoPago: reais(60) },
      pagamento('pensao_alimenticia', 1000, { prestador: { documento: CPF_FILHO, nome: 'Davi' } }),
      pagamento('pensao_alimenticia', 1000, { prestador: { documento: CPF_FILHO, nome: 'Davi' } }),
      {
        tipo: 'ganho_capital', descricao: 'Venda do terreno', dataAlienacao: '2025-08-20',
        valorAlienacao: reais(120000), custoAquisicao: reais(100000), impostoPago: reais(3000),
      },
    ],
    bens: [{ grupo: '06', codigo: '01', descricao: 'Conta corrente', saldoAnterior: reais(1000), saldoAtual: reais(5000) }],
  })
  const { roteiro } = analisarDeclaracao(entrada, { cpfsEmOutrasDeclaracoes: [] })
  const ficha = (nome: string) => roteiro.find((f) => f.ficha === nome)!

  it('segue a ordem do programa, com Alimentandos e Renda Variável no lugar certo', () => {
    expect(roteiro.map((f) => f.ficha)).toEqual([
      'Identificação do Contribuinte',
      'Alimentandos',
      'Rendimentos Tributáveis Recebidos de Pessoa Física e do Exterior',
      'Pagamentos Efetuados',
      'Bens e Direitos',
      'Ganhos de Capital',
      'Renda Variável',
      'Resumo',
    ])
  })

  it('manda digitar o aluguel já sem as despesas do locador', () => {
    const campos = ficha('Rendimentos Tributáveis Recebidos de Pessoa Física e do Exterior').itens[0]!.campos
    expect(campos).toContainEqual({
      rotulo: 'Aluguéis no ano (já sem IPTU, condomínio e taxa de administração)',
      valor: 'R$ 54.000,00',
    })
  })

  it('junta comuns e day-trade do mês numa linha e separa os fundos imobiliários', () => {
    const itens = ficha('Renda Variável').itens
    expect(itens.map((i) => i.titulo)).toEqual(['Mês 3: Operações Comuns / Day-Trade', 'Mês 3: Operações Fundos Invest. Imob.'])
    expect(itens[0]!.campos).toEqual([
      { rotulo: 'Mercado à vista – ações, operações comuns', valor: '-R$ 200,00' },
      { rotulo: 'Mercado à vista – ações, day-trade', valor: 'R$ 500,00' },
      { rotulo: 'Imposto pago', valor: 'R$ 100,00' },
    ])
  })

  it('liga a pensão à ficha Alimentandos, com cada pessoa uma vez só', () => {
    expect(ficha('Alimentandos').itens.map((i) => i.titulo)).toEqual(['Davi'])
    expect(ficha('Pagamentos Efetuados').itens[0]!.campos).toContainEqual({
      rotulo: 'Alimentando',
      valor: 'Escolha a pessoa cadastrada na ficha Alimentandos',
    })
  })

  it('mostra bens com os dois anos e o resumo com imposto a pagar', () => {
    expect(ficha('Bens e Direitos').itens[0]!.campos.map((c) => c.rotulo)).toEqual([
      'Grupo e código', 'Discriminação', 'Situação em 31/12/2024', 'Situação em 31/12/2025',
    ])
    const resumo = ficha('Resumo')
    expect(resumo.instrucao).toContain('por desconto simplificado')
    expect(resumo.itens[0]!.campos.map((c) => c.rotulo)).toEqual([
      'Total de rendimentos tributáveis', 'Imposto devido', 'Imposto já pago', 'Imposto a pagar', 'Total de bens em 31/12/2025',
    ])
  })
})
